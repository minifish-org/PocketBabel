export interface ShadowingSentence {
  id: string;
  text: string;
}

export interface ShadowingToken {
  text: string;
  isWord: boolean;
}

export const SHADOWING_PLAYBACK_RATES = [0.5, 0.75, 0.9, 1, 1.25] as const;

const ENGLISH_WORD_PATTERN = /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/;
const TOKEN_PATTERN = /([A-Za-z]+(?:['’-][A-Za-z]+)*)/g;

export function splitIntoShadowingSentences(text: string): ShadowingSentence[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return [];
  }

  const segments =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? Array.from(
          new Intl.Segmenter('en', { granularity: 'sentence' }).segment(normalized),
          ({ segment }) => segment.trim(),
        )
      : normalized.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)?.map((segment) => segment.trim()) ?? [];

  return segments
    .filter(Boolean)
    .map((sentence, index) => ({
      id: `${index}-${sentence}`,
      text: sentence,
    }));
}

export function tokenizeShadowingSentence(text: string): ShadowingToken[] {
  return text
    .split(TOKEN_PATTERN)
    .filter(Boolean)
    .map((token) => ({
      text: token,
      isWord: ENGLISH_WORD_PATTERN.test(token),
    }));
}
