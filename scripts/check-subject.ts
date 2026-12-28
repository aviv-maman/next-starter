import { readFileSync } from "node:fs";

const path = process.argv[2];
if (!path) throw new Error("Expected a commit message file");
const subject = readFileSync(path, "utf8").split(/\r?\n/, 1)[0] ?? "";
const generated = /^(?:Merge|Revert|fixup!|squash!|amend!) /;
const format =
  /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)\([a-z0-9]+(?:-[a-z0-9]+)*\)!?: [A-Z].*$/u;

if (
  !generated.test(subject) &&
  (!format.test(subject) ||
    [...subject].length > 100 ||
    subject.trimEnd() !== subject ||
    subject.endsWith("."))
) {
  process.stderr.write(
    "Use type(scope): Description with an uppercase initial, no final period and at most 100 characters. Example: fix(web): Restore keyboard focus\n",
  );
  process.exitCode = 1;
}
