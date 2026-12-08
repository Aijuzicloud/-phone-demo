// node factcheck.mjs <facts.txt> <file.tsx>...
// Lists on-screen copy that facts.txt does not back up. Numbers and Latin terms (prices, GHz, CN2, USDT) must appear
// in facts.txt verbatim; short Chinese phrases (places, feature names) that do not are listed as "check".
// Exit code 0 either way: the agent reviews the list, fixes the copy or confirms it with the user.
import { readFileSync } from 'node:fs';

const [factsFile, ...files] = process.argv.slice(2);
const squash = (s) => s.toLowerCase().replace(/[\s,，]/g, '');
const facts = squash(readFileSync(factsFile, 'utf8'));
const CJK = /[\u4e00-\u9fff]/;

/** Copy = string literals and JSX text, with comments and code skipped. */
function copyOf(src) {
  src = src.replace(/^export const title\b.*$/m, '');
  const strings = [];
  let code = '';
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2 || src.length; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1, s = '';
      while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; s += src[j++]; }
      strings.push(s);
      code += ' "" ';
      i = j + 1;
      continue;
    }
    code += c;
    i++;
  }
  const looksLikeCode = (s) =>
    !CJK.test(s) && (/[(){}<>=;#/\\]|\$\{|px|rgba?|sans-serif|monospace|\.(png|jpe?g|mp4|wav|svg)$/.test(s) || /^-?[\d.]+(px|em|rem|%|deg|s|ms)?$/.test(s) || /^[a-z][a-zA-Z-]*$/.test(s));
  const jsx = [...code.matchAll(/(?<![=\s-])>([^<>{}]+)(?=[<{])/g)].map((m) => m[1].trim()).filter((t) => CJK.test(t) || /\d|[A-Z]{2,}/.test(t));
  return [...strings.filter((s) => s.trim() && !looksLikeCode(s)), ...jsx];
}

const missing = new Set(), check = new Set();
for (const file of files) {
  for (const text of copyOf(readFileSync(file, 'utf8'))) {
    for (const m of text.matchAll(/[$¥€£]?\d+(?:[.,:]\d+)*\s*(?:%|GHz|MHz|GB|TB|MB|Gbps|Mbps|ms)?/gi)) {
      const n = m[0].trim();
      if (/^\d$/.test(n)) continue;
      if (!facts.includes(squash(n))) missing.add(n);
    }
    for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9+&.-]*[A-Za-z0-9]/g)) if (!facts.includes(squash(m[0]))) missing.add(m[0]);
    for (const seg of text.split(/[\s·•，,。.！!？?、:：；;/|()（）“”"'「」—-]+/)) {
      const han = seg.replace(/[^\u4e00-\u9fff]/g, '');
      if (han.length >= 2 && han.length <= 8 && !facts.includes(squash(seg))) check.add(seg);
    }
  }
}
if (!missing.size && !check.size) console.log('factcheck: every number, term and short phrase was found in facts.txt');
if (missing.size) console.log(`WARNING factcheck: not in facts.txt (numbers/terms must come from the site or the user): ${[...missing].join('  ')}`);
if (check.size) console.log(`factcheck: phrases not found verbatim (fine if it is your own wording, not a claim): ${[...check].join('  ')}`);
