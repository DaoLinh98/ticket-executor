import { COLORS } from "@/lib/ui";
import type { Claim } from "@/lib/sprintClaim";
import type { Lane, PlanConfig, PlannedTicket, SprintPlanResult } from "@/lib/sprintPlan";
import { DEFAULT_PLAN_EFFORT, DEFAULT_PLAN_MODEL } from "@/lib/claudeOptions";
import type { CaseStatus, Finding, LastClosed, Recommendation, Trigger } from "@/lib/qaFollowUp";
import { isQueueable, STAGE_LABEL, stageFrom } from "@/lib/ticketLifecycle";
import type { Ticket } from "@/lib/types";

export type MySprint = {
  configured: boolean;
  notice?: string;
  error?: string;
  identity?: { email: string; name: string };
  anchorProject?: string;
  sprint?: string;
  window?: { startDate: string; finishDate: string };
  today?: string;
  truncated?: boolean;
  tickets?: Ticket[];
  claimed?: { ticket: Ticket; claim: Claim; assigneeNow: string; fromPlan: boolean }[];
  plan: SprintPlanResult | null;
  config: PlanConfig;
};

export type PlannedRow = {
  id: string;
  ticketId: string;
  title: string;
  project: string;
  implementOrder: number;
  points: number;
  estimateHours: number;
  releaseDay: string;
  blocked: boolean;
  unblockedByUser: boolean;
  implementState: string;
  runId: string;
  prUrl: string;
  prPublished: boolean;
  reviewersSet: boolean;
  statusMoved: boolean;
  releasedAt: string | null;
  releaseError: string;
  reviewState: string;
  reviewRunId: string;
  openComments: number;
  threadsReplied: number;
  threadsResolved: number;
  reviewRounds: number;
  reviewError: string;
  claim: Claim;
  assigneeNow: string;
  model: string;
  effort: string;
  stage: string;
  prMerged: boolean;
  pendingAction: string;
  pendingSince?: string | null;
  qaCommentAt?: string;
  qaRounds: number;
  /** Stopped tracking by the developer — kept as a record, never shown. */
  untracked?: boolean;
};

/** A row for a ticket the plan has not stored yet: the computed plan's numbers, every run field at rest. */
export const previewRow = (t: PlannedTicket): PlannedRow => ({
  id: "", ticketId: t.ticketId, title: t.title, project: t.project, implementOrder: t.implementOrder,
  points: t.points, estimateHours: t.estimateHours, releaseDay: t.releaseDay,
  blocked: t.blocked, unblockedByUser: false, implementState: "pending", runId: "", prUrl: "",
  prPublished: false, reviewersSet: false, statusMoved: false, releasedAt: null, releaseError: "",
  reviewState: "idle", reviewRunId: "", openComments: 0, threadsReplied: 0, threadsResolved: 0,
  reviewRounds: 0, reviewError: "",
  claim: t.claim, assigneeNow: t.assigneeNow,
  model: DEFAULT_PLAN_MODEL, effort: DEFAULT_PLAN_EFFORT,
  stage: "", prMerged: false, pendingAction: "", qaRounds: 0,
});

export type StoredPlan = {
  id: string;
  status: "draft" | "active" | "archived";
  autoImplement: boolean;
  autoRelease: boolean;
  autoResolveReview: boolean;
  autoDraftQaReply: boolean;
  includeWider: boolean;
  reviewers: string[];
  pointsPerDay: number;
  hoursPerDay: number;
  maxTicketsPerDay: number;
  items: PlannedRow[];
};

/** An open QA follow-up case — `lib/qaFollowUp.ts` holds what each field means. */
export type QaCase = {
  id: string;
  plannedTicketId: string;
  ticketId: string;
  status: Exclude<CaseStatus, "posted" | "dismissed">;
  triggers: Trigger[];
  findings: Finding[] | null;
  recommendation: Recommendation | "";
  body: string;
  summary: string;
  errorMessage: string;
  runId: string;
  fixRunId: string;
  signalAt: string | null;
  endedAt: string | null;
  createdAt: string;
};

