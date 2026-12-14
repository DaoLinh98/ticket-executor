// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;
export const stripAnsi = (s: string) => s.replace(ANSI, "");

// There used to be a detectArtifacts() here that scanned the log with regexes for
// a PR URL and a branch name. It is gone on purpose: the branch and the PR URL
// are fields of a node's output contract now (IMPLEMENT_OUTPUT.branch,
// PUBLISH_OUTPUT.prUrl), reported by the agent and validated by the CLI. Sniffing
// them back out of free text was the same anti-pattern as inferring progress from
// tool names — the harness guessing at state it should have been told.

