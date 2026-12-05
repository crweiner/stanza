const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const base = process.env.STANZA_TEST_BASE_URL;
if (!base || !new URL(base).hostname.endsWith('.mystagingwebsite.com')) {
  throw new Error('Set STANZA_TEST_BASE_URL to the staging .mystagingwebsite.com origin.');
}
const local = process.env.STANZA_TEST_LOCAL === '1';
const root = path.resolve(__dirname, '..');
const routes = ['/', '/about/', '/?p=29', '/category/wordpress/', '/?s=wordpress', '/?s=stanza-no-results-qa', '/stanza-missing-page-qa/'];

(async () => {
  const browser = await chromium.launch({headless:true});
  let failures = 0;
  const check = async (name, run) => {
    try { await run(); console.log('PASS', name); }
    catch (error) { failures++; console.error('FAIL', name, error.message); }
  };
  try {
    for (const route of routes) {
      await check(`Subscribe reaches the homepage form from ${route}`, async () => {
        const context = await browser.newContext({viewport:{width:1920,height:1080}});
        const page = await context.newPage();
        page.setDefaultTimeout(7000);
        if (local) {
          const href = fs.readFileSync(path.join(root,'parts/header.html'),'utf8').match(/href="([^"]+)"\s*>Subscribe/)[1];
          await page.route(url => url.origin === new URL(base).origin && !path.extname(url.pathname), async request => {
            if (request.request().resourceType() !== 'document') return request.continue();
            const response = await request.fetch();
            await request.fulfill({response,body:(await response.text()).replaceAll('href="#subscribe"', `href="${href}"`)});
          });
        }
        try {
          await page.goto(new URL(route,base).href,{waitUntil:'load'});
          await page.locator('header a').getByText('Subscribe',{exact:true}).click();
          await page.waitForURL(new URL('/#subscribe',base).href,{timeout:5000});
          await page.locator('#subscribe .mailpoet_text[type=email]').waitFor({state:'visible'});
        } finally { await context.close(); }
      });
    }
    for (const width of [375,1920]) for (const mode of ['light','dark']) {
      await check(`Email label, keyboard focus and validation at ${width}px ${mode}`, async () => {
        const context = await browser.newContext({viewport:{width,height:1080},colorScheme:mode});
        const page = await context.newPage();
        let posts = 0;
        await page.route('**/*', route => {
          if (route.request().method() === 'POST') { posts++; return route.abort(); }
          return route.continue();
        });
        if (local) {
          const css = fs.readFileSync(path.join(root,'blocks/subscribe-form/style.css'),'utf8');
          await page.route('**/wp-content/themes/stanza/blocks/subscribe-form/style.css*', route => route.fulfill({contentType:'text/css',body:css}));
          await page.route(url => url.origin === new URL(base).origin && !path.extname(url.pathname), async route => {
            if (route.request().resourceType() !== 'document') return route.continue();
            const response = await route.fetch();
            const body = (await response.text()).replace(/(<style\b[^>]*id=["']stanza-subscribe-form-style-inline-css["'][^>]*>)[\s\S]*?(<\/style>)/, (_,start,end) => start + css + end);
            await route.fulfill({response,body});
          });
        }
        try {
          await page.goto(base,{waitUntil:'load'});
          const form = page.locator('#subscribe form');
          const input = form.locator('.mailpoet_text[type=email]');
          const label = form.locator('.mailpoet_text_label');
          assert.equal(await label.isVisible(),true,'A persistent label is visible');
          const box = await input.boundingBox();
          const labelBox = await label.boundingBox();
          assert.ok(labelBox.y + labelBox.height <= box.y + 1,'Label sits above the email field');
          await input.focus();
          await page.keyboard.press('Tab');
          await page.keyboard.press('Shift+Tab');
          const focus = await input.evaluate(el => {
            const form = el.closest('form');
            const field = getComputedStyle(el);
            const surface = getComputedStyle(form,'::before');
            return {visible:el.matches(':focus-visible'),width:parseFloat(field.outlineWidth),surfaceWidth:parseFloat(surface.outlineWidth),surfaceStyle:surface.outlineStyle};
          });
          assert.equal(focus.visible,true);
          assert.ok(focus.width >= 2 || (focus.surfaceWidth >= 2 && focus.surfaceStyle !== 'none'),'Keyboard focus has a visible outline');
          await input.fill('not-an-email');
          assert.equal(await label.isVisible(),true,'Label remains after typing');
          await form.locator('[type=submit]').click();
          await page.waitForFunction(() => document.querySelector('#subscribe .mailpoet_text[type=email]').matches(':invalid') || !!document.querySelector('#subscribe .parsley-errors-list.filled'));
          assert.equal(posts,0,'Invalid email never submits data');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,'No horizontal overflow');
        } finally { await context.close(); }
      });
    }
  } finally { await browser.close(); }
  console.log(`${11-failures}/11 newsletter checks passed (${local?'local theme assets':'deployed staging'}). No valid signup submitted.`);
  process.exitCode = failures ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode=1; });
