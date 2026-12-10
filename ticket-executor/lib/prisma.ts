import { PrismaClient } from "@prisma/client";
import { userContext } from "@/lib/userContext";

// Tables whose rows belong to one user. A query on one is filtered by the
// current user and a create is stamped with it (see `userContext.ts`); the
// children (PlannedTicket, DagentStep, …) are reached through their parent.
const SCOPED = new Set([
  "Setting",
  "ProviderCredential",
  "ClaudeCredential",
  "SavedOption",
  "RootRepoProjectMap",
  "TicketPullRequest",
  "SprintPlan",
  "AutomationEvent",
  "PushSubscription",
  "PushDelivery",
  "NotificationRead",
  "ReportDraft",
  "NotificationHistory",
  "QaCase",
  "DagentRun",
]);

// Children carry no user id of their own: they are filtered through the parent
// that does, so a guessed child id from another account matches nothing.
const CHILD_OF: Record<string, (userId: string) => Where> = {
  PlannedTicket: (userId) => ({ plan: { userId } }),
  PlannedTicketPr: (userId) => ({ plannedTicket: { plan: { userId } } }),
  DagentStep: (userId) => ({ run: { userId } }),
  DagentTransition: (userId) => ({ run: { userId } }),
  DagentArtifact: (userId) => ({ run: { userId } }),
};

type Where = Record<string, unknown>;

// The user a query runs as: the explicit context, else the signed-in user of the
// request in flight (`userForToken` keeps a few seconds of memo, keyed by the token).
async function resolveUser(model: string, operation: string): Promise<string | null> {
  const ctx = userContext.getStore();
  if (ctx) return "all" in ctx ? null : ctx.userId;
  try {
    const { currentUser } = await import("@/lib/auth");
    const user = await currentUser();
    if (user) return user.id;
  } catch {
    // no request in flight (a timer, a detached run): fall through
  }
  throw new Error(`No user for ${model}.${operation}: wrap the caller in withUser() or withAllUsers().`);
}

function create() {
  const base = new PrismaClient();
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const child = CHILD_OF[model];
          if (!SCOPED.has(model) && !child) return query(args);
          const userId = await resolveUser(model, operation);
          if (userId === null) return query(args);
          const a = args as { where?: Where; data?: unknown; create?: Where };
          if (child) {
            if (!operation.startsWith("create")) {
              // AND, not a spread: the caller's own `plan:` / `run:` filter must survive.
              const prior = a.where?.AND;
              a.where = { ...a.where, AND: [...(Array.isArray(prior) ? prior : prior ? [prior] : []), child(userId)] };
            }
            return query(args);
          }
          switch (operation) {
            case "create":
              a.data = { ...(a.data as Where), userId };
              break;
            case "createMany":
            case "createManyAndReturn": {
              const d = a.data as Where | Where[];
              a.data = Array.isArray(d) ? d.map((r) => ({ ...r, userId })) : { ...d, userId };
              break;
            }
            case "upsert":
              a.where = { ...a.where, userId };
              a.create = { ...a.create, userId };
              break;
            default:
              // find*, count, aggregate, groupBy, update*, delete*
              a.where = { ...a.where, userId };
          }
          return query(args);
        },
      },
    },
  });
}

type ExtendedClient = ReturnType<typeof create>;
const globalForPrisma = globalThis as unknown as { prisma?: ExtendedClient };

export const prisma = globalForPrisma.prisma ?? create();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * The id of the user the caller runs as, for the few places that must name it
 * (a compound key such as `userId_provider_org`). Throws in an all-users context.
 */
export async function requireUserId(): Promise<string> {
  const userId = await resolveUser("(caller)", "requireUserId");
  if (userId === null) throw new Error("requireUserId() inside withAllUsers(): name the user with withUser().");
  return userId;
}
