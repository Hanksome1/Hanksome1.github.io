// Inline engine.css and engine.js into a page so it runs as one self-contained file.
//   node build.js <page.html> [out.html]      default out: index.html next to the page
const fs = require('fs');
const path = require('path');

const skill = path.resolve(__dirname, '..');
const [, , src, outArg] = process.argv;
if (!src) { console.error('usage: node build.js <page.html> [out.html]'); process.exit(1); }
const out = outArg || path.join(path.dirname(src), 'index.html');
if (path.resolve(out) === path.resolve(src)) { console.error('out would overwrite the source page; name the page something other than index.html'); process.exit(1); }

let page = fs.readFileSync(src, 'utf8');
const parts = [
  [/<link rel="stylesheet" href="engine\.css">/, 'engine.css', s => `<style>\n${s}</style>`],
  [/<script src="engine\.js"><\/script>/, 'engine.js', s => `<script>\n${s.replace(/<\/script/g, '<\\/script')}</script>`],
];
for (const [re, file, wrap] of parts) {
  if (!re.test(page)) { console.error(`build failed: ${src} has no ${re.source.replace(/\\/g, '')}`); process.exit(1); }
  page = page.replace(re, () => wrap(fs.readFileSync(path.join(skill, file), 'utf8')));
}
fs.writeFileSync(out, page);
console.log(`${out}: ${(Buffer.byteLength(page) / 1024).toFixed(0)} KB`);
