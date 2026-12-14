// Server-only. Skills are the developer's own (`~/.claude/skills`, read by the Claude CLI); the app
// installs none. This module keeps the retired-skill denylist and the version/content helpers
// that `agentPack.ts` shares.

import { readFileSync } from "fs";

/** Skills the app shipped before and no longer does — the retired Ticket Execution engine's, the QC reply
 *  turn the QA follow-up case replaced, and Flow Runner's sprint triage. A machine may still have them installed, so D-Agent turns keep them
 *  denied (`DENIED_SKILLS`). */
export const RETIRED_SKILLS = ["implement-ticket-v4", "fix-code-review-v4", "review-changes-v4", "fix-qa-v4", "reply-qa-v4", "triage-sprint-v4"] as const;

export function readVersion(file: string): string {
  try {
    // Frontmatter only: stop at the closing --- so a `version:` line in the
    // body can't be mistaken for the file's version.
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    if (lines[0]?.trim() !== "---") return "0.0.0";
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === "---") break;
      const m = /^version:\s*(.+)$/.exec(lines[i]);
      if (m) return m[1].trim();
    }
  } catch {
    /* unreadable — treat as unversioned */
  }
  return "0.0.0";
}

export function sameContent(a: string, b: string): boolean {
  try {
    return readFileSync(a).equals(readFileSync(b));
  } catch {
    return false;
  }
}

/** Compare dotted numeric versions. Returns >0 when a is newer than b. */
export function cmpVersion(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
