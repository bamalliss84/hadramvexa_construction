/** @odoo-module */
import { useState, onWillStart, onMounted, onWillUnmount, useEnv } from "@odoo/owl";
import { t } from "./i18n";

/**
 * Loads page data through env.api with loading / error state. Pages render
 * SkeletonLoader while loading and ErrorState (with retry) on failure.
 */
export function useLoader(fn) {
    const env = useEnv();
    const state = useState({ loading: true, error: null, data: null });
    const run = async () => {
        state.loading = true;
        state.error = null;
        try {
            state.data = await fn(env.api);
        } catch (e) {
            state.error = e.code === "forbidden" ? t("common.forbidden") : (e.message || t("common.error_text"));
            state.errorCode = e.code || null;
        } finally {
            state.loading = false;
        }
    };
    state.reload = run;
    onWillStart(() => { run(); });
    return state;
}

/** Adds a global keyboard shortcut for the component lifetime. */
export function useHotkey(match, handler) {
    const fn = (ev) => { if (match(ev)) { ev.preventDefault(); handler(ev); } };
    onMounted(() => window.addEventListener("keydown", fn));
    onWillUnmount(() => window.removeEventListener("keydown", fn));
}

/** Blocks navigation away while a form has unsaved changes. */
export function useUnsavedGuard(isDirty) {
    const env = useEnv();
    let off;
    const before = (ev) => { if (isDirty()) { ev.preventDefault(); ev.returnValue = ""; } };
    onMounted(() => {
        off = env.router.addGuard(() => (isDirty() ? window.confirm(t("form.unsaved_leave")) : true));
        window.addEventListener("beforeunload", before);
    });
    onWillUnmount(() => { off?.(); window.removeEventListener("beforeunload", before); });
}

/** Persisted page filter state (restored when the user returns to the page). */
export function usePageFilters(key, defaults = {}) {
    const env = useEnv();
    const saved = env.prefs.filters[key] || {};
    const state = useState({ ...defaults, ...saved });
    const save = () => { env.prefs.filters = { ...env.prefs.filters, [key]: { ...state } }; };
    return { state, save };
}
