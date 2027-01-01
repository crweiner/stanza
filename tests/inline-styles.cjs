/* Inline text style checks against a disposable local site, on the page and in
   the block editor. Read-only once the fixture post exists:

   wp post create tests/fixtures/inline-styles.html --post_status=publish --post_title="Inline styles"

   STANZA_TEST_BASE_URL=http://localhost:8912 STANZA_TEST_ADMIN=user:pass \
   STANZA_TEST_INLINE_POST=5 node tests/inline-styles.cjs

   The post needs one approved comment containing <code>. */
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
const post = process.env.STANZA_TEST_INLINE_POST;
const admin = process.env.STANZA_TEST_ADMIN;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname) || !post || !admin) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site, STANZA_TEST_INLINE_POST and STANZA_TEST_ADMIN.');
}

/* Runs in the page. Sizes are relative to the surrounding text. */
const readAll = (root, selector) => [...root.querySelectorAll(selector)].map(el => {
  const s = getComputedStyle(el);
  const around = getComputedStyle(el.parentElement);
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = color => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].join(); };
  const px = value => parseFloat(value);
  return {
    where: `${el.textContent.slice(0, 20)} in ${el.parentElement.outerHTML.slice(0, 90)}`,
    chip: [s.fontFamily, (px(s.fontSize) / px(around.fontSize)).toFixed(2), (px(s.paddingLeft) / px(s.fontSize)).toFixed(2), rgb(s.backgroundColor), s.borderLeftWidth, s.borderLeftStyle, s.borderRadius].join(' | '),
    font: s.fontFamily.split(',')[0].replaceAll('"', ''),
    size: px(s.fontSize),
    color: rgb(s.color),
    around: rgb(around.color),
    fill: rgb(s.backgroundColor),
    borders: [s.borderTopWidth, s.borderBottomWidth],
    line: rgb(s.borderBottomColor),
  };
});
const read = (frame, selector) => frame.locator('body').evaluate(new Function('body', 'selector', `return (${readAll})(body.querySelector('.wp-block-post-content'), selector)`), selector);
const token = (frame, name) => frame.locator('body').evaluate((body, name) => {
  const el = body.querySelector('.wp-block-post-content').appendChild(document.createElement('i'));
  el.style.color = `var(--wp--preset--color--${name})`;
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = getComputedStyle(el).color; ctx.fillRect(0, 0, 1, 1); el.remove();
  return [...ctx.getImageData(0, 0, 1, 1).data].join();
}, name);

