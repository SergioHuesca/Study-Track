/**
 * Expand/contract guard (S-02 AC3): a migration that removes or rewrites existing data
 * structures must be reviewed as a "contract" change. Pure so it can be unit tested.
 */

export type Finding = { file: string; line: number; statement: string };

const DESTRUCTIVE: RegExp[] = [
  /\bDROP\s+(TABLE|COLUMN|SCHEMA|INDEX|TYPE|VIEW|CONSTRAINT|SEQUENCE)\b/i,
  /\bALTER\s+TABLE\b[\s\S]*\bDROP\b/i,
  /\bRENAME\b/i,
  /\bALTER\s+COLUMN\b[\s\S]*\b(SET\s+DATA\s+)?TYPE\b/i,
  /\bALTER\s+COLUMN\b[\s\S]*\bSET\s+NOT\s+NULL\b/i,
  /\bTRUNCATE\b/i,
  /\bDELETE\s+FROM\b/i,
];

/** Splits drizzle SQL on statement breakpoints and semicolons, keeping 1-based line numbers. */
function statements(sql: string): { text: string; line: number }[] {
  const out: { text: string; line: number }[] = [];
  const separator = /--> statement-breakpoint|;/g;
  let from = 0;
  const push = (to: number) => {
    const chunk = sql.slice(from, to);
    const text = chunk.replace(/--[^\n]*/g, "").trim();
    if (text) {
      const firstChar = from + chunk.search(/\S/);
      out.push({ text, line: sql.slice(0, firstChar).split("\n").length });
    }
  };
  for (const match of sql.matchAll(separator)) {
    push(match.index);
    from = match.index + match[0].length;
  }
  push(sql.length);
  return out;
}

export function findDestructive(file: string, sql: string): Finding[] {
  return statements(sql)
    .filter((s) => DESTRUCTIVE.some((re) => re.test(s.text)))
    .map((s) => ({
      file,
      line: s.line,
      statement: s.text.replace(/\s+/g, " ").slice(0, 160),
    }));
}
