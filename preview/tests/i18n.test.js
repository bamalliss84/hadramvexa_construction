// Every static t() key used in the shared library must exist in Arabic and English.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { MESSAGES } from "@hv/core/messages";

const root = resolve(process.cwd(), "../addons/hadram_construction_web/static/src");
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : f.endsWith(".js") ? [join(d, f)] : []));

describe("i18n", () => {
    const used = new Set();
    for (const f of files(root)) {
        for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*["']([a-z0-9_.]+)["']/g)) used.add(m[1]);
    }
    it("finds keys", () => expect(used.size).toBeGreaterThan(200));
    it("all static keys exist in both languages", () => {
        const missing = [...used].filter((k) => !k.endsWith(".") && (!MESSAGES.ar[k] || !MESSAGES.en[k]));
        expect(missing).toEqual([]);
    });
    it("placeholders match between languages", () => {
        const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
        const bad = Object.keys(MESSAGES.ar).filter((k) => ph(MESSAGES.ar[k]) !== ph(MESSAGES.en[k]));
        expect(bad).toEqual([]);
    });
});
