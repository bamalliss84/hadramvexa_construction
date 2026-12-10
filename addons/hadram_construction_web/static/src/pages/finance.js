/** @odoo-module */
// Financial Control Center: portfolio dashboard, project accounts, account analysis,
// balance item lifecycle, journal entry viewer and alert handling.
import { Component, xml, useState } from "@odoo/owl";
import {
    PageHeader, KpiCard, StatusBadge, DataTable, FilterBar, Segmented, SkeletonLoader, ErrorState, EmptyState, Modal, Timeline,
    SettlementProgress, Icon, ChartPanel, HBarChart, StackedBar, DonutChart, ExportMenu,
} from "../components/index";
import { t, L } from "../core/i18n";
import { compact, money, pct, num, date } from "../core/format";
import { useLoader, usePageFilters } from "../core/hooks";

/** Journal entry viewer (opened from any timeline, table or balance item). */
export class MoveModal extends Component {
    static template = xml`<Modal title="t('move.title')" onClose="props.onClose" size="'lg'">
        <SkeletonLoader t-if="load.loading" rows="4"/>
        <ErrorState t-elif="load.error" message="load.error"/>
        <t t-else="">
            <t t-set="m" t-value="load.data"/>
            <dl class="hv-deflist hv-deflist--grid">
                <div><dt t-esc="t('move.ref')"/><dd class="hv-code" t-esc="m.ref"/></div>
                <div><dt t-esc="t('field.date')"/><dd class="hv-num" t-esc="d(m.date)"/></div>
                <div><dt t-esc="t('move.journal')"/><dd t-esc="m.journal"/></div>
                <div><dt t-esc="t('field.status')"/><dd><StatusBadge status="m.state"/></dd></div>
                <div><dt t-esc="t('field.project')"/><dd t-esc="m.project ? m.project.code + ' — ' + L(m.project.name) : t('fcc.no_project')"/></div>
                <div><dt t-esc="t('move.source')"/><dd t-esc="m.sourceRef ? m.sourceRef + ' — ' + L(m.sourceLabel) : t('fcc.no_source')"/></div>
                <div><dt t-esc="t('move.event')"/><dd class="hv-code" t-esc="m.eventId ? 'EV-' + m.eventId : '—'"/></div>
            </dl>
            <table class="hv-table hv-table--mini hv-entry">
                <thead><tr><th t-esc="t('fcc.account')"/><th t-esc="t('move.partner')"/><th class="is-num" t-esc="t('fcc.debit')"/><th class="is-num" t-esc="t('fcc.credit')"/></tr></thead>
                <tbody><tr t-foreach="m.lines" t-as="l" t-key="l.id">
                    <td><span class="hv-code" t-esc="l.account"/> <t t-esc="L(l.accountName)"/></td><td t-esc="l.partnerName ? L(l.partnerName) : ''"/>
                    <td class="is-num hv-num" t-esc="l.debit ? money(l.debit) : ''"/><td class="is-num hv-num" t-esc="l.credit ? money(l.credit) : ''"/>
                </tr></tbody>
                <tfoot><tr><td colspan="2"><strong t-esc="t('common.total')"/></td><td class="is-num hv-num"><b t-esc="money(m.totalDebit)"/></td><td class="is-num hv-num"><b t-esc="money(m.totalCredit)"/></td></tr></tfoot>
            </table>
            <p t-att-class="'hv-note ' + (Math.abs(m.totalDebit - m.totalCredit) lt 0.01 ? 'hv-text-success' : 'hv-text-danger')">
                <Icon name="'check'" size="14"/><t t-esc="Math.abs(m.totalDebit - m.totalCredit) lt 0.01 ? t('move.balanced') : t('move.unbalanced')"/></p>
        </t>
    </Modal>`;
    static components = { Modal, SkeletonLoader, ErrorState, StatusBadge, Icon };
    static props = { moveId: Number, onClose: Function };
    setup() { Object.assign(this, { t, L, Math }); this.load = useLoader((api) => api.move(this.props.moveId)); }
    money(v) { return money(v, { digits: 2, showCode: false }); }
    d(v) { return date(v); }
}

export function balanceColumns({ project = true } = {}) {
    return [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => `${r.account} · ${L(r.accountName)}` },
        ...(project ? [{ key: "projectCode", label: t("field.project"), value: (r) => r.projectCode || t("fcc.no_project"), hideMobile: true }] : []),
        { key: "kind", label: t("field.type"), value: (r) => t(`kind.${r.kind}`), hideMobile: true },
        { key: "amount", label: t("balance.original"), type: "money" },
        { key: "settled", label: t("balance.settled"), type: "money", hideMobile: true },
        { key: "remaining", label: t("balance.remaining"), type: "money" },
        { key: "dueDate", label: t("balance.due_date"), type: "date", hideMobile: true },
        { key: "ageDays", label: t("balance.age"), type: "num", hideMobile: true },
        { key: "responsible", label: t("balance.responsible"), value: (r) => (r.responsible ? L(r.responsible) : t("balance.unassigned")), hideMobile: true },
        { key: "status", label: t("field.status"), type: "status" },
    ];
}

