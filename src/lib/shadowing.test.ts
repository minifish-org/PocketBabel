import { describe, expect, it } from 'vitest';
import { splitIntoShadowingSentences, tokenizeShadowingSentence } from './shadowing';

describe('shadowing text helpers', () => {
  it('splits English text into stable sentence units', () => {
    expect(splitIntoShadowingSentences('Hello world.  How are you?\nI am fine!')).toEqual([
      { id: '0-Hello world.', text: 'Hello world.' },
      { id: '1-How are you?', text: 'How are you?' },
      { id: '2-I am fine!', text: 'I am fine!' },
    ]);
  });

  it('returns no sentences for blank text', () => {
    expect(splitIntoShadowingSentences(' \n ')).toEqual([]);
  });

  it('marks only English words as dictionary targets', () => {
    expect(tokenizeShadowingSentence("Don't stop, please.")).toEqual([
      { text: "Don't", isWord: true },
      { text: ' ', isWord: false },
      { text: 'stop', isWord: true },
      { text: ', ', isWord: false },
      { text: 'please', isWord: true },
      { text: '.', isWord: false },
    ]);
  });
});
