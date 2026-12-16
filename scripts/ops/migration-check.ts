/**
 * Expand/contract guard (S-02 AC3): a migration that removes or rewrites existing data
 * structures must be reviewed as a "contract" change. Pure so it can be unit tested.
 */

export type Finding = { file: string; line: number; statement: string };

const DESTRUCTIVE: RegExp[] = [
  // Any DROP except relaxing ones (DROP DEFAULT, DROP NOT NULL).
  /\bDROP\b(?!\s+(DEFAULT|NOT\s+NULL)\b)/i,
  /\bRENAME\b/i,
  /\bALTER\s+COLUMN\s+\S+\s+(SET\s+DATA\s+)?TYPE\b/i,
  /\bSET\s+NOT\s+NULL\b/i,
  /\bTRUNCATE\b/i,
  /\bDELETE\s+FROM\b/i,
  // Data rewrites; "ON UPDATE ..." in a foreign key is not one.
  /(?<!\bON\s+)\bUPDATE\b/i,
];

/** Adding a NOT NULL column without a default fails on (or rewrites) a non-empty table. */
function addsRequiredColumn(statement: string) {
  return (
    /\bADD\s+COLUMN\b[\s\S]*\bNOT\s+NULL\b/i.test(statement) &&
    !/\bDEFAULT\b/i.test(statement)
  );
}

/** Same length, newlines kept, so offsets and line numbers still match the source. */
const blank = (s: string) => s.replace(/[^\n]/g, " ");
const fill = (s: string) => s.replace(/[^\n]/g, "_");

/**
 * Hides everything that is not SQL keywords: comments, string literals, quoted
 * identifiers and dollar-quoted bodies. Drizzle's breakpoint comments become `;`.
 */
export function sanitize(sql: string): string {
  const token =
    /--> statement-breakpoint|--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"(?:[^"]|"")*"|\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/g;
  return sql.replace(token, (m) => {
    if (m === "--> statement-breakpoint") return ";" + blank(m.slice(1));
    if (m.startsWith("--") || m.startsWith("/*") || m.startsWith("$"))
      return blank(m);
    return m[0] + fill(m.slice(1, -1)) + m[m.length - 1];
  });
}

function statements(
  sql: string,
): { text: string; raw: string; line: number }[] {
  const clean = sanitize(sql);
  const out: { text: string; raw: string; line: number }[] = [];
  let from = 0;
  const push = (to: number) => {
    const chunk = clean.slice(from, to);
    const offset = chunk.search(/\S/);
    if (offset >= 0) {
      const start = from + offset;
      out.push({
        text: chunk.trim(),
        raw: sql.slice(start, to).trim(),
        line: sql.slice(0, start).split("\n").length,
      });
    }
  };
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === ";") {
      push(i);
      from = i + 1;
    }
  }
  push(clean.length);
  return out;
}

export function findDestructive(file: string, sql: string): Finding[] {
  return statements(sql)
    .filter(
      (s) =>
        DESTRUCTIVE.some((re) => re.test(s.text)) || addsRequiredColumn(s.text),
    )
    .map((s) => ({
      file,
      line: s.line,
      statement: s.raw.replace(/\s+/g, " ").slice(0, 160),
    }));
}

/** A `git diff --name-status` line for a migration SQL file. */
export type Change = { status: string; file: string };

/** Applied migrations must never change: drizzle won't re-run them. */
export function changedExisting(changes: Change[]): Change[] {
  return changes.filter((c) => !c.status.startsWith("A"));
}

type Journal = { entries: { tag: string; when: number }[] };

/**
 * Drizzle applies a migration only if its `when` is newer than the last applied one,
 * so a new entry dated before main's newest would be skipped silently in production.
 */
export function journalProblems(base: Journal, head: Journal): string[] {
  const known = new Set(base.entries.map((e) => e.tag));
  const newest = Math.max(0, ...base.entries.map((e) => e.when));
  const problems: string[] = [];
  let previous = newest;
  for (const e of head.entries.filter((e) => !known.has(e.tag))) {
    if (e.when <= previous)
      problems.push(
        `${e.tag}: "when" ${e.when} is not after ${previous}. Regenerate it on top of main.`,
      );
    previous = Math.max(previous, e.when);
  }
  for (const tag of known)
    if (!head.entries.some((e) => e.tag === tag))
      problems.push(`${tag}: removed from the journal.`);
  return problems;
}
