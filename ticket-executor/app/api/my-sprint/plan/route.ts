import { NextResponse } from "next/server";
import {
  addTicketToPlan,
  analyzeCase,
  approveFix,
  dismissCase,
  findPlan,
  holdPlannedTicket,
  lastClosedCases,
  listCases,
  moveInQueue,
  previewRebuild,
  setReleaseDay,
  setRunOptions,
  postCaseReply,
  moveToQa,
  planById,
  acknowledgeReview,
  reviewsWaiting,
  clarificationsWaiting,
  postClarification,
  rebuildPlan,
  recentAutomation,
  releasePlannedTicket,
  removeTicketFromPlan,
  setPlanAutomation,
  setPlanStatus,
  setTicketUnblocked,
  retryPlannedNow,
  runPlannedNow,
  startReviewRun,
  tickNow,
} from "@/lib/executionStore";
import { hasIdentity } from "@/lib/identity";
import { prisma } from "@/lib/prisma";
import { resolveCredential, reviewersFor } from "@/lib/providerCredentials";
import { getOrCreateSetting } from "@/lib/settings";
import { DEFAULT_PLAN_CONFIG, deliverablesOnly, type PlanConfig } from "@/lib/sprintPlan";
import { loadMyCycle, loadSprintCycle, normalizeProvider, readPullRequestAbandoned } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function keyFor(provider: string, sprint: string) {
  const { org, identity } = await resolveCredential(provider);
  return { key: { provider, org, project: "", sprint, identityEmail: identity.email }, identity };
}

// GET /api/my-sprint/plan — the stored plan for the anchor project's current
// iteration, and its audit log.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const setting = await getOrCreateSetting();
  const provider = normalizeProvider(params.get("provider") ?? setting.provider);
  const cycle = await loadSprintCycle(provider, setting.sprintAnchorProject).catch(() => null);
  const { key } = await keyFor(provider, cycle?.sprint ?? "");
  const plan = await findPlan(key);
  const forTicket = params.get("events");
  if (forTicket) {
    return NextResponse.json({ events: plan ? await recentAutomation(plan.id, 50, forTicket) : [] });
  }
  const runs = plan?.items.length
    ? await prisma.dagentRun.findMany({
        where: { ticketId: { in: plan.items.map((i) => i.ticketId) }, provider, org: key.org },
        select: { ticketId: true, steps: { select: { costUsd: true } } },
      })
    : [];
  const costs: Record<string, number> = {};
  for (const r of runs) costs[r.ticketId] = (costs[r.ticketId] ?? 0) + r.steps.reduce((sum, st) => sum + st.costUsd, 0);
  return NextResponse.json({
    plan,
    events: plan ? await recentAutomation(plan.id) : [],
    cases: plan ? await listCases(plan.id) : [],
    closed: plan ? await lastClosedCases(plan.id) : {},
    reviews: plan ? await reviewsWaiting(plan.id) : [],
    ticketBudgetUsd: setting.ticketBudgetUsd,
    clarifications: plan ? await clarificationsWaiting(plan.id) : [],
    costs,
  });
}