const BUCKETS = ["b0", "b1", "b2", "b3", "b4"];

export class FinancePage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('fcc.title')" subtitle="t('fcc.subtitle')" crumbs="[{ label: t('nav.overview'), path: '/' }, { label: t('fcc.title') }]">
            <t t-set-slot="actions"><a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/alerts')"><Icon name="'alert'" size="16"/><span t-esc="t('nav.alerts')"/></a></t>
        </PageHeader>
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="d" t-value="load.data"/>
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard label="t('fcc.open_abs')" value="c(d.kpis.openAbs)" sub="t('kpi.items_x', { n: d.kpis.itemCount })" formula="t('formula.open_abs')" icon="'layers'"/>
                <KpiCard label="t('fcc.open_debit')" value="c(d.kpis.openDebit)" formula="t('formula.open_debit')"/>
                <KpiCard label="t('fcc.open_credit')" value="c(d.kpis.openCredit)" formula="t('formula.open_credit')"/>
                <KpiCard label="t('fcc.net')" value="c(d.kpis.openDebit - d.kpis.openCredit)" formula="t('formula.net_vs_abs')"/>
            </div>
            <div class="hv-grid hv-grid--kpi6">
                <KpiCard label="t('fcc.normal')" value="c(d.kpis.normal)" tone="'success'" formula="t('formula.normal')" onClick="() => this.filterStatus('')"/>
                <KpiCard label="t('fcc.overdue')" value="c(d.kpis.overdue)" tone="d.kpis.overdue ? 'danger' : undefined" formula="t('formula.overdue')" onClick="() => this.filterStatus('overdue')"/>
                <KpiCard label="t('fcc.unexplained')" value="c(d.kpis.unexplained)" tone="d.kpis.unexplained ? 'danger' : undefined" formula="t('formula.unexplained')" onClick="() => this.filterStatus('missing_source')"/>
                <KpiCard label="t('fcc.needs_matching')" value="n(d.kpis.needsMatching)" tone="d.kpis.needsMatching ? 'warning' : undefined" onClick="() => this.filterStatus('unmatched')"/>
                <KpiCard label="t('fcc.not_ready_close')" value="n(d.kpis.notReadyToClose)" onClick="() => env.router.navigate('/closing')"/>
                <KpiCard label="t('fcc.differences')" value="n(d.kpis.differences)" sub="t('fcc.diff_sub', { a: d.kpis.opsWithoutEntry, b: d.kpis.entriesWithoutSource })" tone="d.kpis.differences ? 'danger' : undefined" formula="t('formula.differences')" onClick="() => env.router.navigate('/alerts')"/>
            </div>
            <section class="hv-grid hv-grid--charts">
                <ChartPanel title="t('fcc.by_project')"><HBarChart items="byProject(d)"/></ChartPanel>
                <ChartPanel title="t('fcc.by_account')"><HBarChart items="byAccount(d)"/></ChartPanel>
                <ChartPanel title="t('chart.aging')" subtitle="state.basis === 'origin' ? t('chart.aging_basis_origin') : t('chart.aging_basis_due')">
                    <Segmented options="basisOptions" value="state.basis" onChange="(v) => this.state.basis = v"/>
                    <StackedBar items="agingItems(state.basis === 'origin' ? d.aging : d.agingDue)"/>
                </ChartPanel>
                <ChartPanel title="t('fcc.by_kind')"><DonutChart kind="'money'" items="byKind(d)" centerLabel="t('fcc.open_abs')"/></ChartPanel>
                <ChartPanel title="t('fcc.by_due')"><HBarChart items="byDue(d)"/></ChartPanel>
                <ChartPanel title="t('fcc.by_responsible')"><HBarChart items="byResponsible(d)"/></ChartPanel>
            </section>
            <section class="hv-section">
                <div class="hv-section__head"><h2 class="hv-section-title" t-esc="t('fcc.open_items')"/></div>
                <FilterBar filters="filterDefs(d)" values="filters.state" onFilter.bind="setFilter" onReset.bind="reset" search="filters.state.search" onSearch.bind="setSearch" placeholder="t('fcc.search')">
                    <ExportMenu columns="columns" rows="rows(d)" filename="'open-balances'"/>
                </FilterBar>
                <div class="hv-card"><DataTable columns="columns" rows="rows(d)" onRowClick="(r) => env.router.navigate('/balance/' + r.id)" pageSize="12" rowClass="rowClass"/></div>
            </section>
        </t>
    </div>`;
    static components = { PageHeader, KpiCard, DataTable, FilterBar, Segmented, SkeletonLoader, ErrorState, Icon, ChartPanel, HBarChart, StackedBar, DonutChart, ExportMenu };
    static props = { route: { type: Object, optional: true } };
    setup() {
        Object.assign(this, { t, L });
        this.state = useState({ basis: "origin" });
        this.load = useLoader((api) => api.financePortfolio());
        this.filters = usePageFilters("fcc", { search: "", status: "", account: "", project: "" });
        this.columns = balanceColumns();
        this.basisOptions = [{ id: "origin", label: t("chart.by_origin") }, { id: "due", label: t("chart.by_due_date") }];
        this.rowClass = (r) => (["overdue", "missing_source", "missing_project", "unmatched"].includes(r.status) ? "is-attention" : "");
    }
    c(v) { return compact(v); }
    n(v) { return num(v); }
    byProject(d) { return d.byProject.map((x) => ({ label: `${x.code} · ${L(x.name)}`, value: x.value, path: x.id ? `/finance/projects/${x.id}` : null, sub: t("kpi.items_x", { n: x.count }), tone: x.id ? undefined : "danger" })); }
    byAccount(d) { return d.byAccount.map((x) => ({ label: `${x.account} · ${L(x.name)}`, value: x.value, sub: t("kpi.items_x", { n: x.count }) })); }
    byKind(d) { return d.byKind.slice(0, 4).concat(d.byKind.length > 4 ? [{ kind: "other", value: d.byKind.slice(4).reduce((a, b) => a + b.value, 0) }] : []).map((x) => ({ label: t(`kind.${x.kind}`), value: x.value })); }
    byDue(d) { return d.dueTimeline.map((x) => ({ label: t(`due.${x.key}`), value: x.value, sub: t("kpi.items_x", { n: x.count }), tone: x.key === "overdue" ? "danger" : undefined })); }
    byResponsible(d) { return d.byResponsible.map((x) => ({ label: x.user ? L(x.user) : t("balance.unassigned"), value: x.value, sub: t("kpi.items_x", { n: x.count }), tone: x.user ? undefined : "warning" })); }
    agingItems(a) { return a.map((b, i) => ({ label: t(`aging.${BUCKETS[i]}`), value: b.value, count: b.count })); }
    filterDefs(d) {
        const uniq = (arr) => [...new Map(arr.map((x) => [x.value, x])).values()];
        return [
            { key: "status", label: t("field.status"), options: uniq(d.items.map((r) => ({ value: r.status, label: t(`status.${r.status}`) }))) },
            { key: "account", label: t("fcc.account"), options: uniq(d.items.map((r) => ({ value: r.account, label: `${r.account} ${L(r.accountName)}` }))).sort((a, b) => a.value.localeCompare(b.value)) },
            { key: "project", label: t("field.project"), options: uniq(d.items.map((r) => ({ value: String(r.projectId ?? "none"), label: r.projectCode || t("fcc.no_project") }))) },
        ];
    }
    rows(d) {
        const f = this.filters.state, q = (f.search || "").toLowerCase();
        return d.items.filter((r) => (!f.status || r.status === f.status) && (!f.account || r.account === f.account) && (!f.project || String(r.projectId ?? "none") === f.project)
            && (!q || [r.ref, r.sourceRef, r.projectCode, L(r.accountName)].some((v) => v && v.toLowerCase().includes(q))));
    }
    filterStatus(s) { this.filters.state.status = s; this.filters.save(); }
    setFilter(k, v) { this.filters.state[k] = v; this.filters.save(); }
    setSearch(v) { this.filters.state.search = v; this.filters.save(); }
    reset() { Object.assign(this.filters.state, { search: "", status: "", account: "", project: "" }); this.filters.save(); }
}

const GROUPS = ["all", "revenue", "cost", "asset", "liability", "clearing", "to_settle", "settled"];

export class ProjectFinancePanel extends Component {
    static template = xml`<div class="hv-stack">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="d" t-value="load.data"/>
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard label="t('fcc.open_abs')" value="c(d.kpis.openAbs)" formula="t('formula.open_abs')"/>
                <KpiCard label="t('fcc.open_debit')" value="c(d.kpis.openDebit)"/>
                <KpiCard label="t('fcc.open_credit')" value="c(d.kpis.openCredit)"/>
                <KpiCard label="t('fcc.overdue_items')" value="n(d.kpis.overdue)" tone="d.kpis.overdue ? 'danger' : undefined" sub="t('fcc.diff_count', { n: d.kpis.differences })"/>
            </div>
            <div t-if="d.events.length" class="hv-alert hv-tone-danger" role="alert">
                <Icon name="'alert'" size="16"/>
                <div><b t-esc="t('fcc.event_issues', { n: d.events.length })"/>
                    <ul><li t-foreach="d.events" t-as="e" t-key="e.id"><span class="hv-code" t-esc="e.sourceRef"/> — <t t-esc="L(e.sourceLabel)"/>: <StatusBadge status="e.state"/> <t t-if="e.error" t-esc="L(e.error)"/></li></ul>
                </div>
            </div>
            <section class="hv-card">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('fcc.project_accounts')"/>
                    <ExportMenu columns="columns" rows="accounts(d)" filename="'accounts-' + d.project.code"/></header>
                <div class="hv-chips-row" role="tablist">
                    <button t-foreach="groups" t-as="g" t-key="g" type="button" role="tab" t-att-aria-selected="state.group === g ? 'true' : 'false'"
                        t-att-class="'hv-filter-chip' + (state.group === g ? ' is-active' : '')" t-on-click="() => this.state.group = g">
                        <t t-esc="t('fcc.group.' + g)"/><span class="hv-num" t-esc="count(d, g)"/></button>
                </div>
                <DataTable columns="columns" rows="accounts(d)" rowKey="'code'" onRowClick="(r) => env.router.navigate('/finance/projects/' + d.project.id + '/accounts/' + r.code)" pageSize="25" rowClass="rowClass"/>
                <p class="hv-note"><Icon name="'info'" size="14"/><t t-esc="t('fcc.net_zero_note')"/></p>
            </section>
            <section class="hv-card" t-if="!props.embedded">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('fcc.open_items')"/></header>
                <DataTable columns="biCols" rows="d.items.filter(i => i.remaining > 0.005)" onRowClick="(r) => env.router.navigate('/balance/' + r.id)"/>
            </section>
        </t>
    </div>`;
    static components = { KpiCard, StatusBadge, DataTable, SkeletonLoader, ErrorState, Icon, ExportMenu };
    static props = { projectId: Number, embedded: { type: Boolean, optional: true } };
    setup() {
        Object.assign(this, { t, L, groups: GROUPS });
        this.state = useState({ group: "all" });
        this.load = useLoader((api) => api.projectFinance(this.props.projectId));
        this.biCols = balanceColumns({ project: false });
        this.rowClass = (r) => (["overdue", "unmatched", "missing_source"].includes(r.status) || r.netZeroUnmatched ? "is-attention" : "");
        this.columns = [
            { key: "code", label: t("fcc.account_code"), primary: true, sub: (r) => L(r.name) },
            { key: "debit", label: t("fcc.debit"), type: "money", hideMobile: true }, { key: "credit", label: t("fcc.credit"), type: "money", hideMobile: true },
            { key: "net", label: t("fcc.net_balance"), type: "money" },
            { key: "openDebit", label: t("fcc.open_debit"), type: "money", hideMobile: true }, { key: "openCredit", label: t("fcc.open_credit"), type: "money", hideMobile: true },
            { key: "settled", label: t("balance.settled"), type: "money", hideMobile: true }, { key: "openCount", label: t("fcc.open_count"), type: "num" },
            { key: "oldest", label: t("fcc.oldest"), type: "date", hideMobile: true }, { key: "nextDue", label: t("balance.due_date"), type: "date", hideMobile: true },
            { key: "status", label: t("field.status"), type: "status", statusLabel: (r) => (r.status === "na" ? t("fcc.not_tracked") : r.netZeroUnmatched ? t("fcc.net_zero_unmatched") : t(`status.${r.status}`)) },
            { key: "action", label: t("fcc.required_action"), value: (r) => this.action(r), hideMobile: true, sortable: false },
        ];
    }
    c(v) { return compact(v); }
    n(v) { return num(v); }
    match(r, g) {
        switch (g) {
            case "all": return true;
            case "clearing": return r.clearing;
            case "to_settle": return r.openCount > 0 || Math.abs(r.reconDiff) > 0.005;
            case "settled": return r.controlled && r.openCount === 0 && Math.abs(r.reconDiff) < 0.005;
            default: return r.group === g;
        }
    }
    accounts(d) { return d.accounts.filter((r) => this.match(r, this.state.group)); }
    count(d, g) { return d.accounts.filter((r) => this.match(r, g)).length; }
    action(r) {
        if (Math.abs(r.reconDiff) > 0.005) return t("fcc.action.investigate_diff");
        if (r.netZeroUnmatched) return t("fcc.action.match_items");
        if (!r.openCount) return r.controlled ? t("fcc.action.none") : "—";
        return r.lifecycle ? t(`lc.closing.${r.lifecycle.closing}`) : t("fcc.action.review");
    }
}

export class ProjectFinancePage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('fcc.project_title')" eyebrow="eyebrow"
            crumbs="[{ label: t('fcc.title'), path: '/finance' }, { label: t('fcc.project_title') }]">
            <t t-set-slot="actions"><a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/projects/' + props.route.params.id)"><Icon name="'building'" size="16"/><span t-esc="t('fcc.open_project')"/></a>
                <a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/closing/' + props.route.params.id)"><Icon name="'lock'" size="16"/><span class="hide-mobile" t-esc="t('closing.readiness')"/></a></t>
        </PageHeader>
        <ProjectFinancePanel projectId="Number(props.route.params.id)"/>
    </div>`;
    static components = { PageHeader, ProjectFinancePanel, Icon };
    static props = { route: Object };
    setup() { Object.assign(this, { t, Number }); }
    get eyebrow() { return t("fcc.project_eyebrow"); }
}

