/** @odoo-module */
// Locale-aware formatting. Latin digits in both languages (business convention in KSA),
// tabular numerals are applied in CSS (.hv-num).
import { getLang } from "./i18n";

const cache = new Map();
function nf(key, opts) {
    const lang = getLang();
    const k = `${lang}|${key}`;
    if (!cache.has(k)) {
        const locale = lang === "ar" ? "ar-SA-u-nu-latn" : "en-US";
        cache.set(k, new Intl.NumberFormat(locale, opts));
    }
    return cache.get(k);
}

export function num(v, digits = 0) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    return nf(`n${digits}`, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

export function money(v, { digits = 0, currency = "SAR", showCode = true } = {}) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    const s = num(v, digits);
    if (!showCode) return s;
    const sym = currency === "SAR" ? (getLang() === "ar" ? "ر.س" : "SAR") : currency;
    return getLang() === "ar" ? `${s} ${sym}` : `${sym} ${s}`;
}

export function compact(v, { currency = null } = {}) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    const lang = getLang();
    const abs = Math.abs(v);
    let val = v, suf = "";
    if (abs >= 1e9) { val = v / 1e9; suf = lang === "ar" ? " مليار" : "B"; }
    else if (abs >= 1e6) { val = v / 1e6; suf = lang === "ar" ? " مليون" : "M"; }
    else if (abs >= 1e3) { val = v / 1e3; suf = lang === "ar" ? " ألف" : "K"; }
    const digits = Math.abs(val) >= 100 || suf === "" ? 0 : Math.abs(val) >= 10 ? 1 : 2;
    const s = num(val, digits) + suf;
    if (!currency) return s;
    const sym = lang === "ar" ? "ر.س" : "SAR";
    return lang === "ar" ? `${s} ${sym}` : `${sym} ${s}`;
}

export function pct(v, digits = 0) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    return `${num(v, digits)}%`;
}

export function date(iso, { hijri = false, withTime = false } = {}) {
    if (!iso) return "—";
    const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
    const lang = getLang();
    const cal = hijri ? "islamic-umalqura" : "gregory";
    const locale = lang === "ar" ? `ar-SA-u-ca-${cal}-nu-latn` : `en-GB-u-ca-${cal}`;
    const opts = { year: "numeric", month: "short", day: "numeric" };
    if (withTime) Object.assign(opts, { hour: "2-digit", minute: "2-digit" });
    return new Intl.DateTimeFormat(locale, opts).format(d);
}

export function daysBetween(a, b) {
    const da = new Date(`${a}T00:00:00`), db = new Date(`${b}T00:00:00`);
    return Math.round((db - da) / 86400000);
}
