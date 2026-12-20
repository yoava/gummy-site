import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { TYPES, checkMessage, checkRange } from "./check-commits.mjs";

const script = fileURLToPath(new URL("./check-commits.mjs", import.meta.url));
const ok = (m) => assert.deepEqual(checkMessage(m), [], m);
const bad = (m, re) => {
  const errs = checkMessage(m);
  assert.ok(errs.length > 0, `expected failure: ${m}`);
  if (re) assert.ok(errs.some((e) => re.test(e)), `${errs.join("; ")} should match ${re}`);
};

test("every allowed type passes", () => {
  for (const t of TYPES) ok(`${t}: do a thing`);
});

test("scope is optional and restricted", () => {
  ok("feat(theme): add tokens");
  ok("fix(a-b-1): x");
  bad("feat(Theme): add tokens", /subject must be/);
  bad("feat(the me): add tokens", /subject must be/);
  bad("feat(): add tokens", /subject must be/);
});

test("types are exact", () => {
  bad("Update stuff.");
  bad("feature: add thing", /subject must be/);
  bad("Feat: add thing", /subject must be/);
  bad("feat add thing", /subject must be/);
  bad("feat:add thing", /subject must be/);
});

test("description starts lowercase", () => {
  bad("feat: Add thing", /lowercase/);
  bad("feat: _x", /lowercase/);
  ok("feat: 1st thing");
  ok("feat: `code` first");
  ok("feat: émigré support");
  bad("feat: Émigré support", /lowercase/);
});

test("subject length counts code points", () => {
  ok(`feat: ${"é".repeat(66)}`);
  bad(`feat: ${"é".repeat(67)}`, /max 72/);
});

test("blank line separates subject and body", () => {
  bad("feat: x\nbody", /blank line/);
  ok("feat: x\n\nbody");
  ok("feat: x");
});

test("subject must not end with whitespace, period, ellipsis or ideographic stop", () => {
  bad("fix: stop it ", /must not end/);
  bad("fix: stop it…", /must not end/);
  bad("fix: stop it。", /must not end/);
});

test("git revert subjects fail", () => {
  bad('Revert "feat: add thing"', /subject must be/);
});

test("! footer must be at the start of a line in the last paragraph", () => {
  bad("feat!: x\n\nsee BREAKING CHANGE: inline", /BREAKING CHANGE/);
  bad("feat!: x\n\nBREAKING CHANGE: a\n\nCloses #1", /BREAKING CHANGE/);
  ok("feat!: x\n\nbody\n\nBREAKING-CHANGE: a");
});

test("no trailing period", () => {
  bad("fix: stop it.", /period/);
});

test("subject length limit is 72", () => {
  ok(`feat: ${"a".repeat(66)}`);
  bad(`feat: ${"a".repeat(67)}`, /max 72/);
});

test("! needs a BREAKING CHANGE footer", () => {
  bad("feat!: drop api", /BREAKING CHANGE/);
  bad("feat(x)!: drop api\n\nbody only", /BREAKING CHANGE/);
  ok("feat!: drop api\n\nwhy\n\nBREAKING CHANGE: api removed");
  ok("feat(x)!: drop api\n\nBREAKING CHANGE: api removed");
});

test("autosquash subjects are rejected", () => {
  bad("fixup! feat: add thing", /autosquash/);
  bad("squash! feat: add thing", /autosquash/);
  bad("amend! feat: add thing", /autosquash/);
});

test("range mode in a temp repo", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-commits-"));
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...a], { encoding: "utf8" });
  try {
    git("init", "-q", "-b", "main");
    git("commit", "-q", "--allow-empty", "-m", "Initial commit.");
    const base = git("rev-parse", "HEAD").trim();
    git("commit", "-q", "--allow-empty", "-m", "feat: good one");
    let r = checkRange(`${base}..HEAD`, dir);
    assert.equal(r.count, 1);
    assert.equal(r.failures.length, 0);

    git("commit", "-q", "--allow-empty", "-m", "Update stuff.");
    r = checkRange(`${base}..HEAD`, dir);
    assert.equal(r.count, 2);
    assert.equal(r.failures.length, 1);
    assert.equal(r.failures[0].subject, "Update stuff.");

    // merge commits fail
    git("switch", "-q", "-c", "side", base);
    git("commit", "-q", "--allow-empty", "-m", "fix: side work");
    git("switch", "-q", "main");
    git("merge", "-q", "--no-ff", "-m", "Merge branch side", "side");
    r = checkRange(`${base}..HEAD`, dir);
    assert.equal(r.count, 4);
    assert.equal(r.failures.length, 2);
    assert.match(r.failures[0].errors.join(";"), /merge commits are not allowed/);

    // CLI exit codes
    const run = (...a) => {
      try {
        execFileSync("node", [script, ...a], { cwd: dir, encoding: "utf8", stdio: "pipe" });
        return 0;
      } catch (e) {
        return e.status;
      }
    };
    assert.equal(run(`${base}..HEAD`), 1);
    assert.equal(run(`${base}..HEAD~2`), 0);
    const f = join(dir, "msg.txt");
    writeFileSync(f, "feat: ok\n\n# comment\n");
    assert.equal(run("--message-file", f), 0);
    writeFileSync(f, "Bad message\n");
    assert.equal(run("--message-file", f), 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