export class AccountAnalysisPage extends Component {
    static template = xml`<div class="hv-page">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="d" t-value="load.data"/>
            <PageHeader title="d.account.code + ' · ' + L(d.account.name)" eyebrow="d.project.code + ' · ' + L(d.project.name)"
                crumbs="[{ label: t('fcc.title'), path: '/finance' }, { label: L(d.project.name), path: '/finance/projects/' + d.project.id }, { label: d.account.code }]">
                <t t-set-slot="badge"><StatusBadge status="d.account.status === 'na' ? 'open' : d.account.status" label="d.account.status === 'na' ? t('fcc.not_tracked') : undefined"/></t>
            </PageHeader>
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard label="t('fcc.net_balance')" value="m(d.account.net)" formula="t('formula.net_vs_abs')"/>
                <KpiCard label="t('fcc.open_debit')" value="m(d.account.openDebit)"/>
                <KpiCard label="t('fcc.open_credit')" value="m(d.account.openCredit)"/>
                <KpiCard label="t('fcc.recon_diff')" value="m(d.account.reconDiff)" tone="Math.abs(d.account.reconDiff) > 0.005 ? 'danger' : 'success'" formula="t('formula.recon_diff')"/>
            </div>
            <div t-if="d.account.lifecycle" class="hv-card hv-lifecycle-box">
                <h3 class="hv-card__title" t-esc="t('lc.why_title')"/>
                <dl class="hv-deflist hv-deflist--grid">
                    <div><dt t-esc="t('lc.reason')"/><dd t-esc="t('reason.' + d.account.lifecycle.kind)"/></div>
                    <div><dt t-esc="t('lc.settle_event')"/><dd t-esc="t('lc.event.' + d.account.lifecycle.settleEvent)"/></div>
                    <div><dt t-esc="t('lc.timing')"/><dd t-esc="t('lc.timing.' + d.account.lifecycle.timing)"/></div>
                    <div><dt t-esc="t('lc.closing_condition')"/><dd t-esc="t('lc.closing.' + d.account.lifecycle.closing)"/></div>
                    <div><dt t-esc="t('lc.nature')"/><dd t-esc="d.account.lifecycle.clearing ? t('lc.clearing_yes') : t('lc.clearing_no')"/></div>
                </dl>
            </div>
            <div t-if="Math.abs(d.account.reconDiff) > 0.005" class="hv-alert hv-tone-danger" role="alert"><Icon name="'alert'" size="16"/><span t-esc="t('fcc.diff_explain', { v: m(Math.abs(d.account.reconDiff)) })"/></div>
            <div t-if="d.account.netZeroUnmatched" class="hv-alert hv-tone-warning" role="alert"><Icon name="'alert'" size="16"/><span t-esc="t('fcc.net_zero_explain')"/></div>
            <section class="hv-card">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('fcc.balance_items')"/></header>
                <DataTable columns="biCols" rows="d.items" onRowClick="(r) => env.router.navigate('/balance/' + r.id)" emptyText="t('fcc.no_items')"/>
            </section>
            <section class="hv-card">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('fcc.ledger_lines')"/><span class="hv-small hv-muted" t-esc="t('fcc.ledger_note')"/></header>
                <DataTable columns="lineCols" rows="d.lines" onRowClick="(r) => this.state.move = r.moveId" pageSize="12" rowClass="(r) => r.linked ? '' : 'is-attention'"/>
            </section>
            <MoveModal t-if="state.move" moveId="state.move" onClose="() => this.state.move = null"/>
        </t>
    </div>`;
    static components = { PageHeader, KpiCard, StatusBadge, DataTable, SkeletonLoader, ErrorState, Icon, MoveModal };
    static props = { route: Object };
    setup() {
        Object.assign(this, { t, L, Math });
        this.state = useState({ move: null });
        this.load = useLoader((api) => api.accountAnalysis(this.props.route.params.id, this.props.route.params.account));
        this.biCols = balanceColumns({ project: false });
        this.lineCols = [
            { key: "moveRef", label: t("move.ref"), primary: true, sub: (r) => (r.label ? L(r.label) : t("fcc.no_source")) },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "journal", label: t("move.journal"), hideMobile: true },
            { key: "debit", label: t("fcc.debit"), type: "money", digits: 2 }, { key: "credit", label: t("fcc.credit"), type: "money", digits: 2 },
            { key: "balance", label: t("fcc.running_balance"), type: "money", digits: 2, hideMobile: true },
            { key: "linked", label: t("fcc.link"), value: (r) => (r.linked ? t("fcc.linked") : r.manual ? t("fcc.manual_unlinked") : t("fcc.unlinked")), hideMobile: true },
        ];
    }
    m(v) { return money(v, { digits: 2 }); }
}

