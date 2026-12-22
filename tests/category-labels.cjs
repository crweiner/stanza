/* Category label checks against a local site. Read-only.
   STANZA_TEST_BASE_URL=http://localhost:8896 node tests/category-labels.cjs */
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site.');
}
const label = '.taxonomy-category a';

/* Paint each color on a canvas, so any CSS color format reads back as sRGB. */
const read = (page, selector = label) => page.locator(selector).evaluateAll(links => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = color => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
  return links.map(link => { const s = getComputedStyle(link); return { name: link.textContent, fill: rgb(s.backgroundColor), text: rgb(s.color) }; });
});
const luminance = ([r, g, b]) => [r, g, b].map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const assertReadable = item => {
  assert.equal(item.fill[3], 255, `${item.name} has a solid fill`);
  assert.ok(contrast(item.fill, item.text) >= 4.5, `${item.name}: ${contrast(item.fill, item.text).toFixed(2)}:1`);
};
const starters = { Featured: [244, 146, 0], Essays: [244, 146, 0], Members: [176, 92, 46], Reading: [176, 135, 31], Projects: [110, 122, 74], Photography: [47, 90, 111], Notes: [110, 75, 107] };

const checks = [
  ['every label is a readable filled pill, identical in both modes', async page => {
    await page.emulateMedia({ colorScheme: 'light' });
    const light = await read(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    const dark = await read(page);
    assert.ok(light.length > 0, 'The page shows category labels');
    light.forEach(assertReadable);
    assert.deepEqual(dark, light);
  }],
  ['starter categories use their starter color', async page => {
    const found = (await read(page)).filter(item => starters[item.name]);
    assert.ok(found.length > 0, 'The page shows starter categories');
    found.forEach(item => assert.deepEqual(item.fill.slice(0, 3), starters[item.name], item.name));
  }],
  ['any color gets readable text', async page => {
    for (const color of ['#000000', '#ffffff', '#767676', '#777777', '#7a7a7a', '#808080', '#ff0000', '#0000ff', '#00ff00', '#ffff00', '#b05c2e']) {
      await page.locator(label).first().evaluate((el, c) => el.style.setProperty('--stanza-category-accent', c), color);
      const [item] = await read(page);
      assertReadable({ ...item, name: color });
    }
  }],
  ['custom CSS written for earlier versions still sets the color', async page => {
    const target = await page.locator(label).first().evaluate(el => el.className.match(/stanza-category-\S+/)[0]);
    // First in the document, so it can only win on specificity.
    await page.evaluate(name => document.head.insertAdjacentHTML('afterbegin', `<style>.taxonomy-category .${name}{--stanza-category-accent:var(--wp--preset--color--tag-petrol)}</style>`), target);
    const [item] = await read(page);
    assert.deepEqual(item.fill.slice(0, 3), starters.Photography);
    assertReadable(item);
  }],
  ['a default color in custom CSS leaves categories with their own color alone', async page => {
    await page.evaluate(() => document.head.insertAdjacentHTML('beforeend', '<style>.taxonomy-category a{--stanza-category-accent:#ff00ff}</style>'));
    const items = await read(page);
    const own = items.filter(item => ['Members', 'Reading', 'Projects', 'Photography', 'Notes'].includes(item.name));
    assert.ok(own.length > 0, 'The page shows categories with their own color');
    own.forEach(item => assert.deepEqual(item.fill.slice(0, 3), starters[item.name], item.name));
    const rest = items.filter(item => ['Featured', 'Essays'].includes(item.name));
    assert.ok(rest.length > 0, 'The page shows categories without their own color');
    rest.forEach(item => assert.deepEqual(item.fill.slice(0, 3), [255, 0, 255], item.name));
  }],
  ['hover and keyboard focus are visible', async page => {
    const link = page.locator(label).first();
    const style = () => link.evaluate(el => { const s = getComputedStyle(el); return { line: s.textDecorationLine, outline: s.outlineStyle, width: s.outlineWidth }; });
    assert.equal((await style()).line, 'none');
    await link.hover();
    assert.equal((await style()).line, 'underline');
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    await link.focus();
    assert.deepEqual(await style(), { line: 'underline', outline: 'solid', width: '2px' });
  }],
  ['pages without labels print no label CSS', async page => {
    await page.goto(new URL(process.env.STANZA_TEST_NO_LABELS_PATH || '/style-guide/', base).href);
    assert.equal(await page.locator(label).count(), 0);
    assert.equal((await page.content()).includes('stanza-term-'), false);
  }],
];

(async () => {
  let failures = 0;
  for (const engine of (process.env.STANZA_TEST_ENGINES || 'chromium').split(',')) {
    const browser = await playwright[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
    for (const [name, check] of checks) {
      const page = await browser.newPage();
      try {
        await page.goto(base);
        await check(page);
        console.log(`PASS ${engine}: ${name}`);
      } catch (error) {
        failures++;
        console.error(`FAIL ${engine}: ${name}\n     ${error.message.split('\n').slice(0, 3).join(' ')}`);
      }
      await page.close();
    }
    await browser.close();
  }
  process.exit(failures ? 1 : 0);
})();
