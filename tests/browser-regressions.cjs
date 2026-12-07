/* Public staging only. Never submits forms or changes the WordPress installation. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !new URL(base).hostname.endsWith('.mystagingwebsite.com')) {
  throw new Error('Set STANZA_TEST_BASE_URL to the staging .mystagingwebsite.com origin.');
}
const local = process.env.STANZA_TEST_LOCAL === '1';
const root = path.resolve(__dirname, '..');
const drawer = '.stanza-nav-drawer';
const overlay = '.stanza-nav-drawer__overlay';
const toggle = '.stanza-nav-drawer__toggle';
const close = '.stanza-nav-drawer__close';

function replaceDrawer(html) {
  const start = html.search(/<div\b[^>]*class="[^"]*stanza-nav-drawer\b/);
  assert.notEqual(start, -1, 'The staging page contains the Stanza drawer');
  const tags = /<\/?div\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 0;
  let end;
  for (let match; (match = tags.exec(html));) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) { end = tags.lastIndex; break; }
  }
  assert.ok(end, 'The drawer has a closing wrapper');
  const markup = html.slice(start, end);
  // The drawer wraps its menu in <nav> up to 2.0.5 and in <div> from 2.0.6 (the inner core Navigation is the landmark).
  const content = markup.match(/<(nav|div)\b[^>]*class="stanza-nav-drawer__nav"[^>]*>([\s\S]*)<\/\1>\s*<\/div>\s*<\/div>\s*$/);
  assert.ok(content, 'The drawer preserves the public core Navigation markup');
  const rendered = execFileSync('php', [path.join(__dirname, 'render-drawer.php'), path.join(root, 'blocks/nav-drawer/render.php')], { input: content[2], encoding: 'utf8' });
  return html.slice(0, start) + rendered + html.slice(end);
}

async function settle(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function active(page) {
  return page.evaluate(() => ({ className: document.activeElement.className, label: document.activeElement.getAttribute('aria-label'), text: document.activeElement.textContent.trim() }));
}
async function open(page) {
  await page.locator(toggle).focus();
  await page.keyboard.press('Enter');
  await page.locator(overlay).waitFor({state:'visible'});
  await page.waitForFunction(selector => {
    const el = document.querySelector(selector);
    return !el.inert && getComputedStyle(el).opacity === '1';
  }, overlay);
  await settle(page);
}
async function isClosed(page) {
  await page.waitForFunction(selector => !document.querySelector(selector).classList.contains('is-open'), overlay);
  await settle(page);
  assert.equal(await page.locator(toggle).getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator(overlay).getAttribute('inert') !== null, true);
}

(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.STANZA_TEST_BROWSER || 'chrome' });
  let failures = 0;
  const checks = [
    ['keyboard open moves focus to Close', async page => {
      await open(page);
      assert.equal((await active(page)).label, 'Close menu');
      assert.equal(await page.locator(overlay).getAttribute('inert'), null);
    }],
    ['collapsed Projects traps forward and backward focus', async page => {
      await open(page);
      await page.locator(close).focus();
      await page.keyboard.press('Shift+Tab');
      assert.equal((await active(page)).label, 'Projects submenu');
      await page.keyboard.press('Tab');
      assert.equal((await active(page)).label, 'Close menu');
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(selector => document.querySelector(selector).contains(document.activeElement), overlay), true, 'Tab stays inside the visible dialog');
        assert.equal(await page.evaluate(() => document.activeElement.checkVisibility()), true, 'Hidden links never receive focus');
      }
    }],
    ['expanded Projects traps focus around visible project links', async page => {
      await open(page);
      await page.locator(overlay).getByRole('button', {name:'Projects submenu'}).click();
      await page.locator(`${overlay} a[href="https://github.com/crweiner/"]`).waitFor({state:'visible'});
      await page.locator(close).focus();
      await page.keyboard.press('Shift+Tab');
      assert.equal((await active(page)).text, 'GitHub');
      await page.keyboard.press('Tab');
      assert.equal((await active(page)).label, 'Close menu');
    }],
    ['Escape closes and returns focus to the toggle', async page => {
      await open(page);
      await page.keyboard.press('Escape');
      await isClosed(page);
      assert.equal((await active(page)).label, 'Open menu');
      assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
    }],
    ['desktop transition releases modal state and scrolling', async page => {
      await open(page);
      await page.setViewportSize({width:767,height:900});
      assert.equal(await page.locator(toggle).getAttribute('aria-expanded'), 'true');
      await page.setViewportSize({width:768,height:900});
      await isClosed(page);
      assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
      assert.notEqual(await page.locator(overlay).getAttribute('aria-modal'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.checkVisibility()), true);
      assert.equal(await page.evaluate(() => document.activeElement.matches('a[href],button,input,select,textarea,[tabindex]')), true, 'Focus moves to a visible desktop control');
      await page.setViewportSize({width:1920,height:1080});
      await page.mouse.wheel(0, 500);
      await page.waitForFunction(() => window.scrollY > 0);
      await page.setViewportSize({width:375,height:900});
      await isClosed(page);
    }],
    ['repeated opening preserves existing overflow and inert attributes', async page => {
      await page.evaluate(() => {
        document.body.style.setProperty('overflow','auto','important');
        const main = document.querySelector('main');
        main.setAttribute('inert','already-inert');
      });
      for (let i = 0; i < 3; i++) {
        await open(page);
        assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
        await page.keyboard.press('Escape');
        await isClosed(page);
        assert.equal(await page.evaluate(() => document.body.style.overflow), 'auto');
        assert.equal(await page.evaluate(() => document.body.style.getPropertyPriority('overflow')), 'important');
        assert.equal(await page.locator('main').getAttribute('inert'), 'already-inert');
        assert.equal(await page.locator('footer.wp-block-template-part').getAttribute('inert'), null);
      }
    }],
    ['background cannot receive focus while the drawer is open', async page => {
      await open(page);
      await page.locator('main a').first().evaluate(el => el.focus());
      assert.equal(await page.evaluate(selector => document.querySelector(selector).contains(document.activeElement), overlay), true);
      await page.keyboard.press('Escape');
      await isClosed(page);
      await page.locator('main a').first().focus();
      assert.equal(await page.locator('main a').first().evaluate(el => document.activeElement === el), true);
    }],
    ['About navigation leaves no locked document state', async page => {
      await open(page);
      await page.locator(`${overlay} a[href="/about/"]`).click();
      await page.waitForURL(new URL('/about/',base).href);
      await page.waitForLoadState('domcontentloaded');
      assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
      assert.equal(await page.locator('main').getAttribute('inert'), null);
    }],
    ['same-page navigation releases the modal state', async page => {
      await open(page);
      await page.locator(`${overlay} a[href="#"]`).click();
      await isClosed(page);
      assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
      assert.equal(await page.locator('main').getAttribute('inert'), null);
    }],
  ];
  const selected = process.argv[2] ? checks.filter(([name]) => name.includes(process.argv[2])) : checks;
  assert.ok(selected.length, 'The check-name filter matches at least one check');
  try {
    for (const [name, check] of selected) {
      const context = await browser.newContext({viewport:{width:375,height:900},reducedMotion:'no-preference'});
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.stack || error.message));
      if (local) {
        await page.route('**/wp-content/themes/stanza/blocks/nav-drawer/view.js*', route => route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'blocks/nav-drawer/view.js'),'utf8')}));
        await page.route('**/wp-content/themes/stanza/blocks/nav-drawer/style.css*', route => route.fulfill({contentType:'text/css',body:fs.readFileSync(path.join(root,'blocks/nav-drawer/style.css'),'utf8')}));
        await page.route(url => url.origin === new URL(base).origin && !path.extname(url.pathname), async route => {
          if (route.request().resourceType() !== 'document') return route.continue();
          const response = await route.fetch();
          await route.fulfill({response,body:replaceDrawer(await response.text())});
        });
      }
      try {
        await page.goto(base,{waitUntil:'load'});
        await page.waitForFunction(() => !document.querySelector('.stanza-nav-drawer__overlay').classList.contains('is-open'));
        await settle(page);
        await check(page);
        assert.equal(pageErrors.filter(message => /navDrawer|nav-drawer|stanza\/nav/i.test(message)).length, 0, 'No drawer JavaScript errors');
        console.log('PASS',name);
      } catch (error) {
        failures++;
        console.error('FAIL',name,'\n ',error.message);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`${selected.length - failures}/${selected.length} drawer checks passed (${local ? 'local theme over real staging runtime' : 'deployed staging theme'}).`);
  process.exitCode = failures ? 1 : 0;
})().catch(error => {console.error(error);process.exitCode=1;});
