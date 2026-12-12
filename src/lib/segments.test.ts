import { describe, expect, it, vi } from 'vitest';
import { splitText, translatePassage, translateSegments } from './segments';

describe('on-device passages', () => {
  it('preserves line breaks, spaces, emoji and numeric lines', async () => {
    const translate = vi.fn(async (text: string) => (text === '你好' ? 'Hello' : 'Bye'));
    const progress = vi.fn();
    const output = await translateSegments(
      '  你好 \r\n\r\n2026 × 3\n🚲\n再见',
      'zh-en',
      translate,
      progress,
    );
    expect(translate.mock.calls).toEqual([['你好'], ['再见']]);
    expect(output).toBe('  Hello \r\n\r\n2026 × 3\n🚲\nBye');
    expect(progress.mock.calls).toEqual([
      [0, 2],
      [1, 2],
    ]);
  });

  it('keeps sentence boundaries when possible and never cuts a surrogate pair', () => {
    for (const entry of [
      'This sentence should stay together. ' + 'word '.repeat(120),
      '中'.repeat(119) + '🏮' + '文'.repeat(200),
      'abc '.repeat(30) + 'x'.repeat(410),
    ]) {
      const parts = splitText(entry, 'zh-en');
      expect(parts.map((part) => part.text).join('')).toBe(entry);
      expect(parts.every((part) => part.text.length <= 120)).toBe(true);
      expect(parts.every((part) => !/[\uD800-\uDBFF]$/.test(part.text))).toBe(true);
    }
    expect(splitText('你好。' + '好'.repeat(200), 'zh-en')[0].text).toBe('你好。');
  });

  it('isolates short English phrases and leaves mixed scripts and source quotes alone', async () => {
    const infer = vi.fn(async () => '"早安" "早安"');
    expect(await translatePassage('Good morning.', 'en-zh', infer)).toBe('早安');
    expect(infer).toHaveBeenCalledWith('"Good morning."');
    expect(await translatePassage('"Hi"', 'en-zh', infer)).toBe('"早安" "早安"');
    await translatePassage('A.I. 公司', 'en-zh', infer);
    expect(infer).toHaveBeenLastCalledWith('A.I. 公司');
    expect(await translatePassage('Where?', 'en-zh', async () => '在 哪里?')).toBe('在哪里？');
  });

  it('fails the whole translation when any passage fails', async () => {
    await expect(
      translateSegments(
        '你好\n再见',
        'zh-en',
        async (text) => (text === '你好' ? 'hello' : ' '),
        vi.fn(),
      ),
    ).rejects.toThrow('section 2 of 2');
  });
});
