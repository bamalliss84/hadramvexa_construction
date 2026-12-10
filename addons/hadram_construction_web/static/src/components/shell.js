/** @odoo-module */
// AppShell pieces: Sidebar, Topbar, GlobalSearch, NotificationPanel, BottomNav.
import { Component, xml, useState, useRef, onMounted, onWillUnmount } from "@odoo/owl";
import { Icon } from "./Icon";
import { StatusBadge } from "./basic";
import { t, L } from "../core/i18n";
import { compact } from "../core/format";
import { useHotkey } from "../core/hooks";

export const NAV = [
    { section: "main", items: [
        { id: "overview", path: "/", icon: "home", perm: "project_view" },
        { id: "projects", path: "/projects", icon: "building", perm: "project_view" },
    ] },
    { section: "lifecycle", items: [
        { id: "tenders", path: "/m/tenders", icon: "gavel", perm: "contract_view" },
        { id: "contracts", path: "/m/contracts", icon: "file", perm: "contract_view" },
        { id: "budgets", path: "/m/budgets", icon: "wallet", perm: "budget_view" },
        { id: "execution", path: "/m/execution", icon: "hardhat", perm: "project_view" },
        { id: "materials", path: "/m/materials", icon: "truck", perm: "project_view" },
        { id: "resources", path: "/m/resources", icon: "users", perm: "project_view" },
        { id: "subcontracts", path: "/m/subcontracts", icon: "handshake", perm: "contract_view" },
        { id: "certificates", path: "/m/certificates", icon: "receipt", perm: "financials_view" },
        { id: "variations", path: "/m/variations", icon: "swap", perm: "contract_view" },
    ] },
    { section: "finance", items: [
        { id: "finance", path: "/finance", icon: "shield", perm: "fcc_view" },
        { id: "alerts", path: "/alerts", icon: "alert", perm: "fcc_view" },
        { id: "closing", path: "/closing", icon: "lock", perm: "fcc_view" },
        { id: "reports", path: "/reports", icon: "chart", perm: "report_print" },
    ] },
    { section: "setup", items: [
        { id: "accounting_config", path: "/config/accounting", icon: "book", perm: "accounting_config_manage" },
        { id: "lifecycle", path: "/config/lifecycle", icon: "layers", perm: "accounting_config_manage" },
        { id: "permissions", path: "/config/permissions", icon: "lock", perm: "users_manage" },
        { id: "settings", path: "/settings", icon: "settings" },
    ] },
];

export function activeNavId(path) {
    const map = [
        [/^\/$/, "overview"], [/^\/(projects|stages)/, "projects"], [/^\/finance|^\/balance/, "finance"], [/^\/alerts/, "alerts"],
        [/^\/closing/, "closing"], [/^\/reports/, "reports"], [/^\/config\/accounting/, "accounting_config"], [/^\/config\/lifecycle/, "lifecycle"],
        [/^\/config\/permissions/, "permissions"], [/^\/settings/, "settings"],
    ];
    const m = path.match(/^\/m\/(\w+)/);
    if (m) return m[1];
    return map.find(([re]) => re.test(path))?.[1] || null;
}

export class Sidebar extends Component {
    static template = xml`<nav t-att-class="'hv-sidebar' + (props.collapsed ? ' is-collapsed' : '')" t-att-aria-label="t('nav.main')">
        <div class="hv-sidebar__brand">
            <span class="hv-logo" aria-hidden="true"><svg viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" rx="8" fill="#087F8C"/><path d="M9 23V9h3v5.5h8V9h3v14h-3v-5.5h-8V23z" fill="#fff"/></svg></span>
            <span class="hv-sidebar__brandtext"><strong>Construction OS</strong><small>HadramVexa</small></span>
        </div>
        <div class="hv-sidebar__scroll">
            <t t-foreach="sections" t-as="sec" t-key="sec.section">
                <div class="hv-sidebar__section" t-esc="t('nav.section.' + sec.section)"/>
                <ul>
                    <li t-foreach="sec.items" t-as="item" t-key="item.id">
                        <a t-att-href="env.router.href(item.path)" t-att-class="'hv-nav-item' + (item.id === active ? ' is-active' : '')"
                           t-att-aria-current="item.id === active ? 'page' : undefined" t-att-title="props.collapsed ? t('nav.' + item.id) : undefined"
                           t-on-click="() => props.onNavigate and props.onNavigate()">
                            <Icon name="item.icon" size="19"/><span class="hv-nav-item__label" t-esc="t('nav.' + item.id)"/>
                            <span t-if="item.id === 'alerts' and props.alertCount" class="hv-nav-item__count hv-num" t-esc="props.alertCount"/>
                        </a>
                    </li>
                </ul>
            </t>
        </div>
        <div class="hv-sidebar__foot">
            <span class="hv-demo-pill" t-esc="t('demo.badge')"/>
        </div>
    </nav>`;
    static components = { Icon };
    static props = { collapsed: Boolean, lang: { type: String, optional: true }, path: String, permissions: Array, alertCount: { type: Number, optional: true }, onNavigate: { type: Function, optional: true } };
    setup() { this.t = t; }
    get active() { return activeNavId(this.props.path); }
    get sections() {
        const perms = new Set(this.props.permissions);
        return NAV.map((s) => ({ ...s, items: s.items.filter((i) => !i.perm || perms.has(i.perm)) })).filter((s) => s.items.length);
    }
}