export type AutomationRow = {
  id: string;
  ticketId: string;
  action: string;
  outcome: string;
  reason: string;
  detail: string;
  createdAt: string;
};

export const LANE_LABEL: Record<Lane, string> = {
  todo: "To do",
  doing: "In progress",
  review: "In review",
  done: "Done",
};

export const LANE_COLOR: Record<Lane, string> = {
  todo: COLORS.textDim,
  doing: COLORS.accent,
  review: COLORS.indigo,
  done: COLORS.success,
};

export const VERDICT: Record<string, { color: string; label: string }> = {
  "on-track": { color: COLORS.success, label: "On track" },
  tight: { color: COLORS.warning, label: "Tight" },
  "over-committed": { color: COLORS.danger, label: "Over-committed" },
  "no-calendar": { color: COLORS.accent, label: "No sprint dates" },
};

// Where the developer's claim on a ticket stands. `mine` has no pill: the row's
// own status and state columns say everything, and a badge on every ordinary
// ticket would only make the two exceptions harder to spot.
export const CLAIM: Record<Claim, { color: string; label: string }> = {
  mine: { color: COLORS.textDim, label: "Mine" },
  "handed-off": { color: COLORS.info, label: "Handed off" },
  dropped: { color: COLORS.textDim, label: "Left sprint" },
};

const IMPLEMENT_STATE: Record<string, { color: string; label: string }> = {
  pending: { color: COLORS.textDim, label: "Queued" },
  running: { color: COLORS.accent, label: "Running" },
  implemented: { color: COLORS.indigo, label: "Draft PR" },
  failed: { color: COLORS.danger, label: "Failed" },
  skipped: { color: COLORS.faint, label: "Skipped" },
  "no-fix-needed": { color: COLORS.info, label: "No fix needed" },
};

/**
 * What the State column says about one row.
 *
 * Release is not a value of `implementState` — the engine stops at
 * "implemented" and `releasePlannedTicket()` records what it did in its own
 * three columns — so reading `implementState` alone leaves a released ticket
 * labelled "Draft PR" forever, next to a pull request that is no longer a draft.
 *
 * The release columns therefore come first, and the partial case gets its own
 * label rather than being rounded to one of the two ends: a pull request that
 * was published but whose work item never moved is a real state somebody has to
 * finish by hand, and calling it either "Draft PR" or "Released" hides that.
 */
export function stateOf(t: PlannedRow, status: string): { color: string; label: string } {
  if (t.releasedAt) return { color: COLORS.success, label: "Released" };
  if (t.implementState === "pending" && !t.implementOrder) {
    const stage = stageFrom(t.stage, status);
    if (!isQueueable(stage)) return { color: stage === "qa-failed" ? COLORS.danger : COLORS.indigo, label: STAGE_LABEL[stage] };
  }
  if (t.implementState === "skipped" && t.claim === "mine" && !t.prUrl) return { color: COLORS.textDim, label: "On hold" };
  if (t.prPublished) return { color: COLORS.warning, label: "In review" };
  return IMPLEMENT_STATE[t.implementState] ?? IMPLEMENT_STATE.pending;
}

export const hours = (h: number) => (Math.round(h * 10) / 10).toString() + "h";

/** "Mon 07 Sep" — the weekday is the part a release calendar is read for. */
export function dayLabel(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00.000Z");
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
}

/**
 * Where a ticket actually lives, when that is not the iteration on screen.
 *
 * Read off the provider's iteration path rather than off which query returned
 * the row: the path is what the developer sees in the tracker, and it is the
 * only thing that separates "not scheduled at all" (the path is still the
 * project root) from "parked in another sprint".
 *
 * Empty for a ticket that is in this iteration — the common case earns no badge.
 */
export function originLabel(iterationPath: string | undefined, sprint: string): string {
  const segments = (iterationPath ?? "").split("\\").filter(Boolean);
  if (segments.length === 0) return "";
  if (segments.length === 1) return "Backlog";
  const leaf = segments[segments.length - 1];
  return leaf === sprint ? "" : leaf;
}