export class BalanceItemPage extends Component {
    static template = xml`<div class="hv-page">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="b" t-value="load.data"/>
            <PageHeader title="b.ref + ' · ' + t('kind.' + b.kind)" eyebrow="b.account + ' · ' + L(b.accountName)"
                crumbs="crumbs(b)">
                <t t-set-slot="badge"><StatusBadge status="b.status"/></t>
                <t t-set-slot="actions">
                    <button t-if="b.origin" class="hv-btn hv-btn--secondary" type="button" t-on-click="() => this.state.move = b.origin.id"><Icon name="'book'" size="16"/><span t-esc="t('balance.open_entry')"/></button>
                </t>
            </PageHeader>
            <div class="hv-grid hv-grid--balance">
                <section class="hv-card">
                    <h3 class="hv-card__title" t-esc="t('balance.settlement')"/>
                    <SettlementProgress original="b.amount" settled="b.settled" currency="b.currency"/>
                    <div class="hv-explain">
                        <div class="hv-explain__row"><Icon name="'info'" size="16"/><div><b t-esc="t('balance.reason')"/><p t-esc="reason(b)"/></div></div>
                        <div class="hv-explain__row"><Icon name="'target'" size="16"/><div><b t-esc="t('balance.expected_action')"/><p t-esc="expected(b)"/></div></div>
                        <div class="hv-explain__row"><Icon name="'user'" size="16"/><div><b t-esc="t('balance.responsible')"/><p t-att-class="b.responsible ? '' : 'hv-text-danger'" t-esc="b.responsible ? L(b.responsible) : t('balance.unassigned_action')"/></div></div>
                    </div>
                </section>
                <section class="hv-card">
                    <h3 class="hv-card__title" t-esc="t('balance.details')"/>
                    <dl class="hv-deflist">
                        <div><dt t-esc="t('fcc.account')"/><dd><span class="hv-code" t-esc="b.account"/> <t t-esc="L(b.accountName)"/></dd></div>
                        <div><dt t-esc="t('field.project')"/><dd><a t-if="b.project" class="hv-link" t-att-href="env.router.href('/projects/' + b.project.id)" t-esc="b.project.code + ' — ' + L(b.project.name)"/><span t-else="" class="hv-text-danger" t-esc="t('fcc.no_project')"/></dd></div>
                        <div><dt t-esc="t('field.stage')"/><dd><a t-if="b.stage" class="hv-link" t-att-href="env.router.href('/stages/' + b.stage.id)" t-esc="L(b.stage.name)"/><span t-else="">—</span></dd></div>
                        <div><dt t-esc="t('field.partner')"/><dd t-esc="b.partner ? L(b.partner) : '—'"/></div>
                        <div><dt t-esc="t('balance.source_doc')"/><dd t-att-class="b.source ? '' : 'hv-text-danger'" t-esc="b.source ? b.source.ref + ' — ' + L(b.source.label) : t('fcc.no_source')"/></div>
                        <div><dt t-esc="t('balance.event_type')"/><dd t-esc="b.event ? t('event.' + b.event.type) + ' · EV-' + b.event.id : '—'"/></div>
                        <div><dt t-esc="t('balance.origin_entry')"/><dd><button t-if="b.origin" type="button" class="hv-link-btn hv-code" t-on-click="() => this.state.move = b.origin.id" t-esc="b.origin.ref"/></dd></div>
                        <div><dt t-esc="t('field.currency')"/><dd t-esc="b.currency"/></div>
                        <div><dt t-esc="t('balance.created')"/><dd class="hv-num" t-esc="d(b.date) + ' · ' + t('balance.age_x', { n: b.ageDays })"/></div>
                        <div><dt t-esc="t('balance.due_date')"/><dd class="hv-num" t-esc="b.dueDate ? d(b.dueDate) + ' · ' + dueText(b) : t('balance.no_due')"/></div>
                        <div t-if="b.event"><dt t-esc="t('balance.created_by')"/><dd t-esc="L(b.event.createdBy) + ' · ' + t('balance.approved_by') + ' ' + L(b.event.approvedBy)"/></div>
                        <div t-if="b.raw.exceptionNote"><dt t-esc="t('status.approved_exception')"/><dd t-esc="L(b.raw.exceptionNote)"/></div>
                    </dl>
                </section>
            </div>
            <section class="hv-card">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('balance.lifecycle')"/><span class="hv-small hv-muted" t-esc="t('balance.lifecycle_note')"/></header>
                <Timeline items="timeline(b)"/>
            </section>
            <section class="hv-card" t-if="b.settlements.length">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('balance.settlement_entries')"/></header>
                <DataTable columns="settleCols" rows="b.settlements" onRowClick="(r) => this.state.move = r.moveId"/>
            </section>
            <MoveModal t-if="state.move" moveId="state.move" onClose="() => this.state.move = null"/>
        </t>
    </div>`;
    static components = { PageHeader, StatusBadge, SettlementProgress, Timeline, DataTable, SkeletonLoader, ErrorState, Icon, MoveModal };
    static props = { route: Object };
    setup() {
        Object.assign(this, { t, L });
        this.state = useState({ move: null });
        this.load = useLoader((api) => api.balanceItem(this.props.route.params.id));
        this.settleCols = [
            { key: "move", label: t("move.ref"), primary: true, sub: (r) => L(r.label) },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "sourceRef", label: t("balance.source_doc"), hideMobile: true },
            { key: "type", label: t("field.type"), value: (r) => t(`settle.${r.type}`), hideMobile: true },
            { key: "amount", label: t("field.amount"), type: "money", digits: 2 },
        ];
    }
    d(v) { return date(v, { hijri: this.env.prefs.hijri }); }
    crumbs(b) {
        const c = [{ label: t("fcc.title"), path: "/finance" }];
        if (b.project) c.push({ label: L(b.project.name), path: `/finance/projects/${b.project.id}` }, { label: b.account, path: `/finance/projects/${b.project.id}/accounts/${b.account}` });
        c.push({ label: b.ref });
        return c;
    }
    reason(b) {
        if (b.raw.flags.includes("missing_project")) return t("reason.missing_project");
        if (b.raw.flags.includes("missing_source")) return t("reason.missing_source");
        if (b.raw.flags.includes("unmatched")) return t("reason.unmatched");
        if (b.remaining <= 0.005) return t("reason.settled");
        return t(`reason.${b.kind}`);
    }
    expected(b) {
        if (b.remaining <= 0.005) return t("expected.none");
        if (b.raw.flags.includes("missing_project")) return t("expected.assign_project");
        if (b.raw.flags.includes("missing_source")) return t("expected.link_source");
        if (b.raw.flags.includes("unmatched")) return t("expected.match");
        return t(`expected.${b.kind}`, { v: money(b.remaining) });
    }
    dueText(b) {
        if (b.daysToDue === null) return "";
        return b.daysToDue < 0 ? t("balance.overdue_by", { n: -b.daysToDue }) : t("balance.due_in", { n: b.daysToDue });
    }
    timeline(b) {
        const items = [];
        if (b.source) items.push({ id: "src", date: b.date, title: `${t("balance.tl_source")}: ${b.source.ref}`, text: L(b.source.label), icon: "file", status: "approved", showStatus: false });
        if (b.origin) items.push({ id: "orig", date: b.origin.date, title: `${t("balance.tl_origin")}: ${b.origin.ref}`, amount: b.side === "debit" ? b.amount : -b.amount, icon: "book", onOpen: () => (this.state.move = b.origin.id) });
        let running = b.amount;
        b.settlements.forEach((s, i) => {
            running -= s.amount;
            items.push({ id: `s${i}`, date: s.date, title: `${L(s.label)} — ${s.sourceRef}`, text: `${t("balance.tl_settle_entry")}: ${s.move} · ${t("balance.remaining")}: ${money(running, { digits: 2 })}`, amount: b.side === "debit" ? -s.amount : s.amount, icon: "check", status: "settled", showStatus: false, onOpen: () => (this.state.move = s.moveId) });
        });
        if (b.remaining > 0.005) {
            items.push({ id: "rem", date: null, title: `${t("balance.tl_remaining")}: ${money(b.remaining, { digits: 2 })}`, icon: "clock", status: b.status });
            for (const e of b.expected || []) items.push({ id: `e${e.ref}`, date: null, title: `${t("balance.tl_expected")}: ${e.ref}`, amount: undefined, text: t("balance.tl_expected_amount", { v: money(e.amount) }), icon: "calendar", future: true });
            items.push({ id: "final", date: b.dueDate, title: t("balance.tl_final"), icon: "flag", future: true });
        } else {
            items.push({ id: "done", date: b.settlements.at(-1)?.date, title: t("balance.tl_settled"), icon: "check", status: "settled" });
        }
        return items;
    }
}

