/** @odoo-module */
// User preferences: language, theme, sidebar, Hijri display, favorites, recent, saved filters.
// Persisted per browser. In Odoo, lang defaults to the user's language.
import { reactive } from "@odoo/owl";

const KEY = "hv.prefs.v1";
const DEFAULTS = {
    lang: "ar",
    theme: "light",
    sidebarCollapsed: false,
    hijri: false,
    portfolioView: "cards",
    favorites: [],
    recent: [],
    filters: {},
};

function load(storage) {
    try {
        return { ...DEFAULTS, ...JSON.parse(storage?.getItem(KEY) || "{}") };
    } catch {
        return { ...DEFAULTS };
    }
}

export function createPrefs({ storage = globalThis.localStorage, overrides = {} } = {}) {
    let timer;
    // Owl clears a reactive callback's subscriptions after each notification,
    // so serialising through the proxy both persists and re-subscribes every key.
    const persist = () => {
        clearTimeout(timer);
        const snapshot = JSON.stringify(prefs);
        timer = setTimeout(() => storage?.setItem(KEY, snapshot), 50);
    };
    const prefs = reactive({ ...load(storage), ...overrides }, persist);
    JSON.stringify(prefs);
    return prefs;
}

export function toggleFavorite(prefs, item) {
    const i = prefs.favorites.findIndex((f) => f.path === item.path);
    if (i >= 0) prefs.favorites.splice(i, 1);
    else prefs.favorites.unshift(item);
    prefs.favorites = prefs.favorites.slice(0, 12);
}

export function pushRecent(prefs, item) {
    const list = prefs.recent.filter((r) => r.path !== item.path);
    list.unshift({ ...item, at: Date.now() });
    prefs.recent = list.slice(0, 8);
}
