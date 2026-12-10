import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRootRepo } from "../lib/preflight";

// A clone under a folder with a space must validate: git runs without a shell so the path is not split.
test("validateRootRepo accepts a git clone whose path contains a space", () => {
  const r = validateRootRepo("C:/Users/linh.dao/Desktop/Form Manager");
  if (process.platform !== "win32") return;
  assert.equal(r.error, undefined);
  assert.equal(r.ok, true);
});
