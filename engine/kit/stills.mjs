// node stills.mjs <studioDir> <browser> <outPrefix> <H,V> <frame,frame,...>
// Renders single frames at half size: <outPrefix>-<id>-<frame>.png. Bundles once, so it is much faster than a render.
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { join } from 'node:path';

const [dir, browserExecutable, prefix, ids, frames] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: join(dir, 'src/index.ts'), publicDir: join(dir, 'public') });
for (const id of ids.split(',')) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  for (const frame of frames.split(',').map(Number)) {
    if (frame >= composition.durationInFrames) { console.log(`skip ${frame}: film is ${composition.durationInFrames} frames`); continue; }
    await renderStill({ serveUrl, composition, frame, output: `${prefix}-${id}-${frame}.png`, browserExecutable, scale: 0.5 });
  }
}
console.log('stills done');