export type PlanResponse = {
  plan: StoredPlan | null;
  events: AutomationRow[];
  cases: QaCase[];
  /** Each ticket's last closed QA case, by planned-ticket id. */
  closed: Record<string, LastClosed>;
  /** Rows whose current run ended on NEEDS_REVIEW and are not yet marked reviewed. */
  reviews: { plannedTicketId: string; ticketId: string; runId: string; reason: string }[];
  /** Rows whose run is parked on needs-input — readiness's questions for the PO. */
  clarifications: Clarification[];
  /** Soft per-ticket spend limit from Settings; 0 = off. */
  ticketBudgetUsd: number;
  costs: Record<string, number>;
};

export type Clarification = { plannedTicketId: string; ticketId: string; runId: string; questions: string[]; postedAt: string | null };

export type RebuildPreview = {
  added: string[];
  moved: { ticketId: string; from: number; to: number }[];
  redated: { ticketId: string; from: string; to: string }[];
  claimChanged: { ticketId: string; from: string; to: string }[];
  overflowPoints: number;
  titles: Record<string, string>;
};

export const usd = (n: number) => "$" + n.toFixed(2);

export type PlanFilter = "all" | "attention" | "queued" | "running" | "review" | "done";
export type PlanSort = "queue" | "release" | "cost" | "points" | "state";

export const SORT_LABEL: Record<PlanSort, string> = {
  queue: "Queue",
  release: "Release day",
  cost: "Cost",
  points: "Points",
  state: "State",
};

// Failed first, then what is running, then what waits, then what is finished.
const STATE_RANK: Record<string, number> = { failed: 0, running: 1, pending: 2, skipped: 3, implemented: 4, "no-fix-needed": 5 };

/** The plan in the order asked for. `queue` keeps the stored order; every other sort is stable, so ties keep it. */
export function sortRows(rows: PlannedRow[], sort: PlanSort, costs: Record<string, number>): PlannedRow[] {
  const by = (key: (t: PlannedRow) => number | string) => [...rows].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  switch (sort) {
    case "release":
      return by((t) => t.releaseDay || "9999");
    case "cost":
      return by((t) => -(costs[t.ticketId] ?? 0));
    case "points":
      return by((t) => -t.points);
    case "state":
      return by((t) => STATE_RANK[t.implementState] ?? 6);
    default:
      return rows;
  }
}

export const isPlanFilter = (v: string | null): v is PlanFilter => !!v && Object.hasOwn(FILTER_LABEL, v);
export const isPlanSort = (v: string | null): v is PlanSort => !!v && Object.hasOwn(SORT_LABEL, v);

export const FILTER_LABEL: Record<PlanFilter, string> = {
  all: "All",
  attention: "Needs you",
  queued: "Queued",
  running: "Running",
  review: "In review",
  done: "Done",
};

export function matchesFilter(t: PlannedRow, filter: PlanFilter, attentionIds: Set<string>): boolean {
  switch (filter) {
    case "attention":
      return attentionIds.has(t.ticketId);
    case "queued":
      return t.claim === "mine" && (t.implementState === "pending" || t.implementState === "skipped") && t.implementOrder > 0 && !t.prUrl;
    case "running":
      return t.implementState === "running" || t.reviewState === "running";
    case "review":
      return t.claim === "mine" && t.prPublished;
    case "done":
      return !!t.releasedAt || t.claim !== "mine";
    default:
      return true;
  }
}

export const PLAN_KEY = ["my-sprint", "plan"] as const;

export const fetchPlan = async (): Promise<PlanResponse> => {
  const d = await fetch("/api/my-sprint/plan").then((r) => r.json());
  return {
    plan: d.plan ?? null,
    events: Array.isArray(d.events) ? d.events : [],
    cases: Array.isArray(d.cases) ? d.cases : [],
    closed: d.closed && typeof d.closed === "object" ? d.closed : {},
    reviews: Array.isArray(d.reviews) ? d.reviews : [],
    clarifications: Array.isArray(d.clarifications) ? d.clarifications : [],
    ticketBudgetUsd: Number(d.ticketBudgetUsd) || 0,
    costs: d.costs && typeof d.costs === "object" ? d.costs : {},
  };
};
