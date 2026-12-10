// Repository hygiene checks that run in CI without extra dependencies.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, relative } from "node:path";

const repo = resolve(process.cwd(), "..");
const skip = new Set(["node_modules", "dist", ".git", "__pycache__", ".venv"]);
const walk = (d) => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (skip.has(f)) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
});
const problems = [];
const SECRET = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bAKIA[0-9A-Z]{16}\b/, /\bghp_[A-Za-z0-9]{36}\b/, /\bsk-[A-Za-z0-9]{32,}\b/, /admin_passwd\s*=\s*(?!\$|<|change)[^\s#]+/i];
for (const f of walk(repo)) {
    const rel = relative(repo, f).replaceAll("\\", "/");
    if (!/\.(js|mjs|py|xml|json|yml|yaml|conf|md|env|scss|html|sh)$/.test(f) || rel.endsWith("package-lock.json")) continue;
    const src = readFileSync(f, "utf8");
    for (const re of SECRET) if (re.test(src)) problems.push(`${rel}: possible secret (${re})`);
    if (rel.startsWith("addons/") && rel.includes("/static/src/") && rel.endsWith(".js")) {
        if (!src.startsWith("/** @odoo-module */")) problems.push(`${rel}: missing /** @odoo-module */ header`);
        if (/console\.log\(/.test(src)) problems.push(`${rel}: console.log left in code`);
        if (/from\s+["']@hv\//.test(src)) problems.push(`${rel}: shared library must use relative imports`);
    }
    if (rel.endsWith(".py") && /\.sudo\(\)/.test(src) && !/# sudo:/.test(src)) problems.push(`${rel}: sudo() without a "# sudo:" justification comment`);
}
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("lint: ok");
