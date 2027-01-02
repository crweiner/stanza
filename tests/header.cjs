/* The header on narrow screens, against a disposable local site using Stanza's
   own header. Changes the site title, and puts it back when it finishes.

   STANZA_TEST_BASE_URL=http://localhost:8912 STANZA_TEST_ADMIN=user:pass node tests/header.cjs
   Set STANZA_TEST_ENGINES=chromium,firefox,webkit to check more browsers. */
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
const account = process.env.STANZA_TEST_ADMIN;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname) || !account) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site, and STANZA_TEST_ADMIN.');
}
const url = path => new URL(path, base).href;

(async () => {
  const chrome = await playwright.chromium.launch({ channel: 'chrome' });
  const admin = await chrome.newPage();
  const [user, ...pass] = account.split(':');
  await admin.goto(url('/wp-login.php'));
  await admin.fill('#user_login', user);
  await admin.fill('#user_pass', pass.join(':'));
  await Promise.all([admin.waitForURL(/wp-admin/), admin.click('#wp-submit')]);
  await admin.goto(url('/wp-admin/post-new.php'));
  const rename = title => admin.evaluate(data => wp.apiFetch({ path: '/wp/v2/settings', method: 'POST', data }), { title });
  const { title: original } = await admin.evaluate(() => wp.apiFetch({ path: '/wp/v2/settings' }));

  const pages = [];
  for (const engine of (process.env.STANZA_TEST_ENGINES || 'chromium').split(',')) {
    const browser = await playwright[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
    pages.push([engine, browser, await browser.newPage()]);
  }
  let failed = 0;
  try {
    for (const title of ['ChandlerWeiner.com', 'Supercalifragilisticexpialidocious']) {
      await rename(title);
      for (const [engine, , page] of pages) {
        for (const width of [320, 375]) {
          const name = `[${engine}] “${title}” fits at ${width}px`;
          try {
            await page.setViewportSize({ width, height: 700 });
            await page.goto(base);
            const header = page.locator('header').first();
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, 'No sideways scrolling');
            const boxes = await header.locator('.wp-block-site-title, a[aria-label="Search"], button:visible').evaluateAll(all =>
              all.map(el => el.getBoundingClientRect()).filter(box => box.width).map(({ left, right }) => ({ left, right })));
            assert.ok(boxes.length >= 4, 'The title, search, color mode and menu are all there');
            boxes.forEach((box, i) => {
              assert.ok(box.left >= 0 && box.right <= width, `Inside the screen: ${JSON.stringify(box)}`);
              assert.ok(!i || box.left >= boxes[i - 1].right - 0.5, 'Nothing overlaps');
            });
            if (title === 'ChandlerWeiner.com') {
              const lines = await header.locator('.wp-block-site-title').evaluate(el => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size; });
              assert.equal(lines, 1, 'An ordinary title stays on one line');
            }
            console.log(`PASS ${name}`);
          } catch (error) { failed++; console.log(`FAIL ${name}\n     ${error.message.replace(/\s+/g, ' ').slice(0, 250)}`); }
        }
      }
    }
  } finally {
    await rename(original);
    await Promise.all([chrome, ...pages.map(([, browser]) => browser)].map(browser => browser.close()));
  }
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
