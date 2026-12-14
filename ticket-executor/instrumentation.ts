// Runs once when a Next.js server instance starts, before it handles requests:
// installs the bundled agents, then starts the scheduler and the push watcher.
// A D-Agent run orphaned by a restart is failed by `reconcileOrphans()` (lib/dagent).

/** Install the D-Agent subagents in `agents/` into `~/.claude/agents` (older copies replaced, hand-edited same-version copies left alone). */
async function installBundledAgents() {
  const { agentStates, installAgent } = await import("./lib/agentPack");
  const installed: string[] = [];
  for (const { name, status } of agentStates()) {
    try {
      const outcome = installAgent(name, { force: status === "outdated" });
      if (outcome.ok && !outcome.detail.startsWith("Already")) installed.push(name);
    } catch {
      /* reported by System Check, which reads the same state */
    }
  }
  if (installed.length) console.log(`[ticket-executor] installed agents: ${installed.join(", ")}`);
}

export async function register() {
  // Only the Node.js runtime can spawn processes or reach Postgres; the edge
  // runtime also evaluates this file. The positive guard (not an early return)
  // lets the bundler drop the node-only imports from the edge build.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await installBundledAgents();

    // The scheduler's own tick takes a Postgres advisory lock, so a host and a
    // container sharing one database still only schedule once.
    const { startScheduler } = await import("./lib/executionStore");
    startScheduler();

    // The bell's server half. Separate from the scheduler because it answers a
    // different question on a different clock and takes no lock — see
    // lib/pushWatcher.ts. A no-op when no VAPID keys are configured.
    const { startPushWatcher } = await import("./lib/pushWatcher");
    startPushWatcher();
  }
}
