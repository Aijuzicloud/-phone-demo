// node dots.mjs <out.png>
// Dotted world map, 7200×3600 equirectangular, white dots on transparent. Use with mapCam() from kit.tsx.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const topo = require('topojson-client');
const land = require('world-atlas/land-50m.json');
const geo = topo.feature(land, land.objects.land);

const browser = await chromium.launch();
const page = await browser.newPage();
const png = await page.evaluate(({ geo }) => {
  const W = 7200, H = 3600, STEP = 0.5;
  const c = document.createElement('canvas'); c.width = 3600; c.height = 1800;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  const X = (lon) => ((lon + 180) / 360) * c.width, Y = (lat) => ((90 - lat) / 180) * c.height;
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) { g.beginPath(); for (const ring of poly) ring.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.fill('evenodd'); }
  }
  const land = g.getImageData(0, 0, c.width, c.height).data;
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const d = o.getContext('2d'); d.fillStyle = '#fff';
  const r = (W / 360) * STEP * 0.32;
  for (let la = 90 - STEP / 2; la > -90; la -= STEP)
    for (let lo = -180 + STEP / 2; lo < 180; lo += STEP)
      if (land[(Math.floor(Y(la)) * c.width + Math.floor(X(lo))) * 4 + 3] > 128) { d.beginPath(); d.arc(((lo + 180) / 360) * W, ((90 - la) / 180) * H, r, 0, 7); d.fill(); }
  return o.toDataURL('image/png');
}, { geo });
writeFileSync(process.argv[2], Buffer.from(png.split(',')[1], 'base64'));
console.log(process.argv[2]);
await browser.close();