// POST /api/my-sprint/plan — (re)build the plan for the current cycle from the
// developer's tickets across every project.
//
// Rebuilding mid-sprint is normal: work lands, scope moves, an estimate changes.
// What it must never do is rewrite the record of what already happened, which is
// why `savePlan()` leaves any ticket that has been run or released alone.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const setting = await getOrCreateSetting();
  const provider = normalizeProvider(typeof body.provider === "string" ? body.provider : setting.provider);
  const today = (typeof body.today === "string" && body.today ? body.today : new Date().toISOString()).slice(0, 10);

  const { identity } = await keyFor(provider, "");
  if (!hasIdentity(identity)) {
    return NextResponse.json({ error: "This organization has no identity configured." }, { status: 400 });
  }

  const { cycle, loaded } = await loadMyCycle(provider, identity, setting.sprintAnchorProject, today);
  const window = { startDate: cycle.startDate, finishDate: cycle.finishDate };
  const { key } = await keyFor(provider, cycle.sprint);

  const cfg: PlanConfig = {
    hoursPerPoint: setting.hoursPerStoryPoint || DEFAULT_PLAN_CONFIG.hoursPerPoint,
    hoursPerDay: Number(body.hoursPerDay) > 0 ? Number(body.hoursPerDay) : DEFAULT_PLAN_CONFIG.hoursPerDay,
    pointsPerDay: Number(body.pointsPerDay) > 0 ? Number(body.pointsPerDay) : DEFAULT_PLAN_CONFIG.pointsPerDay,
    maxTicketsPerDay: Number(body.maxTicketsPerDay) > 0 ? Number(body.maxTicketsPerDay) : 0,
  };

  if (body.dryRun === true) {
    const preview = await previewRebuild(key, deliverablesOnly(loaded.tickets, provider), identity, window, today, cfg);
    return NextResponse.json({ preview });
  }

  const plan = await rebuildPlan(
    key,
    deliverablesOnly(loaded.tickets, provider),
    identity,
    window,
    today,
    cfg
  );
  const reviewers = await reviewersFor(provider, key.org);
  return NextResponse.json({
    plan,
    sprint: cycle.sprint,
    warning: reviewers.length
      ? ""
      : "No reviewers set for this organization — add them in Settings → Organizations, or released pull requests go out with nobody assigned.",
  });
}

// PATCH /api/my-sprint/plan — activate, park, or change what the plan automates,
// and override triage's verdict on one ticket ({ item, unblocked }).
//
// Activation is the line between a draft and something that spends money and
// writes to the tracker, so it is its own explicit action rather than a side
// effect of building a plan.
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => ({}));

  // Overriding triage on one ticket, rather than changing the plan. Handled
  // first and returned from, because it is addressed by planned-ticket id and
  // every branch below expects a plan id — running both off one `id` field
  // would make the route's contract depend on which keys happen to be present.
  if (typeof body.item === "string" && body.item && typeof body.unblocked === "boolean") {
    const updated = await setTicketUnblocked(body.item, body.unblocked);
    if (!updated) return NextResponse.json({ error: "No such planned ticket." }, { status: 404 });
    return NextResponse.json({ plan: await planById(updated.planId) });
  }

  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });

  if (typeof body.status === "string") {
    const status = body.status as "draft" | "active" | "archived";
    if (!["draft", "active", "archived"].includes(status)) {
      return NextResponse.json({ error: "Unknown plan status." }, { status: 400 });
    }
    await setPlanStatus(id, status);
  }
  const patch: {
    autoImplement?: boolean; autoRelease?: boolean; autoResolveReview?: boolean; autoDraftQaReply?: boolean; reviewers?: string[];
  } = {};
  if (typeof body.autoImplement === "boolean") patch.autoImplement = body.autoImplement;
  if (typeof body.autoRelease === "boolean") patch.autoRelease = body.autoRelease;
  if (typeof body.autoResolveReview === "boolean") patch.autoResolveReview = body.autoResolveReview;
  if (typeof body.autoDraftQaReply === "boolean") patch.autoDraftQaReply = body.autoDraftQaReply;
  if (Array.isArray(body.reviewers)) patch.reviewers = body.reviewers.map(String).filter(Boolean);
  if (Object.keys(patch).length) await setPlanAutomation(id, patch);

  return NextResponse.json({ plan: await planById(id) });
}

