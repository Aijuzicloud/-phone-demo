// node shoot.mjs <origin> <outDir> [--path /x]... [--section "heading text"]... [--hide ".sel,.sel"]
// Saves what the site really says (facts.txt) and real screenshots to build the film from:
//   facts.txt            visible text of every page, the only source for claims in the film
//   site-hero.png        first screen at 1440×900 @2x
//   site-<n>.png         one screen per --section, scrolled to the heading with that text
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';

const [origin, outDir, ...rest] = process.argv.slice(2);
const paths = [], sections = [];
let hide = '';
for (let i = 0; i < rest.length; i += 2) {
  if (rest[i] === '--path') paths.push(rest[i + 1]);
  else if (rest[i] === '--section') sections.push(rest[i + 1]);
  else if (rest[i] === '--hide') hide = rest[i + 1];
  else throw new Error('unknown option ' + rest[i]);
}
if (!paths.length) paths.push('/');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
let facts = '';
for (const [n, path] of paths.entries()) {
  await page.goto(new URL(path, origin).href, { waitUntil: 'networkidle', timeout: 60000 });
  if (hide) await page.addStyleTag({ content: `${hide}{display:none!important}` });
  await page.waitForTimeout(1500);
  facts += `##### ${page.url()}\n${await page.evaluate(() => document.body.innerText)}\n\n`;
  if (n === 0) {
    await page.screenshot({ path: `${outDir}/site-hero.png`, timeout: 120000 });
    console.log(`${outDir}/site-hero.png`);
    for (const [k, text] of sections.entries()) {
      const h = page.locator('h1,h2,h3', { hasText: text }).first();
      if (!(await h.count())) { console.log(`no heading with text "${text}" on ${path}`); continue; }
      await h.scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, -80));
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${outDir}/site-${k + 1}.png`, timeout: 120000 });
      console.log(`${outDir}/site-${k + 1}.png  (${text})`);
    }
  }
}
writeFileSync(`${outDir}/../facts.txt`, facts);
console.log(`${outDir}/../facts.txt (${facts.length} chars)`);
await browser.close();
