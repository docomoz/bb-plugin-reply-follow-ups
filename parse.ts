// Extracts "next prompt" suggestions from an assistant reply.
//
// Sources, in order of preference:
//   1. The last genui `FollowUps([...])` call (usually inside a ```ui block).
//   2. HTML comments `<!-- next: ... -->`, one suggestion each.
// The reply is untrusted text: we only read string literals, never evaluate it.

export const MAX_SUGGESTIONS = 5;
export const MAX_SUGGESTION_LENGTH = 1000;

export function extractSuggestions(text: string | null | undefined): string[] {
  if (!text) return [];
  const fromFollowUps = extractFollowUps(text);
  const raw = fromFollowUps.length > 0 ? fromFollowUps : extractNextComments(text);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const candidate of raw) {
    const value = candidate.replace(/\s+/g, " ").trim();
    if (value === "" || value.length > MAX_SUGGESTION_LENGTH || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
    if (result.length >= MAX_SUGGESTIONS) break;
  }
  return result;
}

function extractFollowUps(text: string): string[] {
  const marker = /\bFollowUps\s*\(\s*\[/g;
  let lastStart = -1;
  for (let match = marker.exec(text); match !== null; match = marker.exec(text)) {
    lastStart = match.index + match[0].length; // position right after "["
  }
  if (lastStart < 0) return [];
  return readStringArray(text, lastStart);
}

/** Reads string literals from `text` starting just after "[" until the matching "]". */
function readStringArray(text: string, start: number): string[] {
  const values: string[] = [];
  let depth = 1;
  let i = start;
  while (i < text.length && depth > 0) {
    const ch = text[i]!;
    if (ch === '"' || ch === "'" || ch === "`") {
      const literal = readStringLiteral(text, i);
      if (literal === null) return values;
      // Only top-level strings are suggestions; nested ones are objects' fields.
      if (depth === 1 && literal.value !== null) values.push(literal.value);
      i = literal.end;
      continue;
    }
    if (ch === "[" || ch === "{" || ch === "(") depth += 1;
    else if (ch === "]" || ch === "}" || ch === ")") depth -= 1;
    i += 1;
  }
  return values;
}

const SIMPLE_ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  b: "\b",
  f: "\f",
  v: "\v",
  "0": "\0",
};

/**
 * Reads one JS string literal starting at `start` (the quote). Returns its
 * value (null for a template literal with `${}` interpolation) and the index
 * after the closing quote, or null when the literal is unterminated.
 */
function readStringLiteral(
  text: string,
  start: number,
): { value: string | null; end: number } | null {
  const quote = text[start]!;
  let out = "";
  let interpolated = false;
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === quote) return { value: interpolated ? null : out, end: i + 1 };
    if (ch === "\n" && quote !== "`") return null;
    if (quote === "`" && ch === "$" && text[i + 1] === "{") interpolated = true;
    if (ch === "\\") {
      const next = text[i + 1];
      if (next === undefined) return null;
      if (next === "u") {
        const braced = /^\{([0-9a-fA-F]{1,6})\}/.exec(text.slice(i + 2, i + 10));
        const plain = /^[0-9a-fA-F]{4}/.exec(text.slice(i + 2, i + 6));
        if (braced) {
          out += String.fromCodePoint(Number.parseInt(braced[1]!, 16));
          i += 2 + braced[0].length;
          continue;
        }
        if (plain) {
          out += String.fromCharCode(Number.parseInt(plain[0], 16));
          i += 6;
          continue;
        }
      }
      out += SIMPLE_ESCAPES[next] ?? next;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return null;
}

function extractNextComments(text: string): string[] {
  const values: string[] = [];
  const pattern = /<!--\s*next\s*:\s*([\s\S]*?)-->/gi;
  for (let match = pattern.exec(text); match !== null; match = pattern.exec(text)) {
    values.push(match[1]!);
  }
  return values;
}
