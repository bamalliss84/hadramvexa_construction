/** @odoo-module */
import { Component, xml, useState } from "@odoo/owl";
import { PageHeader, KpiCard, StatusBadge, DataTable, SkeletonLoader, ErrorState, Icon, Tabs, ProgressBar, Segmented } from "../components/index";
import { t, L } from "../core/i18n";
import { money, num, pct } from "../core/format";
import { useLoader, useUnsavedGuard } from "../core/hooks";

export class AccountingConfigPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('acfg.title')" subtitle="t('acfg.subtitle')" crumbs="[{ label: t('nav.section.setup') }, { label: t('acfg.title') }]">
            <t t-set-slot="actions">
                <button class="hv-btn hv-btn--primary" type="button" t-att-disabled="!state.dirty or state.saving" t-on-click="save"><Icon name="'check'" size="16"/><span t-esc="t('common.save')"/></button>
            </t>
        </PageHeader>
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard label="t('acfg.completeness')" value="pct(completeness)" progress="completeness" barTone="completeness lt 100 ? 'warning' : 'success'" formula="t('formula.config_complete')"/>
                <KpiCard label="t('acfg.mapped')" value="num(checks.filter(c => c.state === 'done').length) + ' / ' + num(checks.length)"/>
                <KpiCard label="t('acfg.missing')" value="num(checks.filter(c => c.state === 'blocked').length)" tone="checks.some(c => c.state === 'blocked') ? 'danger' : undefined"/>
                <KpiCard label="t('acfg.overrides')" value="num(load.data.overrides.length)" sub="t('acfg.overrides_sub')"/>
            </div>
            <div class="hv-note-bar"><Icon name="'info'" size="16"/><span t-esc="t('acfg.no_hardcode')"/></div>
            <Tabs tabs="tabs" active="state.tab" onChange="(id) => this.state.tab = id"/>
            <section t-if="state.tab === 'mapping'" class="hv-card">
                <div class="hv-mapping">
                    <div t-foreach="state.mapping" t-as="m" t-key="m.key" t-att-class="'hv-mapping__row hv-tone-' + rowTone(m.key)">
                        <div class="hv-mapping__label">
                            <b t-esc="t('map.' + m.key)"/>
                            <small t-esc="t('acfg.expected_type', { type: t('acctype.' + m.expected) })"/>
                        </div>
                        <div class="hv-select hv-select--block">
                            <select class="hv-input" t-att-aria-label="t('map.' + m.key)" t-on-change="(ev) => this.setAccount(m, ev.target.value)">
                                <option value="" t-esc="t('acfg.not_mapped')"/>
                                <option t-foreach="load.data.accounts" t-as="a" t-key="a.id" t-att-value="a.id" t-att-selected="a.id === m.account" t-esc="a.id + ' — ' + L(a.name)"/>
                            </select><Icon name="'chevronDown'" size="14"/>
                        </div>
                        <StatusBadge status="checkOf(m.key).state" label="checkLabel(m.key)"/>
                    </div>
                </div>
            </section>
            <section t-if="state.tab === 'policies'" class="hv-card">
                <div class="hv-form__grid">
                    <label t-foreach="Object.keys(state.policies)" t-as="k" t-key="k" class="hv-field">
                        <span class="hv-field__label" t-esc="t('policy_name.' + k)"/>
                        <div class="hv-select hv-select--block">
                            <select class="hv-input" t-on-change="(ev) => this.setPolicy(k, ev.target.value)">
                                <option t-foreach="load.data.policyOptions[k]" t-as="o" t-key="o" t-att-value="o" t-att-selected="o === state.policies[k]" t-esc="t('policy.' + o)"/>
                            </select><Icon name="'chevronDown'" size="14"/>
                        </div>
                    </label>
                </div>
                <p class="hv-note"><Icon name="'alert'" size="14"/><t t-esc="t('acfg.policy_note')"/></p>
            </section>
            <section t-if="state.tab === 'journals'" class="hv-card">
                <div class="hv-form__grid">
                    <label t-foreach="Object.keys(state.journals)" t-as="k" t-key="k" class="hv-field">
                        <span class="hv-field__label" t-esc="t('journal.' + k)"/>
                        <input class="hv-input" t-att-value="state.journals[k]" t-on-input="(ev) => this.setJournal(k, ev.target.value)"/>
                    </label>
                </div>
            </section>
            <section t-if="state.tab === 'preview'" class="hv-card">
                <div class="hv-toolbar">
                    <label class="hv-select"><span class="hv-sr-only" t-esc="t('acfg.event')"/>
                        <select t-on-change="(ev) => this.preview(ev.target.value)">
                            <option t-foreach="events" t-as="e" t-key="e" t-att-value="e" t-att-selected="e === state.event" t-esc="t('event.' + e)"/>
                        </select><Icon name="'chevronDown'" size="14"/></label>
                    <span class="hv-muted hv-small" t-esc="t('acfg.preview_note')"/>
                </div>
                <SkeletonLoader t-if="!state.previewData" rows="3"/>
                <t t-else="">
                    <table class="hv-table hv-table--mini hv-entry">
                        <thead><tr><th t-esc="t('acfg.role')"/><th t-esc="t('fcc.account')"/><th class="is-num" t-esc="t('fcc.debit')"/><th class="is-num" t-esc="t('fcc.credit')"/></tr></thead>
                        <tbody><tr t-foreach="state.previewData.lines" t-as="l" t-key="l_index" t-att-class="l.account ? '' : 'is-attention'">
                            <td t-esc="t('map.' + l.key)"/><td><t t-if="l.account"><span class="hv-code" t-esc="l.account"/> <t t-esc="L(l.accountName)"/></t><span t-else="" class="hv-text-danger" t-esc="t('acfg.not_mapped')"/></td>
                            <td class="is-num hv-num" t-esc="l.debit ? money(l.debit) : ''"/><td class="is-num hv-num" t-esc="l.credit ? money(l.credit) : ''"/></tr></tbody>
                        <tfoot><tr><td colspan="2"><b t-esc="t('common.total')"/></td><td class="is-num hv-num"><b t-esc="money(state.previewData.totalDebit)"/></td><td class="is-num hv-num"><b t-esc="money(state.previewData.totalCredit)"/></td></tr></tfoot>
                    </table>
                    <ul class="hv-checks">
                        <li t-foreach="state.previewData.checks" t-as="c" t-key="c.id" t-att-class="c.ok ? 'is-ok' : 'is-bad'"><Icon name="c.ok ? 'check' : 'alert'" size="14"/><t t-esc="t('check.' + c.id)"/></li>
                    </ul>
                </t>
            </section>
        </t>
    </div>`;
    static components = { PageHeader, KpiCard, StatusBadge, SkeletonLoader, ErrorState, Icon, Tabs };
    static props = { route: { type: Object, optional: true } };
    setup() {
        Object.assign(this, { t, L, pct, num, Object });
        this.state = useState({ tab: "mapping", mapping: [], policies: {}, journals: {}, dirty: false, saving: false, event: "client_invoice", previewData: null, checks: [] });
        useUnsavedGuard(() => this.state.dirty);
        this.events = ["customer_advance", "client_invoice", "material_consumption", "labor_cost", "equipment_rent", "subcontract_advance", "fx_vendor_bill"];
        this.load = useLoader(async (api) => {
            const d = await api.accountingConfig();
            Object.assign(this.state, { mapping: structuredClone(d.mapping), policies: { ...d.policies }, journals: { ...d.journals }, checks: d.checks });
            this.preview(this.state.event);
            return d;
        });
    }
    get tabs() { return ["mapping", "policies", "journals", "preview"].map((id) => ({ id, label: t(`acfg.tab.${id}`) })); }
    get checks() { return this.localChecks(); }
    localChecks() {
        const accounts = this.load.data.accounts;
        return this.state.mapping.map((m) => {
            const a = accounts.find((x) => x.id === m.account);
            if (!m.account) return { key: m.key, state: "blocked", issue: "unmapped" };
            if (a.type !== m.expected && !(m.expected.startsWith("expense") && a.type.startsWith("expense"))) return { key: m.key, state: "pending", issue: "type_mismatch" };
            return { key: m.key, state: "done", issue: null };
        });
    }
    get completeness() { const c = this.checks; return Math.round((c.filter((x) => x.state === "done").length / c.length) * 100); }
    checkOf(k) { return this.checks.find((c) => c.key === k); }
    checkLabel(k) { const c = this.checkOf(k); return c.issue ? t(`acfg.issue.${c.issue}`) : t("acfg.valid"); }
    rowTone(k) { const s = this.checkOf(k).state; return s === "blocked" ? "danger" : s === "pending" ? "warning" : "none"; }
    setAccount(m, v) { m.account = v || null; this.state.dirty = true; }
    setPolicy(k, v) { this.state.policies[k] = v; this.state.dirty = true; }
    setJournal(k, v) { this.state.journals[k] = v; this.state.dirty = true; }
    money(v) { return money(v, { digits: 2, showCode: false }); }
    async preview(e) { this.state.event = e; this.state.previewData = null; this.state.previewData = await this.env.api.previewEntry(e); }
    async save() {
        this.state.saving = true;
        try {
            await this.env.api.saveAccountingConfig({ mapping: this.state.mapping, policies: this.state.policies, journals: this.state.journals });
            this.state.dirty = false;
            this.env.ui.toast(t("acfg.saved"));
            this.preview(this.state.event);
        } catch (e) { this.env.ui.toast(e.message, "error"); }
        finally { this.state.saving = false; }
    }
}

export class LifecyclePage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('lc.title')" subtitle="t('lc.subtitle')" crumbs="[{ label: t('nav.section.setup') }, { label: t('lc.title') }]"/>
        <SkeletonLoader t-if="load.loading and !load.data" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <div class="hv-note-bar"><Icon name="'info'" size="16"/><span t-esc="t('lc.note')"/></div>
            <div class="hv-card"><DataTable columns="columns" rows="load.data" rowKey="'account'" pageSize="20"/></div>
        </t>
    </div>`;
    static components = { PageHeader, DataTable, SkeletonLoader, ErrorState, Icon };
    static props = { route: { type: Object, optional: true } };
    setup() {
        this.t = t;
        this.load = useLoader((api) => api.lifecycle());
        this.columns = [
            { key: "account", label: t("fcc.account"), primary: true, sub: (r) => L(r.name) },
            { key: "reason", label: t("lc.reason"), value: (r) => t(`reason.${r.kind}`), hideMobile: true },
            { key: "origin", label: t("lc.origin"), value: (r) => t(`event.${r.origin}`) },
            { key: "debit", label: t("fcc.debit"), value: (r) => `${r.debit} ${L(r.debitName)}`, hideMobile: true },
            { key: "credit", label: t("fcc.credit"), value: (r) => `${r.credit} ${L(r.creditName)}`, hideMobile: true },
            { key: "settleEvent", label: t("lc.settle_event"), value: (r) => t(`lc.event.${r.settleEvent}`) },
            { key: "timing", label: t("lc.timing"), value: (r) => t(`lc.timing.${r.timing}`), hideMobile: true },
            { key: "closing", label: t("lc.closing_condition"), value: (r) => t(`lc.closing.${r.closing}`), hideMobile: true },
            { key: "responsible", label: t("balance.responsible"), value: (r) => t(`role.${r.responsible}`), hideMobile: true },
            { key: "clearing", label: t("lc.nature"), type: "status", value: (r) => (r.clearing ? "due_soon" : "open"), statusLabel: (r) => (r.clearing ? t("lc.clearing_yes") : t("lc.clearing_no")) },
            { key: "exception", label: t("lc.exception"), value: (r) => (r.exception ? t("common.yes") : t("common.no")), hideMobile: true },
        ];
    }
}

