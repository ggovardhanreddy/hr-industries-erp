// Transpile workers/api/src to .test-build/ (plain ESM) so the real Hono app can run under Node.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
let ts;
for (const p of ['./node_modules/typescript', '../../node_modules/typescript']) {
  try { ts = require(path.resolve(p)); break; } catch {}
}
if (!ts) throw new Error('typescript not found');
const SRC = path.resolve('src'), OUT = path.resolve('.test-build');
fs.rmSync(OUT, { recursive: true, force: true });
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!p.endsWith('.ts')) continue;
    let js = ts.transpileModule(fs.readFileSync(p, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    js = js.replace(/(from\s+|import\s+)(['"])(\.{1,2}\/[^'"]*)\2/g, (m, a, q, spec) => {
      const base = path.resolve(path.dirname(p), spec);
      if (fs.existsSync(base + '.ts')) spec += '.js';
      else if (fs.existsSync(path.join(base, 'index.ts'))) spec += '/index.js';
      return `${a}${q}${spec}${q}`;
    });
    const o = path.join(OUT, path.relative(SRC, p)).replace(/\.ts$/, '.js');
    fs.mkdirSync(path.dirname(o), { recursive: true });
    fs.writeFileSync(o, js);
  }
}
walk(SRC);
fs.writeFileSync(path.join(OUT, 'package.json'), '{"type":"module"}');
console.log('built', OUT);
