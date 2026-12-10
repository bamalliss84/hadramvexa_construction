/** @odoo-module */
// Minimal declarative router. "hash" mode gives deep links in the preview;
// "memory" mode is used when embedded where the URL hash is owned by the host (Odoo).
import { reactive } from "@odoo/owl";

export const ROUTES = [
    ["/", "portfolio"],
    ["/projects", "projects"],
    ["/projects/:id", "project"],
    ["/projects/:id/:tab", "project"],
    ["/stages/:id", "stage"],
    ["/stages/:id/ops/:type", "operations"],
    ["/finance", "finance"],
    ["/finance/projects/:id", "projectFinance"],
    ["/finance/projects/:id/accounts/:account", "accountAnalysis"],
    ["/balance/:id", "balanceItem"],
    ["/alerts", "alerts"],
    ["/closing", "closingList"],
    ["/closing/:id", "closing"],
    ["/config/accounting", "accountingConfig"],
    ["/config/lifecycle", "lifecycle"],
    ["/config/permissions", "permissions"],
    ["/settings", "settings"],
    ["/reports", "reports"],
    ["/m/:module", "module"],
];

function compile(pattern) {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "/?$");
    return { re, keys };
}
const COMPILED = ROUTES.map(([p, name]) => ({ name, pattern: p, ...compile(p) }));

export function matchRoute(path) {
    const [pure, qs = ""] = path.split("?");
    for (const r of COMPILED) {
        const m = pure.match(r.re);
        if (m) {
            const params = {};
            r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
            const query = Object.fromEntries(new URLSearchParams(qs));
            return { name: r.name, params, query, path };
        }
    }
    return { name: "notFound", params: {}, query: {}, path };
}

export function createRouter({ mode = "hash", initial = "/" } = {}) {
    const read = () => (mode === "hash" ? location.hash.replace(/^#/, "") || "/" : initial);
    const state = reactive({ ...matchRoute(read()), stack: 0 });
    const set = (path) => {
        Object.assign(state, matchRoute(path));
        state.stack++;
    };
    if (mode === "hash") {
        window.addEventListener("hashchange", () => set(read()));
    }
    const listeners = new Set();
    return {
        state,
        navigate(path, { replace = false } = {}) {
            for (const fn of listeners) {
                if (fn(path) === false) return false;
            }
            if (mode === "hash") {
                if (replace) history.replaceState(null, "", `#${path}`);
                else if (location.hash !== `#${path}`) { location.hash = path; return true; }
            }
            set(path);
            window.scrollTo?.(0, 0);
            return true;
        },
        back() { if (mode === "hash") history.back(); },
        /** Guard used to prevent leaving pages with unsaved changes. */
        addGuard(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        href(path) { return mode === "hash" ? `#${path}` : "#"; },
    };
}
