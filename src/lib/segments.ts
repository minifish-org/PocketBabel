import type { Direction } from './translation';

export interface Segment {
  text: string;
  translate: boolean;
}

// Marian sometimes continues a standalone greeting as if it were dialogue.
// Give short, unquoted English phrases explicit boundaries. Preserve the user's
// own quotes, multiline layout, mixed-script text and numbers as supplied.
export async function translatePassage(
  input: string,
  direction: Direction,
  infer: (text: string) => Promise<string>,
) {
  if (direction !== 'en-zh') return infer(input);
  const phrase = /^[A-Za-z]+(?:['’-][A-Za-z]+)*(?: [A-Za-z]+(?:['’-][A-Za-z]+)*){0,3}[.!?]?$/.test(
    input,
  );
  const output = (await infer(phrase ? '"' + input + '"' : input)).trim();
  const text = phrase ? (output.match(/^["“]([^"”]+)["”]/)?.[1] ?? output) : output;
  return text
    .replace(/(\p{Script=Han}) +(?=\p{Script=Han})/gu, '$1')
    .replace(/(\p{Script=Han}),/gu, '$1，')
    .replace(/(\p{Script=Han})\?/gu, '$1？')
    .replace(/(\p{Script=Han})!/gu, '$1！');
}

// Keep paragraph layout and bound each Marian input well below its 512-token window.
export function splitText(text: string, direction: Direction): Segment[] {
  const segments: Segment[] = [];
  const limit = direction === 'en-zh' ? 300 : 120;
  const add = (value: string, translate = false) => {
    if (value) segments.push({ text: value, translate });
  };
  for (const line of text.split(/(\r\n|\r|\n)/)) {
    let rest = line;
    while (rest) {
      const space = rest.match(/^\s+/)?.[0];
      if (space) {
        add(space);
        rest = rest.slice(space.length);
        continue;
      }
      let cut = rest.length;
      if (rest.length > limit) {
        const head = rest.slice(0, limit);
        const endings = head.match(/.*(?:[。！？；]|[.!?;](?=\s))/u);
        const boundary = head.match(/.*(?:[，、,]|\s)/u);
        cut = endings?.[0].length ?? boundary?.[0].length ?? limit;
        if (/[\uD800-\uDBFF]/.test(rest.charAt(cut - 1))) cut--;
      }
      const chunk = rest.slice(0, cut).trimEnd();
      add(chunk, /\p{L}/u.test(chunk));
      rest = rest.slice(chunk.length);
    }
  }
  return segments;
}

export async function translateSegments(
  text: string,
  direction: Direction,
  translate: (input: string) => Promise<string>,
  report: (done: number, total: number) => void,
) {
  const segments = splitText(text, direction);
  const total = segments.filter((part) => part.translate).length;
  let done = 0;
  let result = '';
  let previousTranslated = false;
  for (const part of segments) {
    if (part.translate) {
      report(done, total);
      const output = (await translatePassage(part.text, direction, translate)).trim();
      if (!output)
        throw new Error(
          `Empty translation for section ${done + 1} of ${total}. Try a shorter passage.`,
        );
      if (previousTranslated && direction === 'zh-en') result += ' ';
      result += output;
      done++;
    } else {
      result += part.text;
    }
    previousTranslated = part.translate;
  }
  return result;
}
