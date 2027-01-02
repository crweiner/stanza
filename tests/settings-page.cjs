/* Appearance > Stanza checks against a disposable local site.
   Saves and then clears colors on the categories it uses.

   STANZA_TEST_BASE_URL=http://localhost:8896 STANZA_TEST_ADMIN=user:pass \
   STANZA_TEST_EDITOR=user:pass STANZA_TEST_LABEL_POST=8 node tests/settings-page.cjs

   STANZA_TEST_LABEL_POST is a post in Reading whose content has a Post Terms
   block, for checking the block editor. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site.');
}
const labelPost = process.env.STANZA_TEST_LABEL_POST;
if (!labelPost) {
  throw new Error('Set STANZA_TEST_LABEL_POST to a post whose content shows its categories.');
}
const url = path => new URL(path, base).href;
const settings = url('/wp-admin/themes.php?page=stanza');

async function logIn(browser, account, options) {
  const [user, ...pass] = process.env[account].split(':');
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(url('/wp-login.php'));
  await page.fill('#user_login', user);
  await page.fill('#user_pass', pass.join(':'));
  await Promise.all([page.waitForURL(/wp-admin/), page.click('#wp-submit')]);
  return page;
}
const row = (page, name) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
const choice = (page, name) => page.getByLabel(`Color for ${name}`, { exact: true });
const assertFill = async (page, name, color, message) => {
  const label = row(page, name).locator('.taxonomy-category a').first();
  const read = () => label.evaluate(el => getComputedStyle(el).backgroundColor);
  // The preview redraws just after the change event.
  for (let i = 0; i < 20 && await read() !== color; i++) await page.waitForTimeout(50);
  assert.equal(await read(), color, message);
};
const open = async page => { await page.goto(settings); await choice(page, 'Reading').waitFor(); };
const save = async page => {
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.locator('.components-notice__content', { hasText: 'Changes saved' }).waitFor();
};

const checks = [
  ['a palette color can be picked, saved and reset', async ({ admin }) => {
    await open(admin);
    await assertFill(admin, 'Reading', 'rgb(176, 135, 31)');
    await choice(admin, 'Reading').selectOption('tag-sage');
    await assertFill(admin, 'Reading', 'rgb(110, 122, 74)', 'The preview updates before saving');
    await save(admin);
    await open(admin);
    assert.equal(await choice(admin, 'Reading').inputValue(), 'tag-sage');
    await row(admin, 'Reading').getByRole('button', { name: 'Reset Reading', exact: true }).click();
    await assertFill(admin, 'Reading', 'rgb(176, 135, 31)');
    await save(admin);
    await open(admin);
    assert.equal(await choice(admin, 'Reading').inputValue(), '');
  }],
  ['a custom color reaches the site and the editor, and its text stays readable', async ({ admin }) => {
    await open(admin);
    await choice(admin, 'Reading').selectOption('custom');
    await row(admin, 'Reading').getByRole('button', { name: 'Pick a custom color for Reading' }).click();
    const text = () => row(admin, 'Reading').locator('.taxonomy-category a').first().evaluate(el => getComputedStyle(el).color);
    await admin.getByRole('textbox', { name: 'Hex color' }).fill('123456');
    await admin.waitForFunction(() => [...document.querySelectorAll('.taxonomy-category a')].some(el => getComputedStyle(el).backgroundColor === 'rgb(18, 52, 86)'));
    const onDark = await text();
    await admin.getByRole('textbox', { name: 'Hex color' }).fill('ffee88');
    await admin.waitForFunction(() => [...document.querySelectorAll('.taxonomy-category a')].some(el => getComputedStyle(el).backgroundColor === 'rgb(255, 238, 136)'));
    assert.notEqual(await text(), onDark, 'Text switches from light to dark');
    await admin.keyboard.press('Escape');
    await save(admin);
    await admin.goto(base);
    const label = admin.locator('.stanza-category-reading').first();
    assert.equal(await label.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 238, 136)');
    await admin.goto(url(`/wp-admin/post.php?post=${labelPost}&action=edit`));
    const inEditor = admin.frameLocator('iframe[name="editor-canvas"]').locator('.taxonomy-category a', { hasText: 'Reading' }).first();
    await inEditor.waitFor({ timeout: 30000 });
    assert.equal(await inEditor.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 238, 136)', 'The editor matches the site');
  }],
  ['Reset all clears every saved color', async ({ admin }) => {
    await open(admin);
    await choice(admin, 'Notes').selectOption('tag-clay');
    await save(admin);
    await admin.getByRole('button', { name: 'Reset all to starter colors' }).click();
    await save(admin);
    await open(admin);
    assert.deepEqual(await admin.locator('.stanza-settings select').evaluateAll(all => all.filter(s => s.value).length), 0);
  }],
  ['a failed save keeps the choice and says so', async ({ admin }) => {
    await open(admin);
    await choice(admin, 'Reading').selectOption('tag-plum');
    await admin.route(/categories/, route => (route.request().method() === 'POST' ? route.abort() : route.continue()));
    await admin.getByRole('button', { name: 'Save changes' }).click();
    const notice = admin.locator('.components-notice.is-error');
    await notice.waitFor();
    assert.match(await notice.textContent(), /Reading/);
    assert.equal(await choice(admin, 'Reading').inputValue(), 'tag-plum');
    await admin.unroute(/categories/);
    await admin.getByRole('button', { name: 'Reset Reading', exact: true }).click();
  }],
  ['a color changed during a save is kept', async ({ admin }) => {
    await open(admin);
    await choice(admin, 'Reading').selectOption('tag-plum');
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await admin.route(/categories/, async route => { if (route.request().method() === 'POST') await held; await route.continue(); });
    await admin.getByRole('button', { name: 'Save changes' }).click();
    await choice(admin, 'Notes').selectOption('tag-clay');
    await choice(admin, 'Reading').selectOption('tag-sage');
    release();
    await admin.locator('.components-notice__content', { hasText: 'Changes saved' }).waitFor();
    assert.equal(await choice(admin, 'Notes').inputValue(), 'tag-clay');
    assert.equal(await choice(admin, 'Reading').inputValue(), 'tag-sage', 'A newer choice for the saved category');
    await admin.unroute(/categories/);
    await admin.getByRole('button', { name: 'Reset all to starter colors' }).click();
    await save(admin);
  }],
  ['the page explains how to add a named color, and links there', async ({ admin }) => {
    await open(admin);
    await admin.getByRole('link', { name: 'Manage categories' }).waitFor();
    assert.match(await admin.locator('.stanza-settings__help').textContent(), /opaque/);
    await admin.getByRole('link', { name: 'Edit the palette' }).click();
    await admin.getByRole('button', { name: 'Add color' }).last().waitFor({ timeout: 30000 });
  }],
  ['saving one category leaves another\'s unlisted color alone, and Reset clears it', async ({ admin }) => {
    const stored = value => admin.evaluate(async accent => {
      const [term] = await wp.apiFetch({ path: '/wp/v2/categories?slug=reading' });
      const data = accent && { meta: { stanza_accent: accent } };
      return (data ? await wp.apiFetch({ path: `/wp/v2/categories/${term.id}`, method: 'POST', data }) : term).meta.stanza_accent;
    }, value);
    await open(admin);
    // The palette can lose a color for a while: deleted, or made semi-transparent.
    await stored('unlisted-color');
    await open(admin);
    assert.equal(await choice(admin, 'Reading').inputValue(), '', 'The starter color is shown');
    await choice(admin, 'Notes').selectOption('tag-clay');
    await save(admin);
    assert.equal(await stored(), 'unlisted-color');
    await admin.getByRole('button', { name: 'Reset Reading', exact: true }).click();
    await save(admin);
    assert.equal(await stored(), '');
    await stored('unlisted-color');
    await open(admin);
    await admin.getByRole('button', { name: 'Reset all to starter colors' }).click();
    await save(admin);
    assert.equal(await stored(), '');
  }],
  ['the list can be searched', async ({ admin }) => {
    await open(admin);
    await admin.getByRole('searchbox', { name: 'Search categories' }).fill('photog');
    assert.equal(await admin.locator('.stanza-settings tbody tr').count(), 1);
    await admin.getByRole('searchbox', { name: 'Search categories' }).fill('no such category');
    await admin.getByText('No categories found.').waitFor();
  }],
  ['the whole flow works from the keyboard', async ({ admin }) => {
    await open(admin);
    const press = async (key, times = 1) => { for (let i = 0; i < times; i++) await admin.keyboard.press(key); };
    const reach = async locator => {
      for (let i = 0; i < 60; i++) {
        if (await locator.evaluate(el => el === document.activeElement)) return;
        await press('Tab');
      }
      assert.fail('Tab reaches the control');
    };
    await admin.getByRole('searchbox', { name: 'Search categories' }).focus();
    await admin.keyboard.type('reading');
    await reach(choice(admin, 'Reading'));
    await admin.keyboard.type('Petrol');
    assert.equal(await choice(admin, 'Reading').inputValue(), 'tag-petrol');
    await reach(admin.getByRole('button', { name: 'Reset Reading', exact: true }));
    await press('Enter');
    assert.equal(await choice(admin, 'Reading').inputValue(), '');
    assert.equal(await admin.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Reset Reading', 'Focus stays put after a reset');
    await choice(admin, 'Reading').selectOption('tag-petrol');
    await reach(admin.getByRole('button', { name: 'Save changes' }));
    await press('Enter');
    await admin.locator('.components-notice__content', { hasText: 'Changes saved' }).waitFor();
    await admin.getByRole('button', { name: 'Reset Reading', exact: true }).click();
    await save(admin);
  }],
  ['the page fits a phone', async ({ admin }) => {
    await admin.setViewportSize({ width: 375, height: 800 });
    await open(admin);
    assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth) <= 375, 'No sideways scrolling');
    await admin.setViewportSize({ width: 1280, height: 900 });
  }],
  ['an editor cannot open the page', async ({ editor }) => {
    const response = await editor.goto(settings);
    assert.equal(response.status(), 403);
  }],
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  let failures = 0;
  const pages = { admin: await logIn(browser, 'STANZA_TEST_ADMIN'), editor: await logIn(browser, 'STANZA_TEST_EDITOR') };
  Object.values(pages).forEach(page => page.setDefaultTimeout(8000));
  for (const [name, check] of checks) {
    try {
      await check(pages);
      console.log(`PASS ${name}`);
    } catch (error) {
      failures++;
      console.error(`FAIL ${name}\n     ${error.message.split('\n').slice(0, 4).join(' ')}`);
    }
  }
  await browser.close();
  process.exit(failures ? 1 : 0);
})();
