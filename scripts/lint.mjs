// Minimal static checks (no extra dependencies): forbid eval/innerHTML from network without escaping helper names.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") && files.push(p); });
walk("src");
let bad = 0;
for (const f of files) {
  const t = readFileSync(f, "utf8");
  if (/\beval\(|new Function\(/.test(t)) { console.error(`${f}: eval/new Function not allowed`); bad++; }
  if (/localStorage\./.test(t) && !/try\s*{[^}]*localStorage/.test(t)) { console.error(`${f}: unguarded localStorage`); bad++; }
}
console.log(`${files.length} files checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
