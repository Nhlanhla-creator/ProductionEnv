import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { logoPath, organization, publicRoutes, siteUrl, socialImagePath } from './public-routes.mjs';

const origin = new URL(process.argv[2] || siteUrl).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
const normalize = text => text.replace(/\s+/g, ' ').trim().toLowerCase();
const failures = [];

try {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  // Validate asset responses separately. Skip images, fonts and third-party embeds when checking the HTML.
  await page.route('**/*', async route => {
    if (new URL(route.request().url()).origin !== origin ||
        ['image', 'font'].includes(route.request().resourceType())) {
      await route.abort();
    } else {
      await route.continue();
    }
  });

  for (const route of publicRoutes) {
    try {
      const url = origin + route.path;
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      assert.equal(response.status(), 200);
      assert.equal(page.url(), url, 'unexpected redirect');
      assert.match(response.headers()['content-type'], /text\/html/);
      assert.doesNotMatch(response.headers()['x-robots-tag'] || '', /noindex/i);
      const heading = page.locator('h1');
      assert.equal(await heading.count(), 1);
      assert.equal(normalize(await heading.innerText({ timeout: 3000 })), normalize(route.heading));
      const body = normalize(await page.locator('body').innerText());
      for (const text of route.requiredText) {
        assert.ok(body.includes(normalize(text)), `missing public copy: ${text}`);
      }
      assert.equal(await page.title(), route.title);
      for (const [selector, attribute, value] of [
        ['meta[name="description"]', 'content', route.description],
        ['meta[name="robots"]', 'content', 'index, follow'],
        ['link[rel="canonical"]', 'href', route.canonical],
        ['meta[property="og:title"]', 'content', route.title],
        ['meta[property="og:description"]', 'content', route.description],
        ['meta[property="og:image"]', 'content', siteUrl + socialImagePath],
        ['meta[property="og:url"]', 'content', route.canonical],
      ]) {
        const meta = page.locator(selector);
        assert.equal(await meta.count(), 1, `expected one ${selector}`);
        assert.equal(await meta.getAttribute(attribute), value);
      }

      const schema = (await page.locator('script[type="application/ld+json"]').allTextContents())
        .map(text => JSON.parse(text))
        .find(entry => entry['@id'] === organization['@id']);
      assert.deepEqual(schema, organization);
      console.log(`PASS ${route.path}`);
    } catch (error) {
      failures.push(`${route.path}: ${error.message}`);
    }
  }

  const robots = await context.request.get(origin + '/robots.txt');
  assert.equal(robots.status(), 200);
  const robotsText = await robots.text();
  assert.match(robotsText, /^Allow: \/$/m);
  assert.ok(robotsText.includes(`Sitemap: ${siteUrl}/sitemap.xml`));
  const sitemap = await context.request.get(origin + '/sitemap.xml');
  assert.equal(sitemap.status(), 200);
  const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locations, publicRoutes.map(({ canonical }) => canonical));
  for (const asset of [logoPath, socialImagePath]) {
    const result = await context.request.get(origin + asset);
    assert.equal(result.status(), 200, asset);
    assert.match(result.headers()['content-type'], /^image\//, asset);
  }
  for (const failure of failures) console.error(`FAIL ${failure}`);
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
