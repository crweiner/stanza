/* Reading page and book checks against a disposable local site using Stanza's
   own templates. Creates its own posts, and removes them when it finishes.

   STANZA_TEST_BASE_URL=http://localhost:8896 STANZA_TEST_ADMIN=user:pass node tests/books.cjs

   The site needs pretty permalinks, and a category with the slug `reading` that
   has the subcategories `reading-now`, `up-next` and `finished`. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
const account = process.env.STANZA_TEST_ADMIN;
if (!base || !['localhost', '127.0.0.1'].includes(new URL(base).hostname) || !account) {
  throw new Error('Set STANZA_TEST_BASE_URL to a local site, and STANZA_TEST_ADMIN.');
}
const url = path => new URL(path, base).href;
const section = (page, name) => page.locator('.stanza-book-section', { has: page.getByRole('heading', { level: 2, name, exact: true }) });
const titles = async (page, name) => section(page, name).locator('h3').allInnerTexts();

const checks = [
  ['each book is listed once, under its status', async ({ visitor, archive }) => {
    await visitor.goto(archive);
    assert.deepEqual(await titles(visitor, 'Reading now'), ['Axolotl Almanac']);
    assert.deepEqual(await titles(visitor, 'Finished'), ['Capybara Chronicles']);
    assert.ok((await titles(visitor, 'More from Reading')).includes('An essay on reading'));
    const all = await visitor.locator('.stanza-book-section h3').allInnerTexts();
    assert.equal(new Set(all).size, all.length, all.join());
  }],
  ['a status with no books is left out', async ({ visitor, archive }) => {
    await visitor.goto(archive);
    assert.equal(await visitor.getByRole('heading', { name: 'Up next' }).count(), 0);
  }],
  ['a book shows its author, format and link, and nothing when they are not set', async ({ visitor, posts, archive }) => {
    for (const address of [archive, posts.now.link]) {
      await visitor.goto(address);
      const book = visitor.locator(address === archive ? `.post-${posts.now.id} .stanza-book` : 'main .stanza-book');
      assert.equal(await book.locator('.stanza-book-details').innerText(), 'Audiobook · Find this book');
      assert.equal(await book.getByRole('link', { name: 'Find this book: Axolotl Almanac' }).getAttribute('href'), 'https://example.com/axolotl?a=1&b=2');
      assert.equal(await book.locator('.taxonomy-post_tag').innerText(), 'Ada Writer');
    }
    await visitor.goto(archive);
    assert.equal(await visitor.locator(`.post-${posts.done.id} .stanza-book-details`).isVisible(), false);
  }],
  ['only books get the book layout', async ({ visitor, posts }) => {
    await visitor.goto(posts.now.link);
    assert.equal(await visitor.locator('h1').innerText(), 'Axolotl Almanac');
    await visitor.goto(posts.essay.link);
    assert.equal(await visitor.locator('main .stanza-book').count(), 0);
  }],
  ['the feed for Reading still has every post', async ({ visitor }) => {
    const feed = await (await visitor.request.get(url('/category/reading/feed/'))).text();
    for (const title of ['Axolotl Almanac', 'Capybara Chronicles', 'An essay on reading']) assert.ok(feed.includes(title), title);
  }],
  ['format and link can be set in the editor, for Reading posts only', async ({ admin, visitor, posts }) => {
    const edit = async id => {
      await admin.goto(url(`/wp-admin/post.php?post=${id}&action=edit`));
      await admin.waitForFunction(() => window.wp?.data?.select('core/editor')?.getCurrentPostId());
      await admin.evaluate(() => {
        wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false);
        wp.data.dispatch('core/interface').enableComplementaryArea('core', 'edit-post/document');
      });
      await admin.getByRole('button', { name: 'Move to trash' }).or(admin.getByRole('heading', { name: 'Categories' })).first().waitFor({ timeout: 20000 });
    };
    const panel = admin.getByRole('button', { name: 'Book details' });
    await edit(posts.regular.id);
    await admin.waitForTimeout(500);
    assert.equal(await panel.count(), 0);
    await edit(posts.done.id);
    await panel.waitFor();
    if (await panel.getAttribute('aria-expanded') === 'false') await panel.click();
    await admin.getByLabel('Format').selectOption('ebook');
    await admin.getByLabel('Link', { exact: true }).fill('https://example.com/capybara');
    await admin.evaluate(() => wp.data.dispatch('core/editor').savePost());
    await visitor.goto(posts.done.link);
    assert.equal(await visitor.locator('.stanza-book-details').innerText(), 'Ebook · Find this book');
  }],
  ['an unsafe link is not stored', async ({ api, posts }) => {
    const saved = await api({ path: `/wp/v2/posts/${posts.done.id}`, method: 'POST', data: { meta: { stanza_book_url: 'javascript:alert(1)' } } });
    assert.equal(saved.meta.stanza_book_url, '');
  }],
  ['both layouts fit a phone', async ({ visitor, posts, archive }) => {
    await visitor.setViewportSize({ width: 360, height: 800 });
    for (const address of [archive, posts.now.link]) {
      await visitor.goto(address);
      assert.ok(await visitor.evaluate(() => document.documentElement.scrollWidth) <= 360, address);
    }
  }],
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const admin = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
  const visitor = await (await browser.newContext()).newPage();
  [admin, visitor].forEach(page => page.setDefaultTimeout(8000));
  const [user, ...pass] = account.split(':');
  await admin.goto(url('/wp-login.php'));
  await admin.fill('#user_login', user);
  await admin.fill('#user_pass', pass.join(':'));
  await Promise.all([admin.waitForURL(/wp-admin/), admin.click('#wp-submit')]);
  await admin.goto(url('/wp-admin/post-new.php'));
  const api = options => admin.evaluate(request => wp.apiFetch(request), options);

  const terms = await api({ path: '/wp/v2/categories?slug=reading,reading-now,finished' });
  const term = slug => terms.find(item => item.slug === slug);
  const tag = await api({ path: '/wp/v2/tags', method: 'POST', data: { name: 'Ada Writer' } });
  const create = data => api({ path: '/wp/v2/posts', method: 'POST', data: { status: 'publish', content: '<!-- wp:paragraph --><p>A blurb.</p><!-- /wp:paragraph -->', ...data } });
  const posts = {
    regular: await create({ title: 'Ordinary narwhal' }),
    essay: await create({ title: 'An essay on reading', categories: [term('reading').id] }),
    done: await create({ title: 'Capybara Chronicles', categories: [term('reading').id, term('finished').id] }),
    now: await create({ title: 'Axolotl Almanac', categories: [term('reading-now').id], tags: [tag.id], meta: { stanza_book_format: 'audiobook', stanza_book_url: 'https://example.com/axolotl?a=1&b=2' } }),
  };
  let failed = 0;
  try {
    for (const [name, check] of checks) {
      try {
        await check({ admin, visitor, api, posts, archive: term('reading').link });
        console.log(`PASS ${name}`);
      } catch (error) {
        failed++;
        console.log(`FAIL ${name}\n     ${error.message.replace(/\s+/g, ' ').slice(0, 400)}`);
      }
    }
  } finally {
    await admin.goto(url('/wp-admin/post-new.php'));
    for (const post of Object.values(posts)) await api({ path: `/wp/v2/posts/${post.id}?force=true`, method: 'DELETE' });
    await api({ path: `/wp/v2/tags/${tag.id}?force=true`, method: 'DELETE' });
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error(error); process.exit(1); });
