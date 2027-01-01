/* The footer's copyright year, against a local site using Stanza's own footer.
   Read-only.

   STANZA_TEST_BASE_URL=http://localhost:8912 node tests/footer-year.cjs */
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site.');
}

(async () => {
  const browser = await playwright.chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  let failed = 0;
  for (const path of ['/', '/no-such-page/']) {
    try {
      await page.goto(new URL(path, base).href);
      const text = await page.locator('footer').last().innerText();
      assert.match(text, new RegExp(`© ${new Date().getUTCFullYear()} `));
      assert.doesNotMatch(text, /stanza_year/);
      console.log(`PASS ${path} shows the current year`);
    } catch (error) { failed++; console.log(`FAIL ${path} shows the current year\n     ${error.message.slice(0, 300)}`); }
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
