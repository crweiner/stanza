/* 404 page and button style checks against a disposable local site. Read-only.

   STANZA_TEST_BASE_URL=http://localhost:8912 node tests/not-found.cjs

   The site needs pretty permalinks, at least three published posts, and a
   published page with the slug `style-guide`. */
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site.');
}
const missing = new URL('/no-such-page/', base).href;

const tests = [
  ['a missing page explains itself under one heading', async page => {
    const response = await page.goto(missing);
    assert.equal(response.status(), 404);
    assert.deepEqual(await page.locator('h1').allTextContents(), ['There’s nothing at this address.']);
    assert.equal(await page.locator('main .is-style-kicker').textContent(), '404');
  }],
  ['it lists the three newest posts, and their links work', async page => {
    const newest = await (await page.request.get(new URL('/?rest_route=/wp/v2/posts&per_page=3&_fields=link', base).href)).json();
    await page.goto(missing);
    const links = await page.locator('main .wp-block-post-title a').evaluateAll(all => all.map(a => a.href));
    assert.equal(links.length, 3);
    assert.deepEqual(links, newest.map(post => post.link));
    assert.equal((await page.goto(links[0])).status(), 200);
  }],
  ['its search box opens search results', async page => {
    await page.goto(missing);
    await page.locator('main input[type="search"]').fill('hello');
    await Promise.all([page.waitForURL(/[?&]s=hello/), page.locator('main .wp-block-search__button').click()]);
    assert.ok(await page.locator('body.search').count());
  }],
  ['its content fits a small phone screen', async page => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(missing);
    const wide = await page.locator('main *').evaluateAll(all => all.filter(el => el.checkVisibility() && el.getBoundingClientRect().right > innerWidth).map(el => el.className));
    assert.deepEqual(wide, []);
  }],
  ['secondary buttons are quiet and primary buttons are orange', async page => {
    await page.goto(new URL('/style-guide/', base).href);
    const fill = selector => page.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor);
    assert.equal(await fill('main .wp-block-button:not([class*="is-style"]) a'), 'rgb(244, 146, 0)');
    assert.equal(await fill('main .is-style-secondary a'), 'rgb(241, 243, 244)');
  }],
];

(async () => {
  let failed = 0;
  for (const engine of (process.env.STANZA_TEST_ENGINES || 'chromium').split(',')) {
    const browser = await playwright[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
    for (const [name, test] of tests) {
      const page = await browser.newPage({ colorScheme: 'light' });
      try { await test(page); console.log(`PASS ${engine}: ${name}`); } catch (error) { failed++; console.log(`FAIL ${engine}: ${name}\n     ${error.message.slice(0, 600)}`); }
      await page.close();
    }
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
