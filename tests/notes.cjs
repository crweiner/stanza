/* Notes checks against a disposable local site using Stanza's own templates.
   Creates its own posts, and removes them when it finishes.

   STANZA_TEST_BASE_URL=http://localhost:8896 STANZA_TEST_ADMIN=user:pass node tests/notes.cjs

   The site needs pretty permalinks and a category with the slug `notes`. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
const account = process.env.STANZA_TEST_ADMIN;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname) || !account) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site, and STANZA_TEST_ADMIN.');
}
const url = path => new URL(path, base).href;
const words = 'Zebra crossings look better in the rain than anyone admits, at least to me.';
const paragraph = text => `<!-- wp:paragraph --><p>${text}</p><!-- /wp:paragraph -->`;
const hide = 'Keep notes off the homepage and out of the main feed';

const checks = [
  ['the Notes page is a stream of whole notes, with titles only where there are some', async ({ visitor, posts, archive }) => {
    await visitor.goto(archive);
    const note = visitor.locator(`.post-${posts.untitled.id} .stanza-note`);
    assert.match(await note.innerText(), /at least to me\./);
    assert.equal(await note.locator('h1, h2, h3').count(), 0);
    assert.equal(await note.locator('.wp-block-post-date a').getAttribute('href'), posts.untitled.link);
    assert.equal(await visitor.locator(`.post-${posts.titled.id} h2`).innerText(), 'Quokka sighting');
    assert.equal(await visitor.locator('h1').innerText(), 'Notes');
  }],
  ['notes from one day share a date, and each keeps a link', async ({ visitor, posts, archive }) => {
    await visitor.goto(archive);
    const date = post => visitor.locator(`.post-${post.id} .wp-block-post-date a`);
    const border = post => visitor.locator(`.post-${post.id} .stanza-note`).evaluate(el => getComputedStyle(el).borderTopWidth);
    assert.match(await date(posts.untitled).innerText(), /\d{4}/);
    assert.equal(await border(posts.untitled), '1px');
    assert.equal(await date(posts.titled).locator('[aria-hidden]').innerText(), '#');
    assert.match(await date(posts.titled).locator('.screen-reader-text').textContent(), /\d{4}/);
    assert.ok((await date(posts.titled).locator('.screen-reader-text').boundingBox()).width <= 1);
    assert.equal(await date(posts.titled).getAttribute('href'), posts.titled.link);
    assert.equal(await border(posts.titled), '0px');
    assert.equal(await date(posts.older).innerText(), 'March 4, 2020', 'The next day has its date');
    assert.equal(await border(posts.older), '1px');
  }],
  ['a note gets the note layout, and other posts do not', async ({ visitor, posts }) => {
    assert.equal((await visitor.goto(posts.untitled.link)).status(), 200);
    assert.equal(await visitor.locator('main .stanza-note').count(), 1);
    assert.equal(await visitor.locator('main .wp-block-avatar').count(), 0);
    await visitor.goto(posts.titled.link);
    assert.equal(await visitor.locator('h1').innerText(), 'Quokka sighting');
    await visitor.goto(posts.regular.link);
    assert.equal(await visitor.locator('main .stanza-note').count(), 0);
  }],
  ['an untitled note is named by its first words, but not in the feed', async ({ visitor, admin, posts }) => {
    await visitor.goto(posts.untitled.link);
    assert.match(await visitor.title(), /^Zebra crossings look better/);
    assert.match(await visitor.locator('h1').textContent(), /^Zebra crossings look better/);
    assert.ok((await visitor.locator('h1').boundingBox()).width <= 1, 'The stand-in title is for screen readers only');
    await admin.goto(url('/wp-admin/edit.php'));
    assert.match(await admin.locator(`#post-${posts.untitled.id} .row-title`).innerText(), /^Zebra crossings look better/);
    const feed = await (await visitor.request.get(url('/category/notes/feed/'))).text();
    const item = feed.split('<item>').find(part => part.includes('Zebra'));
    assert.match(item, /<title><\/title>/);
  }],
  ['a protected untitled note does not reveal its words', async ({ visitor, posts, archive }) => {
    await visitor.goto(posts.secret.link);
    assert.doesNotMatch(await visitor.content(), /Xylophone/);
    await visitor.goto(archive);
    assert.doesNotMatch(await visitor.content(), /Xylophone/);
  }],
  ['the setting hides notes from the homepage and main feed only', async ({ visitor, admin, archive }) => {
    const shown = async path => (await (await visitor.request.get(url(path))).text()).includes(path.includes('feed') ? 'Zebra' : 'Quokka');
    const set = async value => {
      await admin.goto(url('/wp-admin/themes.php?page=stanza'));
      const toggle = admin.getByRole('checkbox', { name: hide });
      await toggle.waitFor();
      assert.equal(await toggle.isChecked(), !value, 'The saved setting is shown');
      await toggle.click();
      await admin.getByRole('button', { name: 'Save changes' }).click();
      await admin.locator('.components-notice.is-success').waitFor();
    };
    assert.deepEqual([await shown('/'), await shown('/feed/')], [true, true], 'Shown by default');
    await set(true);
    try {
      assert.deepEqual([await shown('/'), await shown('/feed/')], [false, false]);
      assert.deepEqual([await shown(archive), await shown('/category/notes/feed/')], [true, true]);
      assert.equal(await (await visitor.request.get(url('/'))).text().then(t => t.includes('Ordinary narwhal')), true);
    } finally { await set(false); }
    assert.equal(await shown('/'), true);
  }],
  ['the email setting is saved', async ({ admin }) => {
    const toggle = admin.getByRole('checkbox', { name: 'Don’t email notes to subscribers' });
    for (const before of [false, true]) {
      await admin.goto(url('/wp-admin/themes.php?page=stanza'));
      await toggle.waitFor();
      assert.equal(await toggle.isChecked(), before);
      await toggle.click();
      await admin.getByRole('button', { name: 'Save changes' }).click();
      await admin.locator('.components-notice.is-success').waitFor();
    }
  }],
  ['both layouts fit a phone', async ({ visitor, posts, archive }) => {
    await visitor.setViewportSize({ width: 360, height: 800 });
    for (const address of [archive, posts.untitled.link]) {
      await visitor.goto(address);
      assert.ok(await visitor.evaluate(() => document.documentElement.scrollWidth) <= 360, address);
    }
  }],
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const admin = await (await browser.newContext()).newPage();
  const visitor = await (await browser.newContext()).newPage();
  [admin, visitor].forEach(page => page.setDefaultTimeout(8000));
  const [user, ...pass] = account.split(':');
  await admin.goto(url('/wp-login.php'));
  await admin.fill('#user_login', user);
  await admin.fill('#user_pass', pass.join(':'));
  await Promise.all([admin.waitForURL(/wp-admin/), admin.click('#wp-submit')]);
  await admin.goto(url('/wp-admin/post-new.php'));
  const api = options => admin.evaluate(request => wp.apiFetch(request), options);

  const [category] = await api({ path: '/wp/v2/categories?slug=notes' });
  assert.ok(category, 'The site has a Notes category');
  const create = data => api({ path: '/wp/v2/posts', method: 'POST', data: { status: 'publish', ...data } });
  const posts = {
    older: await create({ title: 'Older okapi', content: paragraph('Long ago.'), categories: [category.id], date: '2020-03-04T12:00:00' }),
    regular: await create({ title: 'Ordinary narwhal', content: paragraph('A regular post.') }),
    titled: await create({ title: 'Quokka sighting', content: paragraph('It smiled.'), categories: [category.id] }),
    secret: await create({ title: '', content: paragraph('Xylophone plans.'), categories: [category.id], password: 'x' }),
    untitled: await create({ title: '', content: paragraph(words), categories: [category.id] }),
  };
  let failed = 0;
  try {
    for (const [name, check] of checks) {
      try {
        await check({ admin, visitor, posts, archive: category.link });
        console.log(`PASS ${name}`);
      } catch (error) {
        failed++;
        console.log(`FAIL ${name}\n     ${error.message.replace(/\s+/g, ' ').slice(0, 400)}`);
      }
    }
  } finally {
    await admin.goto(url('/wp-admin/post-new.php'));
    for (const post of Object.values(posts)) await api({ path: `/wp/v2/posts/${post.id}?force=true`, method: 'DELETE' });
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