const shared = [
  ['inline code looks the same in every block', async frame => {
    const [paragraph, ...rest] = await read(frame, 'code:not(pre:not(.wp-block-verse) code)');
    assert.equal(paragraph.font, 'JetBrains Mono');
    assert.equal(paragraph.color, await token(frame, 'foreground'));
    assert.ok(rest.length > 40, `Found ${rest.length} more`);
    const wrong = rest.filter(item => item.chip !== paragraph.chip).map(item => item.where);
    assert.deepEqual(wrong, []);
  }],
  ['code on a colored background keeps the text color around it', async frame => {
    const items = await read(frame, '.wp-block-button code, .is-style-kicker code, .has-tag-petrol-background-color code');
    assert.equal(items.length, 3);
    items.forEach(item => assert.equal(item.color, item.around, item.where));
  }],
  ['code blocks and plain pre are not turned into inline chips', async frame => {
    const items = await read(frame, '.wp-block-code code, .wp-block-preformatted code, pre.raw code');
    assert.ok(items.length >= 3);
    items.forEach(item => assert.equal(item.fill, '0,0,0,0', item.where));
  }],
  ['keys, sample output and preformatted text use the theme\'s code font', async frame => {
    const items = await read(frame, 'kbd, samp, .wp-block-preformatted, pre.raw code');
    assert.ok(items.length > 20);
    assert.deepEqual(items.filter(item => item.font !== 'JetBrains Mono').map(item => item.where), []);
  }],
  ['quote credits are small and quiet, like pullquote credits', async frame => {
    const [quote, pullquote] = await read(frame, '.wp-block-quote > cite, .wp-block-quote > [class*="citation"], .wp-block-pullquote cite');
    assert.equal(quote.size, 14);
    assert.equal(quote.size, pullquote.size);
    assert.equal(quote.color, await token(frame, 'tertiary-text'));
  }],
  ['table lines are 1px hairlines, unless the table sets its own border', async frame => {
    const hairline = await token(frame, 'border');
    const lines = await read(frame, '.wp-block-table:not(.is-style-stripes) table:not(.has-border-color) :is(thead, tfoot, th, td)');
    assert.ok(lines.length >= 5);
    lines.forEach(item => {
      assert.equal(item.line, hairline, item.where);
      item.borders.forEach(width => assert.ok(parseFloat(width) <= 1, `${width}: ${item.where}`));
    });
    const [custom] = await read(frame, 'table.has-border-color td');
    assert.equal(custom.line, '176,92,46,255');
  }],
  ['striped tables use the theme\'s surface color', async frame => {
    const [stripe] = await read(frame, '.is-style-stripes tbody tr');
    assert.equal(stripe.fill, await token(frame, 'surface'));
  }],
  ['the calendar uses the theme\'s colors', async frame => {
    await frame.locator('.wp-block-calendar td').first().waitFor({ timeout: 30000 });
    const cells = await read(frame, '.wp-block-calendar :is(caption, th, td)');
    const text = await token(frame, 'secondary-text');
    cells.forEach(item => assert.equal(item.color, text, item.where));
    const [heading] = await read(frame, '.wp-block-calendar th');
    assert.equal(heading.fill, await token(frame, 'surface'));
    const hairline = await token(frame, 'border');
    cells.filter(item => parseFloat(item.borders[1])).forEach(item => assert.equal(item.line, hairline, item.where));
  }],
  ['a custom border does not change the text color', async frame => {
    const color = async selector => { const [item] = await read(frame, selector); assert.ok(item, selector); return item.color; };
    const text = await token(frame, 'secondary-text');
    const foreground = await token(frame, 'foreground');
    assert.equal(await color('.wp-block-group.bordered p'), text, 'group');
    assert.equal(await color('table.has-border-color td'), text, 'table');
    assert.equal(await color('.wp-block-quote.bordered p'), foreground, 'quote');
    assert.equal(await color('.wp-block-button:not(.is-style-outline) .has-border-color'), '21,23,26,255', 'button');
    assert.equal(await color('.is-style-outline .has-border-color'), foreground, 'outline button');
    assert.equal(await color('p.has-border-color.has-text-color'), await token(frame, 'border'), 'text set to the border color');
  }],
];

(async () => {
  let failed = 0;
  const run = async (name, test) => {
    try { await test(); console.log(`PASS ${name}`); } catch (error) { failed++; console.log(`FAIL ${name}\n     ${error.message.slice(0, 900)}`); }
  };
  for (const engine of (process.env.STANZA_TEST_ENGINES || 'chromium').split(',')) {
    const browser = await playwright[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
    for (const colorScheme of ['light', 'dark']) {
      const page = await browser.newPage({ colorScheme });
      await page.goto(new URL(`/?p=${post}`, base).href);
      for (const [name, test] of shared) await run(`${engine} page, ${colorScheme}: ${name}`, () => test(page));
      await run(`${engine} page, ${colorScheme}: code in comments matches code in posts`, async () => {
        const chips = await page.evaluate(() => ['.wp-block-post-content p > code', '.wp-block-comment-content code'].map(s => { const c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.backgroundColor, c.borderLeftWidth, c.borderRadius].join(); }));
        assert.equal(chips[1], chips[0]);
      });
      await page.close();
    }
    const page = await browser.newPage();
    const [user, ...pass] = admin.split(':');
    await page.goto(new URL('/wp-login.php', base).href);
    await page.fill('#user_login', user);
    await page.fill('#user_pass', pass.join(':'));
    await Promise.all([page.waitForURL('**/wp-admin/**'), page.click('#wp-submit')]);
    await page.goto(new URL(`/wp-admin/post.php?post=${post}&action=edit`, base).href);
    const iframe = await page.waitForSelector('iframe[name="editor-canvas"]');
    const canvas = await iframe.contentFrame();
    await canvas.waitForSelector('.wp-block-list-item code', { timeout: 30000 });
    for (const [name, test] of shared) await run(`${engine} editor: ${name}`, () => test(canvas));
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
