/**
 * Pure draft helpers for combining multiple follow-up suggestions in the composer
 * separated by a blank line ("\n\n"), without overwriting previously clicked items.
 */

export interface MentionSpan {
  from: number;
  to: number;
}

interface BlockSpan {
  text: string;
  start: number;
  end: number;
}

function parseBlocks(text: string): BlockSpan[] {
  const blocks: BlockSpan[] = [];
  const re = /[^\n]+(?:\n(?!\n)[^\n]+)*/gu;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    blocks.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return blocks;
}

/** Whether `suggestion` is already present as one of the blank-line-separated blocks in `draftText`. */
export function isSuggestionSelected(draftText: string, suggestion: string): boolean {
  const target = suggestion.trim();
  if (!target) return false;
  return parseBlocks(draftText).some((b) => b.text.trim() === target);
}

/**
 * Toggle `suggestion` inside a draft:
 * - Empty draft → sets text to `suggestion`.
 * - Not present yet → appends with a blank line (`\n\n`), preserving existing text and mentions.
 * - Already present as a paragraph block → removes that block cleanly (rebasing any later mentions).
 */
export function toggleSuggestionInDraft<M extends MentionSpan>(
  draftText: string,
  mentions: readonly M[],
  suggestion: string,
): { text: string; mentions: M[] } {
  const target = suggestion.trim();
  if (!target) return { text: draftText, mentions: [...mentions] };

  const blocks = parseBlocks(draftText);
  if (blocks.length === 0) {
    return { text: target, mentions: [] };
  }

  const existingIndex = blocks.findIndex((b) => b.text.trim() === target);
  if (existingIndex === -1) {
    // Append separated by exactly two newlines ("\n\n"), without trimming inside any mention.
    const maxMentionEnd = mentions.reduce((max, m) => Math.max(max, m.to), 0);
    let trimmedEnd = draftText.length;
    while (trimmedEnd > maxMentionEnd && /\s/u.test(draftText[trimmedEnd - 1]!)) {
      trimmedEnd -= 1;
    }
    const prefix = draftText.slice(0, trimmedEnd);
    return {
      text: `${prefix}\n\n${target}`,
      mentions: [...mentions],
    };
  }

  // Remove the matched block and normalize separator cleanly while rebasing later mentions.
  const targetBlock = blocks[existingIndex]!;
  // Do not remove a block if a mention overlaps it.
  if (mentions.some((m) => m.from < targetBlock.end && m.to > targetBlock.start)) {
    return { text: draftText, mentions: [...mentions] };
  }

  const remaining = blocks.filter((_, idx) => idx !== existingIndex);
  if (remaining.length === 0) {
    return { text: "", mentions: [] };
  }

  let nextText = "";
  const offsets: Array<{ oldStart: number; oldEnd: number; delta: number }> = [];
  for (let i = 0; i < remaining.length; i += 1) {
    const blk = remaining[i]!;
    if (i > 0) nextText += "\n\n";
    const newStart = nextText.length;
    nextText += blk.text;
    offsets.push({ oldStart: blk.start, oldEnd: blk.end, delta: newStart - blk.start });
  }

  const nextMentions: M[] = [];
  for (const m of mentions) {
    const host = offsets.find((o) => m.from >= o.oldStart && m.to <= o.oldEnd);
    if (host) {
      nextMentions.push({ ...m, from: m.from + host.delta, to: m.to + host.delta });
    }
  }
  return { text: nextText, mentions: nextMentions };
}