export class GlobalSearch extends Component {
    static template = xml`<div class="hv-gsearch" t-ref="root">
        <label class="hv-gsearch__box">
            <Icon name="'search'" size="17"/>
            <span class="hv-sr-only" t-esc="t('search.placeholder')"/>
            <input t-ref="input" type="search" role="combobox" t-att-aria-expanded="state.open ? 'true' : 'false'" aria-controls="hv-gsearch-list"
                aria-autocomplete="list" t-att-placeholder="t('search.placeholder')" t-on-input="onInput" t-on-keydown="onKey" t-on-focus="() => this.state.open = true"/>
            <kbd class="hv-kbd hide-mobile">Ctrl K</kbd>
        </label>
        <div t-if="state.open and (state.q.length >= 2 or recent.length)" class="hv-gsearch__panel" id="hv-gsearch-list" role="listbox">
            <t t-if="state.q.length lt 2">
                <div class="hv-gsearch__group" t-esc="t('search.recent')"/>
                <a t-foreach="recent" t-as="r" t-key="r.path" class="hv-gsearch__item" role="option" t-att-href="env.router.href(r.path)" t-on-click="close">
                    <Icon name="'clock'" size="15"/><span t-esc="label(r.label)"/><small t-esc="r.sub or ''"/>
                </a>
            </t>
            <t t-elif="state.loading"><div class="hv-gsearch__empty" t-esc="t('common.loading')"/></t>
            <t t-elif="!state.results.length"><div class="hv-gsearch__empty" t-esc="t('search.no_results')"/></t>
            <t t-else="">
                <a t-foreach="state.results" t-as="r" t-key="r_index" t-att-class="'hv-gsearch__item' + (r_index === state.cursor ? ' is-active' : '')" role="option"
                    t-att-aria-selected="r_index === state.cursor ? 'true' : 'false'" t-att-href="env.router.href(r.path)" t-on-click="close">
                    <span class="hv-chip" t-esc="t('search.type.' + r.type)"/><span t-esc="label(r.label)"/><small t-esc="r.sub"/>
                </a>
            </t>
        </div>
    </div>`;
    static components = { Icon };
    static props = {};
    setup() {
        this.t = t;
        this.state = useState({ q: "", results: [], open: false, loading: false, cursor: 0 });
        this.prefs = useState(this.env.prefs);
        this.input = useRef("input");
        this.root = useRef("root");
        useHotkey((ev) => (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k", () => { this.input.el?.focus(); this.state.open = true; });
        const outside = (ev) => { if (this.root.el && !this.root.el.contains(ev.target)) this.state.open = false; };
        onMounted(() => document.addEventListener("pointerdown", outside));
        onWillUnmount(() => { document.removeEventListener("pointerdown", outside); clearTimeout(this.timer); });
    }
    get recent() { return this.prefs.recent; }
    label(l) { return L(l); }
    onInput(ev) {
        this.state.q = ev.target.value;
        this.state.cursor = 0;
        clearTimeout(this.timer);
        if (this.state.q.length < 2) { this.state.results = []; return; }
        this.state.loading = true;
        this.timer = setTimeout(async () => {
            const q = this.state.q;
            const res = await this.env.api.search(q);
            if (q === this.state.q) { this.state.results = res; this.state.loading = false; }
        }, 250);
    }
    onKey(ev) {
        const n = this.state.results.length;
        if (ev.key === "ArrowDown" && n) { this.state.cursor = (this.state.cursor + 1) % n; ev.preventDefault(); }
        else if (ev.key === "ArrowUp" && n) { this.state.cursor = (this.state.cursor - 1 + n) % n; ev.preventDefault(); }
        else if (ev.key === "Enter" && n) { this.env.router.navigate(this.state.results[this.state.cursor].path); this.close(); }
        else if (ev.key === "Escape") { this.close(); ev.target.blur(); }
    }
    close() { this.state.open = false; }
}

export class NotificationPanel extends Component {
    static template = xml`<div class="hv-notif" role="dialog" t-att-aria-label="t('notif.title')">
        <header class="hv-notif__head"><h2 t-esc="t('notif.title')"/>
            <a class="hv-link" t-att-href="env.router.href('/alerts')" t-on-click="() => props.onClose()" t-esc="t('common.view_all')"/></header>
        <ul class="hv-notif__list">
            <li t-if="!props.items.length" class="hv-gsearch__empty" t-esc="t('notif.empty')"/>
            <li t-foreach="props.items" t-as="n" t-key="n.id">
                <a t-att-href="env.router.href(n.path or '/alerts')" t-on-click="() => props.onClose()" class="hv-notif__item">
                    <StatusBadge status="n.severity"/>
                    <div><strong t-esc="t('alert.' + n.type)"/><small t-esc="(n.projectCode or t('alert.company_level')) + (n.amount ? ' · ' + money(n.amount) : '')"/></div>
                </a>
            </li>
        </ul>
    </div>`;
    static components = { StatusBadge };
    static props = { items: Array, onClose: Function };
    setup() { this.t = t; }
    money(v) { return compact(v, { currency: "SAR" }); }
}

export class Topbar extends Component {
    static template = xml`<header class="hv-topbar">
        <button class="hv-icon-btn hv-topbar__menu" type="button" t-on-click="() => props.onMenu()" t-att-aria-label="t('nav.toggle_menu')"
            t-att-aria-expanded="props.menuOpen ? 'true' : 'false'"><Icon name="props.isMobile ? 'menu' : 'sidebar'"/></button>
        <GlobalSearch/>
        <div class="hv-topbar__actions">
            <button class="hv-icon-btn" type="button" t-on-click="() => props.onQuick()" t-att-aria-label="t('quick.title')" t-att-title="t('quick.title')"><Icon name="'plus'"/></button>
            <button class="hv-icon-btn hide-mobile" type="button" t-on-click="() => props.onLang()" t-att-aria-label="t('prefs.language')" t-att-title="t('prefs.language')">
                <span class="hv-lang-tag" t-esc="t('prefs.switch_lang_short')"/></button>
            <button class="hv-icon-btn" type="button" t-on-click="() => props.onTheme()" t-att-aria-label="t('prefs.theme')" t-att-title="t('prefs.theme')">
                <Icon name="prefs.theme === 'dark' ? 'sun' : 'moon'"/></button>
            <div class="hv-menu-wrap">
                <button class="hv-icon-btn" type="button" t-on-click="() => this.state.notif = !this.state.notif" t-att-aria-label="t('notif.title')"
                    t-att-aria-expanded="state.notif ? 'true' : 'false'"><Icon name="'bell'"/><span t-if="props.notifications.length" class="hv-dot-count hv-num" t-esc="props.notifications.length"/></button>
                <NotificationPanel t-if="state.notif" items="props.notifications" onClose="() => this.state.notif = false"/>
            </div>
            <a class="hv-avatar" t-att-href="env.router.href('/settings')" t-att-title="userName" t-att-aria-label="t('nav.settings')"><span t-esc="initials"/></a>
        </div>
    </header>`;
    static components = { Icon, GlobalSearch, NotificationPanel };
    static props = { lang: { type: String, optional: true }, onMenu: Function, onLang: Function, onTheme: Function, onQuick: Function, notifications: Array, user: Object, isMobile: Boolean, menuOpen: Boolean };
    setup() { this.t = t; this.state = useState({ notif: false }); this.prefs = useState(this.env.prefs); }
    get userName() { return L(this.props.user.name); }
    get initials() { return this.userName.replace(/^(م\.|Eng\.)\s*/, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join(""); }
}

export class BottomNav extends Component {
    static template = xml`<nav class="hv-bottomnav" t-att-aria-label="t('nav.quick')">
        <a t-foreach="items" t-as="it" t-key="it.id" t-att-href="env.router.href(it.path)" t-att-class="it.id === active ? 'is-active' : ''"
            t-att-aria-current="it.id === active ? 'page' : undefined">
            <Icon name="it.icon" size="20"/><span t-esc="t('nav.' + it.id)"/>
        </a>
        <button type="button" t-on-click="() => props.onMenu()"><Icon name="'menu'" size="20"/><span t-esc="t('nav.more')"/></button>
    </nav>`;
    static components = { Icon };
    static props = { path: String, onMenu: Function, lang: { type: String, optional: true } };
    setup() { this.t = t; }
    get items() { return [{ id: "overview", path: "/", icon: "home" }, { id: "projects", path: "/projects", icon: "building" }, { id: "finance", path: "/finance", icon: "shield" }, { id: "alerts", path: "/alerts", icon: "alert" }]; }
    get active() { return activeNavId(this.props.path); }
}
