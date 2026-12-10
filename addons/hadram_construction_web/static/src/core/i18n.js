/** @odoo-module */
// Dictionary-based translation shared by the preview and Odoo.
// Every UI string goes through t(); tests fail if a key is missing in either language.
import { MESSAGES } from "./messages";

let current = "ar";

export function getLang() { return current; }
export function isRTL() { return current === "ar"; }

export function setLang(lang, root = globalThis.document?.documentElement) {
    current = MESSAGES[lang] ? lang : "ar";
    if (root) {
        root.lang = current;
        root.dir = current === "ar" ? "rtl" : "ltr";
    }
}

export function t(key, params) {
    let s = MESSAGES[current][key] ?? MESSAGES.en[key] ?? key;
    if (params) s = s.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? ""));
    return s;
}

/** Pick the localized field of a bilingual record: {ar, en} or {name_ar, name_en}. */
export function L(obj, field = "name") {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    if ("ar" in obj || "en" in obj) return obj[current] ?? obj.ar ?? obj.en;
    return obj[`${field}_${current}`] ?? obj[`${field}_ar`] ?? obj[field] ?? "";
}
