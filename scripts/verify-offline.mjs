import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';

const isWebKit = process.env.BROWSER === 'webkit';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const destination = `output/playwright/${isWebKit ? 'webkit' : 'chromium'}`;
await mkdir(destination, { recursive: true });
let browser;
try {
  browser = await (isWebKit ? webkit : chromium).launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    channel: !isWebKit ? process.env.CHROME_CHANNEL : undefined,
  });
  const context = await browser.newContext({
    viewport: isWebKit ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    colorScheme: 'light',
    locale: 'en-US',
  });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  context.on('request', (request) => {
    const target = new URL(request.url());
    if (target.protocol === 'https:') external.push(target.hostname);
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const direction = page.locator('.model-strip .model-detail');
  const input = page.locator('#source-text');
  const result = page.locator('#translated-text');
  async function waitForStatus(pattern) {
    const expected = direction.filter({ hasText: pattern });
    const failure = page.locator('.model-strip .model-detail[role="alert"]');
    await expected.or(failure).first().waitFor({ timeout: 180_000 });
    assert.match(await direction.innerText(), pattern);
  }
  async function translate(text, expected) {
    const installing = (await direction.innerText()).includes('Not downloaded');
    await input.fill(text);
    await input.press('Control+Enter');
    if (installing) {
      // Both selectors must lock, each showing exactly one label and one arrow.
      await button('Cancel').waitFor();
      const languages = page.getByRole('combobox');
      assert.deepEqual(
        await languages.evaluateAll((fields) =>
          fields.map((field) => [
            field.textContent,
            field.matches(':disabled'),
            field.querySelectorAll('svg').length,
          ]),
        ),
        [
          ['English', true, 1],
          ['Chinese', true, 1],
        ],
      );
    }
    await waitForStatus(/Ready for offline use|Repair|failed|Error|could not|unavailable/i);
    const value = await result.inputValue();
    assert.match(value, expected, await direction.innerText());
    console.log(`${text} → ${value}`);
  }
  async function capture(name) {
    // ResizeObserver and the renderer each need a frame after a pane changes size.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await page.screenshot({
      path: `${destination}/${name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
  }
  try {
    await page.goto(url);
    await waitForStatus(/Not downloaded/);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await caches.open('unrelated-cache');
    });
    assert.equal(external.length, 0, 'Opening the app must not fetch model assets');
    assert.equal(await button('Download English → Chinese').count(), 0);
    await button('Settings').click();
    await page.getByText('App saved for offline use').waitFor();
    await capture('settings');
    await button('Close').click();
    await capture('start');
    await translate('Where is the nearest train station?', /\p{Script=Han}/u);
    assert.ok(external.includes('huggingface.co'));
    await capture('online');
    await context.setOffline(true);
    external.length = 0;
    await page.reload();
    await waitForStatus(/Ready for offline use/);
    await translate(
      'Good morning.\n\nHow are you today?',
      /^(早安|早上好)[。！]?\n\n.*\p{Script=Han}/u,
    );
    await capture('offline-en-zh');
    await button('Swap direction').click();
    assert.match(await input.inputValue(), /\p{Script=Han}/u);
    await input.fill('你好');
    await page.locator('.translate-action').click();
    await page
      .getByRole('alert')
      .filter({ hasText: /not downloaded/ })
      .waitFor();
    assert.equal(external.length, 0);
    console.log('Offline reload and missing reverse direction passed.');
    await context.setOffline(false);
    await button('Settings').click();
    await button('Download Chinese → English').click();
    const offline = page.getByRole('region', { name: 'Offline models' });
    await offline.getByRole('progressbar').waitFor();
    await offline.getByRole('button', { name: 'Cancel' }).click();
    await button('Close').click();
    await waitForStatus(/Download stopped/);
    await button('Resume Chinese → English').click();
    await waitForStatus(/Ready for offline use/);
    assert.equal(await page.getByRole('alert').count(), 0);
    await context.setOffline(true);
    external.length = 0;
    await page.reload();
    await waitForStatus(/Ready for offline use/);
    await button('Swap direction').click();
    await waitForStatus(/Ready for offline use/);
    await translate('我喜欢学习新的语言。', /language/i);
    await capture('offline-zh-en');
    // The UI kit and its settings controls must work in a fresh offline document.
    const gear = button('Settings');
    await gear.press('Enter');
    await page.getByRole('radio', { name: 'API', exact: true }).click();
    const remember = page.getByRole('switch', { name: /Remember key/ });
    await remember.press('Space');
    assert.equal(await remember.getAttribute('aria-checked'), 'true');
    await button('Clear model').click();
    assert.equal(await page.getByLabel('Model', { exact: true }).inputValue(), '');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await gear.click();
    assert.equal(await page.getByRole('radio', { name: 'On-device' }).isChecked(), true);
    await page.getByRole('radio', { name: '简体中文' }).click();
    await button('Save settings').click();
    assert.match(await result.inputValue(), /language/i);
    await capture('offline-localized');
    await button('设置').click();
    await capture('offline-settings');
    await page.getByRole('radio', { name: 'English' }).click();
    await button('保存设置').click();
    assert.equal(external.length, 0, 'Offline use must not contact model or API servers');
    console.log('Both directions passed after offline reload.');

    // Keep the same size to ensure the digest is being checked, not just the length.
    await page.evaluate(async () => {
      const cache = await caches.open('pocketbabel-model-en-zh');
      const key = (await cache.keys()).find((item) => item.url.endsWith('/config.json'));
      const data = new Uint8Array(await (await cache.match(key)).arrayBuffer());
      data[0] ^= 1;
      await cache.put(key, new Response(data));
    });
    await page.reload();
    await waitForStatus(/damaged/);
    assert.ok(await page.locator('.translate-action').isDisabled());
    await capture('corruption');
    await context.setOffline(false);
    await button('Repair English → Chinese').click();
    await waitForStatus(/Ready for offline use/);
    await button('Settings').click();
    await button('Remove English → Chinese').click();
    await capture('remove-confirmation');
    await button('Remove model').click();
    await page
      .getByRole('dialog')
      .getByText(/Not downloaded/)
      .waitFor();
    await button('Close').click();
    await context.setOffline(true);
    await page.reload();
    await waitForStatus(/Not downloaded/);
    await button('Swap direction').click();
    await waitForStatus(/Ready for offline use/);
    await translate('你好，世界。', /world/i);
    const names = await page.evaluate(() => caches.keys());
    assert.ok(names.includes('unrelated-cache'));
    assert.ok(!names.includes('pocketbabel-model-en-zh'));
    await page.evaluate(async () => {
      const name = (await caches.keys()).find((key) => key.startsWith('workbox-precache-'));
      const cache = await caches.open(name);
      await cache.delete((await cache.keys()).find((item) => item.url.endsWith('.wasm')));
    });
    await page.reload();
    await page
      .getByRole('alert')
      .filter({ hasText: /App download failed/ })
      .waitFor();
    console.log('An incomplete app shell is reported independently of model storage.');
    assert.deepEqual(errors, []);
    console.log('Corruption, repair, isolated deletion and surviving offline model passed.');
  } catch (error) {
    console.error(await page.locator('body').innerText(), errors);
    await page.screenshot({ path: `${destination}/failure.png`, fullPage: true });
    throw error;
  } finally {
    await context.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