export class PermissionsPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('perm.title')" subtitle="t('perm.subtitle')" crumbs="[{ label: t('nav.section.setup') }, { label: t('perm.title') }]">
            <t t-set-slot="actions"><button class="hv-btn hv-btn--primary" type="button" t-att-disabled="!state.dirty" t-on-click="save"><Icon name="'check'" size="16"/><span t-esc="t('common.save')"/></button></t>
        </PageHeader>
        <SkeletonLoader t-if="load.loading and !load.data" rows="10"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <div class="hv-note-bar"><Icon name="'shield'" size="16"/><span t-esc="t('perm.server_note')"/></div>
            <div class="hv-toolbar">
                <label class="hv-select"><span class="hv-sr-only" t-esc="t('perm.role')"/>
                    <select t-on-change="(ev) => this.state.role = ev.target.value">
                        <option t-foreach="load.data.roles" t-as="r" t-key="r" t-att-value="r" t-att-selected="r === state.role" t-esc="t('role.' + r)"/>
                    </select><Icon name="'chevronDown'" size="14"/></label>
                <span class="hv-muted hv-small" t-esc="t('perm.count', { n: state.matrix[state.role].length, total: total })"/>
            </div>
            <div class="hv-perm-grid">
                <section t-foreach="Object.keys(load.data.groups)" t-as="g" t-key="g" class="hv-card hv-perm-group">
                    <header class="hv-row-between"><h3 class="hv-card__title" t-esc="t('permgroup.' + g)"/>
                        <button type="button" class="hv-link-btn" t-on-click="() => this.toggleGroup(g)" t-esc="allIn(g) ? t('perm.none') : t('perm.all')"/></header>
                    <label t-foreach="load.data.groups[g]" t-as="p" t-key="p" class="hv-check">
                        <input type="checkbox" t-att-checked="has(p)" t-on-change="() => this.toggle(p)"/><span t-esc="t('perm.' + p)"/>
                    </label>
                </section>
            </div>
        </t>
    </div>`;
    static components = { PageHeader, SkeletonLoader, ErrorState, Icon };
    static props = { route: { type: Object, optional: true } };
    setup() {
        Object.assign(this, { t, Object });
        this.state = useState({ role: "project_manager", matrix: {}, dirty: false });
        useUnsavedGuard(() => this.state.dirty);
        this.load = useLoader(async (api) => { const d = await api.permissionsMatrix(); this.state.matrix = structuredClone(d.matrix); return d; });
    }
    get total() { return Object.values(this.load.data.groups).flat().length; }
    has(p) { return this.state.matrix[this.state.role].includes(p); }
    toggle(p) {
        const list = this.state.matrix[this.state.role];
        const i = list.indexOf(p);
        if (i >= 0) list.splice(i, 1); else list.push(p);
        this.state.dirty = true;
    }
    allIn(g) { return this.load.data.groups[g].every((p) => this.has(p)); }
    toggleGroup(g) {
        const all = this.allIn(g);
        const set = new Set(this.state.matrix[this.state.role]);
        for (const p of this.load.data.groups[g]) all ? set.delete(p) : set.add(p);
        this.state.matrix[this.state.role] = [...set];
        this.state.dirty = true;
    }
    async save() {
        try { await this.env.api.savePermissions(this.state.matrix); this.state.dirty = false; this.env.ui.toast(t("perm.saved")); }
        catch (e) { this.env.ui.toast(e.message, "error"); }
    }
}

export class SettingsPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('prefs.title')" subtitle="t('prefs.subtitle')"/>
        <div class="hv-grid hv-grid--2">
            <section class="hv-card hv-stack">
                <h3 class="hv-card__title" t-esc="t('prefs.display')"/>
                <div class="hv-pref-row"><span t-esc="t('prefs.language')"/><Segmented options="langs" value="prefs.lang" onChange="(v) => props.onLang(v)"/></div>
                <div class="hv-pref-row"><span t-esc="t('prefs.theme')"/><Segmented options="themes" value="prefs.theme" onChange="(v) => this.prefs.theme = v"/></div>
                <div class="hv-pref-row"><span t-esc="t('prefs.hijri')"/>
                    <label class="hv-switch"><input type="checkbox" t-att-checked="prefs.hijri" t-on-change="(ev) => this.prefs.hijri = ev.target.checked"/><span/></label></div>
                <p class="hv-note"><Icon name="'info'" size="14"/><t t-esc="t('prefs.hijri_note')"/></p>
            </section>
            <section class="hv-card hv-stack">
                <h3 class="hv-card__title" t-esc="t('prefs.demo_role')"/>
                <p class="hv-muted" t-esc="t('prefs.demo_role_note')"/>
                <label class="hv-select hv-select--block"><span class="hv-sr-only" t-esc="t('perm.role')"/>
                    <select class="hv-input" t-on-change="(ev) => props.onRole(ev.target.value)">
                        <option t-foreach="env.session.roles" t-as="r" t-key="r" t-att-value="r" t-att-selected="r === env.session.role" t-esc="t('role.' + r)"/>
                    </select><Icon name="'chevronDown'" size="14"/></label>
                <h3 class="hv-card__title" t-esc="t('prefs.favorites')"/>
                <ul class="hv-linklist">
                    <li t-if="!prefs.favorites.length" class="hv-muted" t-esc="t('prefs.no_favorites')"/>
                    <li t-foreach="prefs.favorites" t-as="f" t-key="f.path"><a class="hv-link" t-att-href="env.router.href(f.path)"><Icon name="'star'" size="14"/> <t t-esc="L(f.label)"/></a></li>
                </ul>
                <button class="hv-btn hv-btn--danger-ghost" type="button" t-on-click="resetDemo"><Icon name="'refresh'" size="16"/><t t-esc="t('prefs.reset_demo')"/></button>
            </section>
            <section class="hv-card hv-stack">
                <h3 class="hv-card__title" t-esc="t('prefs.shortcuts')"/>
                <ul class="hv-shortcuts">
                    <li><kbd class="hv-kbd">Ctrl K</kbd><span t-esc="t('search.placeholder')"/></li>
                    <li><kbd class="hv-kbd">Esc</kbd><span t-esc="t('prefs.sc_close')"/></li>
                    <li><kbd class="hv-kbd">← →</kbd><span t-esc="t('prefs.sc_tabs')"/></li>
                </ul>
            </section>
        </div>
    </div>`;
    static components = { PageHeader, Segmented, Icon };
    static props = { route: { type: Object, optional: true }, onLang: Function, onRole: Function };
    setup() {
        Object.assign(this, { t, L });
        this.prefs = useState(this.env.prefs);
        this.langs = [{ id: "ar", label: "العربية" }, { id: "en", label: "English" }];
        this.themes = [{ id: "light", label: t("prefs.light"), icon: "sun" }, { id: "dark", label: t("prefs.dark"), icon: "moon" }];
    }
    async resetDemo() {
        if (!(await this.env.ui.confirm({ title: t("prefs.reset_demo"), body: t("prefs.reset_confirm"), danger: true }))) return;
        this.env.api.reset();
        this.env.ui.toast(t("prefs.reset_done"));
        this.env.router.navigate("/");
    }
}