// PUT /api/my-sprint/plan — the manual half of the same machinery.
//
//   { release: "<plannedTicketId>" }  hand one finished ticket over now
//   { retry:   "<plannedTicketId>" }  put a stopped ticket back in the queue
//   { tick: true }                    run one scheduler pass immediately
//   { ackReview: "<plannedTicketId>" } mark a run that ended on NEEDS_REVIEW as reviewed
//   { askPo: "<plannedTicketId>", body } post a parked run's questions for the PO on the work item
//   { addToRelease: { ticketId, ..., status } }  add or re-track a ticket; queued only before review
//   { removeFromRelease: "<plannedTicketId>" }  stop tracking a ticket (the row stays as a record)
//   { analyzeQa: "<plannedTicketId>" } / { analyzeQaRun: "<runId>" } / { approveQaFix: { id, fix, note } } / { postQaReply, body } / { dismissQaCase }
//                                     the QA follow-up case (`lib/execution/qaFollowUp.ts`)
//
// The button and the timer call exactly the same code on purpose: an automation
// nobody can trigger by hand is one nobody can check.
export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (typeof body.release === "string" && body.release) {
    const outcome = await releasePlannedTicket(body.release);
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.release } });
    return NextResponse.json({ outcome, plan: item ? await planById(item.planId) : null });
  }
  // The manual half of the review lane. Same starter the scheduler uses, so the
  // button cannot start a run the automation would have refused.
  if (typeof body.resolveReview === "string" && body.resolveReview) {
    const findings = typeof body.findings === "string" ? body.findings.trim() : "";
    const outcome = await startReviewRun(body.resolveReview, {
      reason: "asked-by-user",
      detail: findings ? "Started from Release Plan with manual reviewer findings." : "Started from the Review column on Flow Runner.",
      findings,
    });
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.resolveReview } });
    return NextResponse.json(
      { outcome, plan: item ? await planById(item.planId) : null },
      outcome.ok ? undefined : { status: 400 }
    );
  }
  // A retry jumps the queue: the row is reset and started at once. `startRun()` still applies admission;
  // a refusal leaves the row pending for the scheduler.
  if (typeof body.retry === "string" && body.retry) {
    const outcome = await retryPlannedNow(body.retry);
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.retry } });
    return NextResponse.json(
      { outcome, plan: item ? await planById(item.planId) : null },
      outcome.ok ? undefined : { status: 400 }
    );
  }
  // Run a ticket the developer selected: started now, ahead of the queue, a pending row is not requeued.
  if (typeof body.run === "string" && body.run) {
    const outcome = await runPlannedNow(body.run);
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.run } });
    return NextResponse.json(
      { outcome, plan: item ? await planById(item.planId) : null },
      outcome.ok ? undefined : { status: 400 }
    );
  }
  // The QA follow-up case: analyse QC's feedback, approve the fix, post the reply, or dismiss it.
  if (typeof body.analyzeQa === "string" && body.analyzeQa) {
    const outcome = await analyzeCase(body.analyzeQa, true);
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  // Retry of a failed QA analysis run from the workflow page: the run knows its case, the page does not know the plan row.
  if (typeof body.analyzeQaRun === "string" && body.analyzeQaRun) {
    const qaCase = await prisma.qaCase.findFirst({ where: { runId: body.analyzeQaRun } });
    if (!qaCase) return NextResponse.json({ outcome: { ok: false, error: "This run is not tied to a QC follow-up case." } }, { status: 400 });
    const outcome = await analyzeCase(qaCase.plannedTicketId, true);
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  if (body.approveQaFix && typeof body.approveQaFix === "object" && typeof body.approveQaFix.id === "string") {
    const { id, fix, note } = body.approveQaFix;
    const outcome = await approveFix(id, Array.isArray(fix) ? fix.map(Number).filter(Number.isInteger) : [], String(note ?? ""));
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  if (typeof body.postQaReply === "string" && body.postQaReply) {
    const outcome = await postCaseReply(body.postQaReply, typeof body.body === "string" ? body.body : "");
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  if (typeof body.dismissQaCase === "string" && body.dismissQaCase) {
    const outcome = await dismissCase(body.dismissQaCase);
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  // A run that ended on NEEDS_REVIEW, looked at by the developer.
  if (typeof body.ackReview === "string" && body.ackReview) {
    const outcome = await acknowledgeReview(body.ackReview);
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  // Readiness's questions, edited and approved by the developer, posted on the work item.
  if (typeof body.askPo === "string" && body.askPo) {
    const outcome = await postClarification(body.askPo, typeof body.body === "string" ? body.body : "");
    return NextResponse.json({ outcome }, outcome.ok ? undefined : { status: 400 });
  }
  if (typeof body.moveToQa === "string" && body.moveToQa) {
    const outcome = await moveToQa(body.moveToQa);
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.moveToQa } });
    return NextResponse.json(
      { outcome, plan: item ? await planById(item.planId) : null },
      outcome.ok ? undefined : { status: 400 }
    );
  }
  if (body.addToRelease && typeof body.addToRelease === "object" && typeof body.addToRelease.ticketId === "string") {
    const t = body.addToRelease;
    const setting = await getOrCreateSetting();
    const provider = normalizeProvider(setting.provider);
    const cycle = await loadSprintCycle(provider, setting.sprintAnchorProject).catch(() => null);
    const { key } = await keyFor(provider, cycle?.sprint ?? "");
    const plan = await findPlan(key);
    if (!plan) return NextResponse.json({ error: "There is no plan for this sprint yet — build one on My Sprint first." }, { status: 400 });
    const number = (v: unknown) => (Number(v) > 0 ? Number(v) : 0);
    const outcome = await addTicketToPlan(
      plan,
      {
        ticketId: t.ticketId,
        title: String(t.title ?? ""),
        project: String(t.project ?? ""),
        points: number(t.points),
        estimateHours: number(t.estimateHours),
        status: String(t.status ?? ""),
      },
      new Date().toISOString().slice(0, 10),
      (prUrl) => readPullRequestAbandoned(provider, prUrl)
    );
    return NextResponse.json({ outcome, plan: await planById(plan.id) }, outcome.ok ? undefined : { status: 400 });
  }
  if (typeof body.removeFromRelease === "string" && body.removeFromRelease) {
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.removeFromRelease } });
    const outcome = await removeTicketFromPlan(body.removeFromRelease);
    return NextResponse.json(
      { outcome, plan: item ? await planById(item.planId) : null },
      outcome.ok ? undefined : { status: 400 }
    );
  }
  if (body.moveInQueue && typeof body.moveInQueue === "object" && typeof body.moveInQueue.id === "string") {
    const { id, move } = body.moveInQueue;
    const valid = ["up", "down", "top"].includes(move) || (typeof move === "object" && move !== null && typeof move.to === "string");
    if (!valid) return NextResponse.json({ error: "Unknown move." }, { status: 400 });
    const outcome = await moveInQueue(id, move);
    const item = await prisma.plannedTicket.findUnique({ where: { id } });
    return NextResponse.json({ outcome, plan: item ? await planById(item.planId) : null }, outcome.ok ? undefined : { status: 400 });
  }
  if (body.setReleaseDay && typeof body.setReleaseDay === "object" && typeof body.setReleaseDay.id === "string") {
    const { id, day } = body.setReleaseDay;
    const outcome = await setReleaseDay(id, String(day ?? ""), new Date().toISOString().slice(0, 10));
    const item = await prisma.plannedTicket.findUnique({ where: { id } });
    return NextResponse.json({ outcome, plan: item ? await planById(item.planId) : null }, outcome.ok ? undefined : { status: 400 });
  }
  if (body.setRunOptions && typeof body.setRunOptions === "object" && typeof body.setRunOptions.id === "string") {
    const { id, model, effort } = body.setRunOptions;
    const outcome = await setRunOptions(id, String(model ?? ""), String(effort ?? ""));
    const item = await prisma.plannedTicket.findUnique({ where: { id } });
    return NextResponse.json({ outcome, plan: item ? await planById(item.planId) : null }, outcome.ok ? undefined : { status: 400 });
  }
  if (typeof body.hold === "string" && body.hold) {
    const outcome = await holdPlannedTicket(body.hold);
    const item = await prisma.plannedTicket.findUnique({ where: { id: body.hold } });
    return NextResponse.json({ outcome, plan: item ? await planById(item.planId) : null }, outcome.ok ? undefined : { status: 400 });
  }
  if (body.tick) return NextResponse.json({ report: await tickNow() });
  return NextResponse.json({ error: "Nothing to do." }, { status: 400 });
}
