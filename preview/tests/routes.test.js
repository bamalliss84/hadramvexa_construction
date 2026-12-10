// @vitest-environment jsdom
// Mounts the real OWL app on every route, in Arabic and English, and fails on
// render errors or untranslated keys leaking into the UI.
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { App } from "@odoo/owl";
import { ConstructionApp } from "@hv/app";
import { createPrefs } from "@hv/core/prefs";
import { MESSAGES } from "@hv/core/messages";
import { MockApiAdapter } from "../src/mock/adapter.js";

const PREFIXES = new Set(Object.keys(MESSAGES.en).map((k) => k.split(".")[0]));
const KEY_SHAPE = /^([a-z_]+)(\.[a-z0-9_]+)+$/;
/** t() returns the key itself when missing, so a leaked key is a whole text node or attribute. */
function rawKeys(root) {
    const out = new Set();
    const check = (v) => { const s = (v || "").trim(); const m = s.match(KEY_SHAPE); if (m && PREFIXES.has(m[1])) out.add(s); };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) check(walker.currentNode.nodeValue);
    for (const el of root.querySelectorAll("[title],[aria-label],[placeholder]")) ["title", "aria-label", "placeholder"].forEach((a) => check(el.getAttribute(a)));
    for (const el of root.querySelectorAll("*")) for (const a of el.attributes) if (a.value === "null" || a.value === "undefined") out.add(`<${el.tagName.toLowerCase()} ${a.name}="${a.value}">`);
    return [...out];
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function settle() { for (let i = 0; i < 8; i++) await tick(5); }

let routes = [];
beforeAll(() => {
    const db = new MockApiAdapter({ storage: null, latency: [0, 0] }).db;
    const stage = db.stages.find((s) => s.projectId === 1);
    const bi = db.balanceItems.find((b) => b.projectId === 1 && b.kind === "customer_advance");
    const tabs = ["overview", "stages", "contract", "boq", "budget", "procurement", "site", "subcontractors", "certificates", "variations", "financial", "documents", "activity", "closing"];
    const ops = ["material_request", "purchase_order", "daily_report", "progress_entry", "timesheet", "equipment_log", "subcontract_cert"];
    const modules = ["tenders", "contracts", "budgets", "execution", "materials", "resources", "subcontracts", "certificates", "variations"];
    routes = [
        "/", "/projects", ...tabs.map((t) => `/projects/1/${t}`), "/projects/7/closing", `/stages/${stage.id}`, ...ops.map((o) => `/stages/${stage.id}/ops/${o}`),
        "/finance", "/finance/projects/1", "/finance/projects/2", "/finance/projects/1/accounts/2310", "/finance/projects/2/accounts/2140", `/balance/${bi.id}`,
        "/alerts", "/closing", "/closing/1", "/closing/7", "/config/accounting", "/config/lifecycle", "/config/permissions", "/settings", "/reports",
        ...modules.map((m) => `/m/${m}`), "/does-not-exist",
    ];
});

let app, errors = [];
const origError = console.error;
afterEach(() => { app?.destroy(); app = null; document.body.innerHTML = ""; console.error = origError; });

async function render(path, lang, role) {
    errors = [];
    console.error = (...a) => errors.push(a.map(String).join(" "));
    localStorage.clear();
    localStorage.setItem("hv.prefs.v1", JSON.stringify({ lang, theme: "light" }));
    location.hash = path;
    const api = new MockApiAdapter({ storage: null, latency: [0, 0] });
    if (role) api.role = role;
    const target = document.createElement("div");
    document.body.appendChild(target);
    const onRej = (e) => { errors.push(String(e?.reason?.message || e?.reason || e)); e.preventDefault?.(); };
    window.addEventListener("unhandledrejection", onRej);
    process.on("unhandledRejection", onRej);
    app = new App(ConstructionApp, { props: { api, prefs: createPrefs(), demo: true, routerMode: "hash" }, test: true, warnIfNoStaticProps: false });
    try { await app.mount(target); } catch (e) { errors.push(e.message + (e.cause ? ` (${e.cause.message})` : "")); }
    await settle();
    window.removeEventListener("unhandledrejection", onRej);
    process.off("unhandledRejection", onRej);
    return target;
}

describe.each(["ar", "en"])("all routes render (%s)", (lang) => {
    it("renders without errors or raw keys", async () => {
        const problems = [];
        for (const path of routes) {
            let target;
            try { target = await render(path, lang); } catch (e) { problems.push(`${path}: ${e.message}`); continue; }
            if (errors.length) problems.push(`${path}: ${errors[0]}`);
            if (target.querySelector(".hv-error-state")) problems.push(`${path}: error state shown`);
            const raw = rawKeys(target);
            if (raw.length) problems.push(`${path}: raw keys ${raw.join(", ")}`);
            app.destroy(); app = null; document.body.innerHTML = "";
        }
        expect(problems).toEqual([]);
    }, 120000);
});

describe("restricted role", () => {
    it("site engineer sees no financial values and no crash", async () => {
        const problems = [];
        for (const path of ["/", "/projects", "/projects/1/overview", "/finance", "/projects/1/financial"]) {
            const target = await render(path, "en", "site_engineer");
            if (errors.length) problems.push(`${path}: ${errors[0]}`);
            if (/1,100,000/.test(target.textContent)) problems.push(`${path}: contract value leaked`);
            app.destroy(); app = null; document.body.innerHTML = "";
        }
        expect(problems).toEqual([]);
    }, 60000);
});
