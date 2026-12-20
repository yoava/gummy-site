// Checks commit messages against Conventional Commits.
// Usage: node scripts/check-commits.mjs <revision-range>
//        node scripts/check-commits.mjs --message-file <path>
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const TYPES = ["feat", "fix", "perf", "refactor", "docs", "test", "build", "ci", "chore", "style", "revert"];
const MAX_SUBJECT = 72;
const SUBJECT_RE = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9-]+\\))?(!)?: (.+)$`);
const AUTOSQUASH_RE = /^(fixup|squash|amend)!/;
const BREAKING_FOOTER_RE = /^BREAKING[ -]CHANGE: \S/mu;

/** Returns a list of problems; empty means the message conforms. */
export function checkMessage(message) {
  const lines = message.replace(/\r\n/g, "\n").split("\n");
  const subject = lines[0] ?? "";
  const rest = lines.slice(1);
  const errors = [];

  if (AUTOSQUASH_RE.test(subject)) {
    return ["autosquash subject: squash it before merge"];
  }
  const length = [...subject].length;
  if (length > MAX_SUBJECT) {
    errors.push(`subject is ${length} chars, max ${MAX_SUBJECT}`);
  }
  if (rest.some((l) => l.trim()) && rest[0] !== "") errors.push("a blank line must separate subject and body");
  if (/[\s.…。]$/u.test(subject)) errors.push("subject must not end with whitespace, a period, … or 。");
  const m = SUBJECT_RE.exec(subject);
  if (!m) {
    errors.push(`subject must be "type(scope)!: description" with type one of ${TYPES.join("|")}`);
    return errors;
  }
  const [, , , bang, description] = m;
  if (!/^[\p{Ll}\d`]/u.test(description)) errors.push("description must start with a lowercase letter, a digit or a backtick");
  if (bang) {
    const paragraphs = message.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
    const footer = paragraphs.length > 1 ? paragraphs[paragraphs.length - 1] : "";
    if (!BREAKING_FOOTER_RE.test(footer)) errors.push('"!" requires a "BREAKING CHANGE:" footer in the last paragraph');
  }
  return errors;
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/** Checks every commit in a range, merges included (they fail); returns [{ sha, subject, errors }] for failures. */
export function checkRange(range, cwd) {
  const run = (args) => git(cwd ? ["-C", cwd, ...args] : args);
  const shas = run(["rev-list", "--end-of-options", range]).split("\n").filter(Boolean);
  const failures = [];
  for (const sha of shas) {
    const message = run(["log", "-1", "--format=%B", sha]).trimEnd();
    const errors = checkMessage(message);
    if (run(["log", "-1", "--format=%P", sha]).trim().split(/\s+/).filter(Boolean).length > 1) {
      errors.unshift("merge commits are not allowed; history is linear");
    }
    if (errors.length) failures.push({ sha: sha.slice(0, 7), subject: message.split("\n")[0], errors });
  }
  return { count: shas.length, failures };
}

function main(argv) {
  let failures;
  let count;
  if (argv[0] === "--message-file") {
    if (!argv[1]) throw new Error("--message-file needs a path");
    const text = readFileSync(argv[1], "utf8")
      .split(/\r?\n/)
      .filter((l) => !l.startsWith("#"))
      .join("\n")
      .trim();
    const errors = checkMessage(text);
    count = 1;
    failures = errors.length ? [{ sha: "message", subject: text.split("\n")[0], errors }] : [];
  } else if (argv.length === 1 && !argv[0].startsWith("-")) {
    ({ count, failures } = checkRange(argv[0]));
  } else {
    console.error("usage: check-commits.mjs <revision-range> | --message-file <path>");
    return 2;
  }
  for (const f of failures) {
    console.error(`${f.sha} ${f.subject}`);
    for (const e of f.errors) console.error(`  - ${e}`);
  }
  if (failures.length) {
    console.error(`${failures.length} of ${count} commit(s) do not conform.`);
    return 1;
  }
  console.log(`${count} commit(s) conform.`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