export class AlertsPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('alerts.title')" subtitle="t('alerts.subtitle')" crumbs="[{ label: t('fcc.title'), path: '/finance' }, { label: t('alerts.title') }]"/>
        <SkeletonLoader t-if="load.loading and !load.data" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <FilterBar filters="defs" values="filters.state" onFilter.bind="setFilter" onReset.bind="reset"/>
            <EmptyState t-if="!rows.length" title="t('alerts.none')" icon="'check'"/>
            <ul t-else="" class="hv-alert-cards">
                <li t-foreach="rows" t-as="a" t-key="a.id" t-att-class="'hv-card hv-alert-card hv-tone-' + tone(a.severity) + (a.state === 'resolved' ? ' is-resolved' : '')">
                    <div class="hv-alert-card__main">
                        <div class="hv-row-gap"><StatusBadge status="a.severity"/><span t-if="a.state !== 'open'" class="hv-chip" t-esc="t('alerts.state.' + a.state)"/></div>
                        <h3 t-esc="t('alert.' + a.type)"/>
                        <p class="hv-muted" t-esc="detail(a)"/>
                        <p class="hv-small hv-muted"><t t-esc="a.projectCode ? a.projectCode + ' · ' + L(a.projectName) : t('alert.company_level')"/><t t-if="a.assigneeName"> · <t t-esc="t('alerts.assigned_to', { u: L(a.assigneeName) })"/></t></p>
                    </div>
                    <div class="hv-alert-card__side">
                        <b t-if="a.amount" class="hv-num" t-esc="m(a.amount)"/>
                        <div class="hv-row-gap">
                            <a t-if="a.path" class="hv-btn hv-btn--secondary hv-btn--sm" t-att-href="env.router.href(a.path)" t-esc="t('common.open_details')"/>
                            <button t-if="a.state === 'open'" class="hv-btn hv-btn--ghost hv-btn--sm" type="button" t-on-click="() => this.assign(a)" t-esc="t('alerts.assign_me')"/>
                            <button t-if="a.state !== 'resolved'" class="hv-btn hv-btn--ghost hv-btn--sm" type="button" t-on-click="() => this.resolve(a)" t-esc="t('alerts.mark_handled')"/>
                        </div>
                    </div>
                </li>
            </ul>
        </t>
    </div>`;
    static components = { PageHeader, StatusBadge, FilterBar, SkeletonLoader, ErrorState, EmptyState };
    static props = { route: { type: Object, optional: true } };
    setup() {
        Object.assign(this, { t, L });
        this.load = useLoader((api) => api.listAlerts());
        this.filters = usePageFilters("alerts", { severity: "", type: "", state: "" });
    }
    tone(s) { return { critical: "danger", high: "danger", medium: "warning", low: "neutral" }[s]; }
    m(v) { return money(v); }
    get defs() {
        const uniq = (arr) => [...new Map(arr.map((x) => [x.value, x])).values()];
        const d = this.load.data;
        return [
            { key: "severity", label: t("alerts.severity"), options: ["critical", "high", "medium", "low"].map((s) => ({ value: s, label: t(`status.${s}`) })) },
            { key: "type", label: t("field.type"), options: uniq(d.map((a) => ({ value: a.type, label: t(`alert.${a.type}`) }))) },
            { key: "state", label: t("field.status"), options: ["open", "assigned", "resolved"].map((s) => ({ value: s, label: t(`alerts.state.${s}`) })) },
        ];
    }
    get rows() { const f = this.filters.state; return this.load.data.filter((a) => (!f.severity || a.severity === f.severity) && (!f.type || a.type === f.type) && (!f.state || a.state === f.state)); }
    detail(a) { return t(`alert_detail.${a.type}`, { ref: a.ref, days: a.data?.days, gap: a.data?.gap, account: a.data?.account, count: a.data?.count, error: a.data?.error ? L(a.data.error) : "" }); }
    setFilter(k, v) { this.filters.state[k] = v; this.filters.save(); }
    reset() { Object.assign(this.filters.state, { severity: "", type: "", state: "" }); this.filters.save(); }
    async assign(a) { await this.update(a, { state: "assigned", assignee: 6 }, t("alerts.assigned")); }
    async resolve(a) {
        const reason = await this.env.ui.confirm({ title: t("alerts.mark_handled"), body: t("alerts.resolve_body"), reason: true });
        if (reason) await this.update(a, { state: "resolved", resolution: reason }, t("alerts.resolved"));
    }
    async update(a, patch, msg) {
        try { await this.env.api.updateAlert(a.id, patch); this.env.ui.toast(msg); this.load.reload(); }
        catch (e) { this.env.ui.toast(e.message, "error"); }
    }
}
