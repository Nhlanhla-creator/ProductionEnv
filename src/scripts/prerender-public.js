import { createServer } from 'node:http';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { logoPath, organization, publicRoutes, siteUrl, socialImagePath } from './public-routes.mjs';

const { positionals, values: options } = parseArgs({
  allowPositionals: true,
  options: {
    'firebase-config': { type: 'string' },
    'hosting-target': { type: 'string' },
  },
});
if (positionals.length !== 1 || (options['hosting-target'] && !options['firebase-config'])) {
  throw new Error('Usage: node scripts/prerender-public.mjs <build-dir> [--firebase-config firebase.json] [--hosting-target TARGET]');
}

const ROUTE_TIMEOUT_MS = 20_000;
const READY_TIMEOUT_MS = 8_000;
const LAUNCH_TIMEOUT_MS = 60_000;

const output = resolve(positionals[0]);
const appShellFile = '__spa-shell.html';
const source = await readFile(resolve(output, 'index.html'), 'utf8');
if (!process.env.PUBLIC_ROOT_SELECTOR && !/<[^>]+\bid=["']root["']/i.test(source)) {
  throw new Error('Build entry does not contain #root. Set PUBLIC_ROOT_SELECTOR to the React mount selector.');
}
if (source.includes('data-public-prerender')) {
  throw new Error('This directory is already pre-rendered. Rebuild the React app before running this script again.');
}
for (const asset of [logoPath, socialImagePath]) {
  await access(resolve(output, '.' + asset)).catch(() => {
    throw new Error(`Missing public asset in the build: ${asset}`);
  });
}

const knownPaths = new Set(publicRoutes.map(({ path }) => path));
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.woff': 'font/woff', '.woff2': 'font/woff2',
};
const placeholder = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (knownPaths.has(path)) {
      response.writeHead(200, { 'Content-Type': mimeTypes['.html'] }).end(source);
      return;
    }
    const file = resolve(output, '.' + path);
    if (!file.startsWith(output + sep)) {
      response.writeHead(404).end();
      return;
    }
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream' }).end(content);
  } catch (error) {
    response.writeHead(['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code) ? 404 : 500).end();
  }
});

async function prepareFirebaseConfig() {
  if (!options['firebase-config']) return;
  const configPath = resolve(options['firebase-config']);
  const configDirectory = dirname(configPath);
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const sites = [].concat(config.hosting || []);
  const selectedTarget = options['hosting-target'];
  const matches = sites.filter(entry =>
    resolve(configDirectory, entry.public || '') === output &&
    (!selectedTarget || entry.target === selectedTarget || entry.site === selectedTarget)
  );
  if (matches.length !== 1) {
    throw new Error('Select one Firebase Hosting entry whose public directory matches the build directory.');
  }

  const hosting = matches[0];
  const staticRewrites = publicRoutes.flatMap(({ path, file }) => path === '/' ? [] : [
    { source: path, destination: '/' + file },
    { source: path + '/', destination: '/' + file },
  ]);
  const spaRewrites = (hosting.rewrites || []).map(rule =>
    rule.destination === '/index.html' ? { ...rule, destination: '/' + appShellFile } : rule
  );
  hosting.rewrites = [...staticRewrites, ...spaRewrites];

  const generatedFile = resolve(configDirectory, basename(configPath, '.json') + '.public-seo.json');
  return { generatedFile, config };
}

async function capture(page, origin, route) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const main = process.env.PUBLIC_ROOT_SELECTOR || '#root';
  const response = await page.goto(origin + route.path, {
    waitUntil: 'domcontentloaded',
    timeout: ROUTE_TIMEOUT_MS,
  });
  if (!response?.ok() || new URL(page.url()).pathname !== route.path) {
    throw new Error(`${route.path} did not load directly as a public page`);
  }

  try {
    await page.waitForFunction(({ main, heading, requiredText }) => {
      const root = document.querySelector(main);
      if (!root || root.querySelector('[data-public-ready="false"]')) return false;
      const headings = root.querySelectorAll('h1');
      const normalize = text => text.replace(/\s+/g, ' ').trim().toLowerCase();
      if (headings?.length !== 1 || normalize(headings[0].innerText) !== normalize(heading)) return false;
      return requiredText.every(text => normalize(root.innerText).includes(normalize(text)));
    }, { main, heading: route.heading, requiredText: route.requiredText }, { timeout: READY_TIMEOUT_MS });
  } catch {
    const actual = await page.locator(`${main} h1`).allTextContents();
    throw new Error(`${route.path} expected one H1 (“${route.heading}”) and all required copy. Found H1: ${JSON.stringify(actual)}.` +
      (errors.length ? ` Browser error: ${errors[0]}` : ' Check that the React route is registered and loads for signed-out visitors.'));
  }

  return page.evaluate(({ main, source, route, publicRoutes, organization, socialImage }) => {
    const snapshot = new DOMParser().parseFromString(source, 'text/html');
    snapshot.documentElement.setAttribute('data-public-prerender', '');
    if (!snapshot.documentElement.lang) snapshot.documentElement.lang = 'en';
    const markup = document.querySelector(main).cloneNode(true);
    markup.querySelectorAll('script').forEach(script => script.remove());
    snapshot.querySelector(main).replaceChildren(...markup.childNodes);
    snapshot.body.querySelectorAll('noscript').forEach(node => {
      if (/you need to enable javascript to run this app/i.test(node.textContent)) node.remove();
    });

    snapshot.head.querySelectorAll(
      'title, meta[name="description" i], meta[name="robots" i], meta[name="googlebot" i], ' +
      'meta[property^="og:" i], meta[name^="og:" i], meta[name^="twitter:" i], link[rel="canonical" i]'
    ).forEach(node => node.remove());
    for (const script of snapshot.head.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const type = JSON.parse(script.textContent)['@type'];
        if ([type].flat().includes('Organization')) script.remove();
      } catch { /* Preserve unrelated structured data from the app template. */ }
    }
    snapshot.title = route.title;

    const append = (tag, attributes, text) => {
      const element = snapshot.createElement(tag);
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      if (text) element.textContent = text;
      snapshot.head.append(element);
    };
    const name = (name, content) => append('meta', { name, content });
    const property = (property, content) => append('meta', { property, content });
    name('description', route.description);
    name('robots', 'index, follow');
    append('link', { rel: 'canonical', href: route.canonical });
    property('og:type', 'website');
    property('og:site_name', organization.name);
    property('og:url', route.canonical);
    property('og:title', route.title);
    property('og:description', route.description);
    property('og:image', socialImage);
    property('og:image:alt', 'BIG Marketplace Africa — Africa’s trust infrastructure for growth');
    property('og:image:width', '1200');
    property('og:image:height', '630');
    name('twitter:card', 'summary_large_image');
    name('twitter:title', route.title);
    name('twitter:description', route.description);
    name('twitter:image', socialImage);
    append('script', { type: 'application/ld+json' }, JSON.stringify(organization).replace(/</g, '\\u003c'));

    const existingStyles = new Set([...snapshot.head.querySelectorAll('style')].map(style => style.textContent));
    for (const style of document.head.querySelectorAll('style')) {
      if (!existingStyles.has(style.textContent)) snapshot.head.append(style.cloneNode(true));
    }

    const fallbackStyles = snapshot.createElement('noscript');
    fallbackStyles.append(snapshot.createElement('style'));
    fallbackStyles.firstChild.textContent = `
      #public-route-nav { padding: 1rem 1.25rem; background: #faf7f2; color: #1c1410; font: 1rem/1.5 system-ui, sans-serif }
      #public-route-nav ul { display: flex; flex-wrap: wrap; gap: .35rem 1.2rem; list-style: none; margin: 0; padding: 0 }
      #public-route-nav a { color: #5d432c; text-decoration: underline }
      [data-public-panel] { display: block !important; margin-block-end: 1.5rem }
      [data-public-panel="grid"] { display: grid !important }
      @media (max-width: 768px) { [data-public-panel="grid"] { grid-template-columns: 1fr !important } }
    `;
    snapshot.head.append(fallbackStyles);
    const fallback = snapshot.createElement('noscript');
    const nav = snapshot.createElement('nav');
    nav.id = 'public-route-nav';
    nav.setAttribute('aria-label', 'Public pages');
    const list = snapshot.createElement('ul');
    for (const entry of [...publicRoutes, { path: '/loginRegister', label: 'Log in or register' }]) {
      const item = snapshot.createElement('li');
      const link = snapshot.createElement('a');
      link.href = entry.path;
      link.textContent = entry.path === '/' ? 'Home' : entry.label;
      if (entry.path === route.path) link.setAttribute('aria-current', 'page');
      item.append(link);
      list.append(item);
    }
    nav.append(list);
    fallback.append(nav);
    snapshot.body.prepend(fallback);
    return '<!doctype html>\n' + snapshot.documentElement.outerHTML + '\n';
  }, { main, source, route, publicRoutes, organization, socialImage: siteUrl + socialImagePath });
}

const deployment = await prepareFirebaseConfig();
await new Promise((ready, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', ready);
});
const origin = `http://127.0.0.1:${server.address().port}`;
const snapshots = new Map();
let browser;
try {
  browser = await Promise.race([
    chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      timeout: LAUNCH_TIMEOUT_MS,
    }),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Chromium launch timed out after ${LAUNCH_TIMEOUT_MS}ms`)), LAUNCH_TIMEOUT_MS)
    ),
  ]);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', async request => {
    if (new URL(request.request().url()).origin === origin) {
      await request.continue();
    } else if (request.request().resourceType() === 'image') {
      await request.fulfill({ contentType: 'image/gif', body: placeholder });
    } else {
      await request.abort();
    }
  });
  for (const route of publicRoutes) {
    const page = await context.newPage();
    try {
      snapshots.set(route.file, await capture(page, origin, route));
      console.log(`Rendered ${route.path}`);
    } finally {
      await page.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { server.close(); }
}

// Write the home page last so a rendering failure leaves the original entry point usable.
await writeFile(resolve(output, appShellFile), source);
for (const [file, html] of snapshots) {
  if (file === 'index.html') continue;
  const path = resolve(output, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, html);
}
const urls = publicRoutes.map(({ canonical }) => `  <url><loc>${canonical}</loc></url>`).join('\n');
await writeFile(resolve(output, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
await writeFile(resolve(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile(resolve(output, 'index.html'), snapshots.get('index.html'));
if (deployment) {
  await writeFile(deployment.generatedFile, JSON.stringify(deployment.config, null, 2) + '\n');
  console.log(`Hosting configuration: ${deployment.generatedFile}`);
}