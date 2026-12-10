/** @odoo-module */
import { Component, xml, useState, onMounted } from "@odoo/owl";
import {
    PageHeader, KpiCard, MetricCard, StatusBadge, ProgressBar, ProgressRing, Tabs, DataTable, SkeletonLoader, ErrorState, EmptyState,
    StageTimeline, Timeline, Icon, ChartPanel, LineChart, DonutChart, BarChart, ExportMenu,
} from "../components/index";
import { t, L } from "../core/i18n";
import { compact, money, pct, num, date } from "../core/format";
import { useLoader } from "../core/hooks";
import { pushRecent, toggleFavorite } from "../core/prefs";
import { ClosingPanel } from "./closing";
import { ProjectFinancePanel } from "./finance";

const TABS = ["overview", "stages", "contract", "boq", "budget", "procurement", "site", "subcontractors", "certificates", "variations", "financial", "documents", "activity", "closing"];

class OverviewTab extends Component {
    static template = xml`<div class="hv-stack">
        <div class="hv-grid hv-grid--overview">
            <section class="hv-card hv-progress-card">
                <h3 class="hv-card__title" t-esc="t('project.progress_measures')"/>
                <div class="hv-progress-card__body">
                    <ProgressRing value="p.progress" planned="p.planned" size="132" label="t('kpi.physical_progress')" caption="t('kpi.physical_short')"/>
                    <ul class="hv-measures">
                        <li t-foreach="measures" t-as="m" t-key="m.id">
                            <div class="hv-row-between"><span t-esc="m.label" t-att-title="m.help"/><b class="hv-num" t-esc="m.value === null ? '—' : pct(m.value, 1)"/></div>
                            <ProgressBar value="m.value or 0" tone="m.tone"/>
                        </li>
                    </ul>
                </div>
                <p class="hv-note"><Icon name="'info'" size="14"/><t t-esc="t('project.measures_note')"/></p>
            </section>
            <section class="hv-stack">
                <div class="hv-grid hv-grid--kpi3" t-if="!p.restricted">
                    <KpiCard label="t('kpi.contract_current')" value="m(p.contractCurrent)" sub="t('project.contract_breakdown', { o: c(p.contractOriginal), v: c(p.variationsApproved) })" formula="t('formula.contract_current')"/>
                    <KpiCard label="t('kpi.budget_revised')" value="m(p.budgetRevised)" sub="t('project.budget_breakdown', { o: c(p.budgetOriginal) })" progress="p.costConsumption" barTone="p.costConsumption > 100 ? 'danger' : undefined"/>
                    <KpiCard label="t('kpi.forecast_profit')" value="m(p.forecastProfit)" sub="t('project.margin', { f: pct(p.forecastMargin, 1), pl: pct(p.plannedMargin, 1) })"
                        tone="p.profitability === 'at_risk' ? 'danger' : p.profitability === 'watch' ? 'warning' : undefined" formula="t('formula.profit')"/>
                </div>
                <div class="hv-card hv-metrics" t-if="!p.restricted">
                    <MetricCard label="t('kpi.actual_cost')" value="m(p.actual)" onClick="() => this.tab('budget')"/>
                    <MetricCard label="t('kpi.committed')" value="m(p.committed)"/>
                    <MetricCard label="t('kpi.eac')" value="m(p.eac)" tone="p.eac > p.budgetRevised ? 'danger' : undefined" hint="t('kpi.etc_x', { v: c(p.etc) })"/>
                    <MetricCard label="t('kpi.certified')" value="m(p.certifiedApproved)" hint="t('kpi.pending_x', { v: c(p.certifiedPending) })" onClick="() => this.tab('certificates')"/>
                    <MetricCard label="t('kpi.invoiced')" value="m(p.invoiced)"/>
                    <MetricCard label="t('kpi.collected')" value="m(p.collected)" hint="t('kpi.receivable_x', { v: c(p.receivable) })"/>
                    <MetricCard label="t('kpi.retention_held')" value="m(p.retentionHeld)" onClick="() => env.router.navigate('/finance/projects/' + p.id + '/accounts/1340')"/>
                    <MetricCard label="t('kpi.advance_remaining')" value="m(p.advanceRemaining)" hint="t('kpi.of_x', { v: c(p.advanceOriginal) })" onClick="() => env.router.navigate('/finance/projects/' + p.id + '/accounts/2310')"/>
                    <MetricCard label="t('kpi.open_balances')" value="m(p.openBalancesAbs)" tone="p.attentionItems ? 'warning' : undefined" hint="t('kpi.items_x', { n: p.openItems })" onClick="() => this.tab('financial')"/>
                </div>
                <p t-else="" class="hv-restricted hv-restricted--block"><Icon name="'lock'" size="16"/><t t-esc="t('common.financials_hidden')"/></p>
            </section>
        </div>
        <section class="hv-card">
            <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('project.stages')"/><a class="hv-link" t-att-href="env.router.href('/projects/' + p.id + '/stages')" t-esc="t('common.view_all')"/></header>
            <StageTimeline stages="stagesL" onOpen="(s) => env.router.navigate('/stages/' + s.id)"/>
        </section>
        <div class="hv-grid hv-grid--2">
            <ChartPanel title="t('chart.s_curve')" subtitle="t('chart.s_curve_sub')">
                <LineChart kind="'pct'" max="100" labels="p.curve.labels" series="[{ label: t('kpi.planned_progress'), values: p.curve.planned, dashed: true }, { label: t('kpi.physical_progress'), values: p.curve.actual }]"/>
            </ChartPanel>
            <ChartPanel t-if="!p.restricted" title="t('chart.cost_by_type')">
                <DonutChart kind="'money'" items="costItems" centerLabel="t('kpi.actual_cost')"/>
            </ChartPanel>
        </div>
        <section class="hv-card" t-if="p.alertsList.length">
            <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('project.alerts')"/></header>
            <ul class="hv-alert-list">
                <li t-foreach="p.alertsList.slice(0, 6)" t-as="a" t-key="a.id">
                    <a t-att-href="env.router.href(a.path or '/alerts')"><StatusBadge status="a.severity"/><span t-esc="t('alert.' + a.type)"/><b t-if="a.amount" class="hv-num" t-esc="m(a.amount)"/></a>
                </li>
            </ul>
        </section>
    </div>`;
    static components = { KpiCard, MetricCard, StatusBadge, ProgressBar, ProgressRing, StageTimeline, ChartPanel, LineChart, DonutChart, Icon };
    static props = { project: Object, onTab: Function };
    setup() { Object.assign(this, { t, pct }); }
    get p() { return this.props.project; }
    m(v) { return money(v); }
    c(v) { return compact(v); }
    tab(id) { this.props.onTab(id); }
    get stagesL() { return this.p.stages.map((s) => ({ ...s, name: L(s.name) })); }
    get costItems() { return this.p.costTypes.map((ct) => ({ label: L(ct.name), value: this.p.costByType[ct.id] })); }
    get measures() {
        const p = this.p;
        return [
            { id: "physical", label: t("kpi.physical_progress"), value: p.progress },
            { id: "planned", label: t("kpi.planned_progress"), value: p.planned, tone: "muted" },
            { id: "cost", label: t("kpi.cost_consumption"), value: p.restricted ? null : p.costConsumption, tone: p.costConsumption > p.progress + 10 ? "warning" : undefined },
            { id: "accounting", label: t("kpi.accounting_progress"), value: p.restricted ? null : p.accountingProgress, help: t("formula.accounting_progress") },
            { id: "billing", label: t("kpi.billing_progress"), value: p.restricted ? null : p.billingProgress },
            { id: "collection", label: t("kpi.collection_progress"), value: p.restricted ? null : p.collectionProgress },
        ];
    }
}

class StagesTab extends Component {
    static template = xml`<div class="hv-stack">
        <div class="hv-note-bar"><Icon name="'info'" size="16"/><span t-esc="t('stage.weights_note', { total: totalWeight, tpl: L(props.project.template) })"/></div>
        <div class="hv-grid hv-grid--cards">
            <article t-foreach="props.project.stages" t-as="s" t-key="s.id" class="hv-card hv-stage-card" tabindex="0" role="link"
                t-on-click="() => env.router.navigate('/stages/' + s.id)" t-on-keydown="(ev) => ev.key === 'Enter' and env.router.navigate('/stages/' + s.id)">
                <header class="hv-row-between"><span class="hv-code" t-esc="s.seq + ' · ' + s.costCode"/><StatusBadge status="s.status"/></header>
                <h3 class="hv-stage-card__title" t-esc="L(s.name)"/>
                <div class="hv-row-between hv-small"><span class="hv-muted" t-esc="t('stage.weight')"/><b class="hv-num" t-esc="pct(s.weight)"/></div>
                <ProgressBar value="s.progress" planned="s.planned" showValue="true" tone="s.status === 'delayed' ? 'danger' : undefined"/>
                <dl class="hv-project-card__figures">
                    <div><dt t-esc="t('field.planned_dates')"/><dd class="hv-num hv-small" t-esc="d(s.plannedStart) + ' — ' + d(s.plannedEnd)"/></div>
                    <div t-if="!s.restricted"><dt t-esc="t('kpi.budget')"/><dd class="hv-num" t-esc="compact(s.budget)"/></div>
                    <div t-if="!s.restricted"><dt t-esc="t('kpi.actual_cost')"/><dd class="hv-num" t-esc="compact(s.actual)"/></div>
                </dl>
                <footer class="hv-small hv-muted">
                    <span t-if="s.delayDays" class="hv-text-danger" t-esc="t('stage.delay_days', { n: s.delayDays })"/>
                    <span t-elif="s.progress lt 100" t-esc="t('stage.days_remaining', { n: Math.max(0, s.daysRemaining) })"/>
                    <span t-else="" t-esc="t('status.completed')"/>
                </footer>
            </article>
        </div>
    </div>`;
    static components = { StatusBadge, ProgressBar, Icon };
    static props = { project: Object };
    setup() { Object.assign(this, { t, L, pct, compact, Math }); }
    get totalWeight() { return num(this.props.project.stages.reduce((a, s) => a + s.weight, 0)); }
    d(v) { return date(v); }
}

class ContractTab extends Component {
    static template = xml`<div class="hv-grid hv-grid--2">
        <section class="hv-card">
            <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('contract.terms')"/><StatusBadge status="'approved'"/></header>
            <dl class="hv-deflist">
                <div><dt t-esc="t('field.contract_ref')"/><dd class="hv-code" t-esc="p.contractRef"/></div>
                <div><dt t-esc="t('field.client')"/><dd t-esc="L(p.client)"/></div>
                <div><dt t-esc="t('field.currency')"/><dd>SAR</dd></div>
                <div><dt t-esc="t('field.duration')"/><dd class="hv-num" t-esc="d(p.start) + ' — ' + d(p.end)"/></div>
                <div><dt t-esc="t('field.advance_pct')"/><dd class="hv-num" t-esc="pct(p.advancePct)"/></div>
                <div><dt t-esc="t('field.advance_recovery')"/><dd t-esc="t('policy.pro_rata_certificate')"/></div>
                <div><dt t-esc="t('field.retention_pct')"/><dd class="hv-num" t-esc="pct(p.retentionPct) + ' · ' + t('contract.retention_cap')"/></div>
                <div><dt t-esc="t('field.retention_release')"/><dd t-esc="t('contract.retention_release_terms')"/></div>
                <div><dt t-esc="t('field.vat')"/><dd t-esc="t('contract.vat_terms')"/></div>
                <div><dt t-esc="t('field.warranty')"/><dd t-esc="t('contract.warranty_terms')"/></div>
                <div><dt t-esc="t('field.penalties')"/><dd t-esc="t('contract.penalty_terms')"/></div>
            </dl>
        </section>
        <section class="hv-card" t-if="!p.restricted">
            <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('contract.value_history')"/></header>
            <Timeline items="history"/>
            <p class="hv-note"><Icon name="'info'" size="14"/><t t-esc="t('contract.history_note')"/></p>
        </section>
    </div>`;
    static components = { StatusBadge, Timeline, Icon };
    static props = { project: Object };
    setup() { Object.assign(this, { t, L, pct }); }
    get p() { return this.props.project; }
    d(v) { return date(v); }
    get history() {
        const items = [{ id: "o", date: this.p.start, title: t("contract.original_value"), amount: this.p.contractOriginal, icon: "file", status: "approved" }];
        for (const v of this.p.variations) items.push({ id: v.id, date: v.date, title: `${v.ref} — ${L(v.description)}`, amount: v.amount, icon: "swap", status: v.state });
        items.push({ id: "c", date: null, title: t("kpi.contract_current"), amount: this.p.contractCurrent, icon: "check", future: false });
        return items;
    }
}

class BoqTab extends Component {
    static template = xml`<div>
        <SkeletonLoader t-if="load.loading" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-else="">
            <div class="hv-toolbar"><span class="hv-muted" t-esc="t('boq.hint')"/><ExportMenu columns="columns" rows="load.data" filename="'boq-' + props.project.code"/></div>
            <div class="hv-card"><DataTable columns="columns" rows="load.data" pageSize="20" totals="totals" dense="true"/></div>
        </t>
    </div>`;
    static components = { DataTable, SkeletonLoader, ErrorState, ExportMenu };
    static props = { project: Object };
    setup() {
        this.t = t;
        this.load = useLoader((api) => api.boq(this.props.project.id));
        const hide = this.props.project.restricted;
        this.columns = [
            { key: "code", label: t("field.code"), primary: true, sub: (r) => L(r.name) },
            { key: "unit", label: t("boq.unit"), hideMobile: true },
            { key: "qty", label: t("boq.qty"), type: "num", digits: 0 },
            ...(hide ? [] : [{ key: "costRate", label: t("boq.cost_rate"), type: "money", digits: 2, hideMobile: true }, { key: "sellRate", label: t("boq.sell_rate"), type: "money", digits: 2 }, { key: "sellTotal", label: t("boq.sell_total"), type: "money" }]),
            { key: "executedQty", label: t("boq.executed"), type: "num", digits: 1 },
            { key: "approvedQty", label: t("boq.approved"), type: "num", digits: 1, hideMobile: true },
            { key: "billedQty", label: t("boq.billed"), type: "num", digits: 1, hideMobile: true },
            { key: "remaining", label: t("boq.remaining"), type: "num", digits: 1, value: (r) => r.qty - r.executedQty, hideMobile: true },
            { key: "pct", label: t("boq.progress"), type: "pct", value: (r) => (r.executedQty / r.qty) * 100 },
            { key: "costCode", label: t("field.cost_code"), hideMobile: true },
        ];
    }
    get totals() { return this.props.project.restricted ? null : { sellTotal: this.load.data.reduce((a, r) => a + r.sellTotal, 0) }; }
}

class BudgetTab extends Component {
    static template = xml`<div class="hv-stack">
        <SkeletonLoader t-if="load.loading" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-else="">
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard label="t('kpi.budget_original')" value="m(p.budgetOriginal)"/>
                <KpiCard label="t('kpi.budget_revised')" value="m(p.budgetRevised)"/>
                <KpiCard label="t('kpi.available_budget')" value="m(p.available)" tone="p.available lt 0 ? 'danger' : undefined" formula="t('formula.available')"/>
                <KpiCard label="t('kpi.budget_variance')" value="m(p.budgetRevised - p.eac)" tone="p.eac > p.budgetRevised ? 'danger' : 'success'" formula="t('formula.variance')"/>
            </div>
            <div class="hv-grid hv-grid--2">
                <ChartPanel title="t('budget.by_type')">
                    <BarChart labels="load.data.byType.map(x => L(x.name))" series="[{ label: t('kpi.budget'), values: load.data.byType.map(x => x.budget) }, { label: t('kpi.actual_cost'), values: load.data.byType.map(x => x.actual) }]"/>
                </ChartPanel>
                <section class="hv-card">
                    <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('budget.revisions')"/></header>
                    <Timeline items="revisions"/>
                    <p class="hv-note"><Icon name="'lock'" size="14"/><t t-esc="L(load.data.overspendPolicy)"/></p>
                </section>
            </div>
            <section class="hv-card"><header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('budget.by_stage')"/></header>
                <DataTable columns="stageCols" rows="load.data.stages" pageSize="12" onRowClick="(r) => env.router.navigate('/stages/' + r.id)"/></section>
        </t>
    </div>`;
    static components = { KpiCard, ChartPanel, BarChart, Timeline, DataTable, SkeletonLoader, ErrorState, Icon };
    static props = { project: Object };
    setup() {
        Object.assign(this, { t, L });
        this.load = useLoader((api) => api.budget(this.props.project.id));
        this.stageCols = [
            { key: "name", label: t("field.stage"), primary: true, value: (r) => L(r.name) },
            { key: "budget", label: t("kpi.budget"), type: "money" }, { key: "actual", label: t("kpi.actual_cost"), type: "money" },
            { key: "committed", label: t("kpi.committed"), type: "money", hideMobile: true }, { key: "remainingBudget", label: t("kpi.available_budget"), type: "money" },
            { key: "use", label: t("kpi.cost_consumption"), type: "pct", value: (r) => (r.actual / r.budget) * 100, hideMobile: true },
        ];
    }
    get p() { return this.props.project; }
    m(v) { return money(v); }
    get revisions() { return this.load.data.revisions.map((r, i) => ({ id: i, date: r.date, title: `${r.ref} — ${L(r.reason)}`, amount: r.amount, user: L(r.approvedBy), icon: "wallet", status: "approved" })); }
}

class OpsTab extends Component {
    static template = xml`<div>
        <SkeletonLoader t-if="load.loading" rows="6"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-else="">
            <div class="hv-note-bar"><Icon name="'info'" size="16"/><span t-esc="t('project.ops_hint')"/></div>
            <div class="hv-card"><DataTable columns="columns" rows="rows" onRowClick="(r) => env.router.navigate('/stages/' + r.stageId + '/ops/' + r.type)" emptyText="t('project.no_ops')"/></div>
        </t>
    </div>`;
    static components = { DataTable, SkeletonLoader, ErrorState, Icon };
    static props = { project: Object, module: String };
    setup() {
        this.t = t;
        this.load = useLoader((api) => api.moduleList(this.props.module));
        this.columns = [
            { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.name) },
            { key: "type", label: t("field.type"), value: (r) => t(`op.${r.type}`) },
            { key: "stage", label: t("field.stage"), value: (r) => L(r.stage), hideMobile: true },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "amount", label: t("field.amount"), type: "money" },
            { key: "state", label: t("field.status"), type: "status" },
        ];
    }
    get rows() { return this.load.data.filter((o) => o.projectId === this.props.project.id); }
}

class CertificatesTab extends Component {
    static template = xml`<div class="hv-stack">
        <div class="hv-note-bar"><Icon name="'info'" size="16"/><span t-esc="t('cert.note')"/></div>
        <div class="hv-card"><DataTable columns="columns" rows="props.project.certificates" totals="totals" emptyText="t('common.financials_hidden')"/></div>
    </div>`;
    static components = { DataTable, Icon };
    static props = { project: Object };
    setup() {
        this.t = t;
        this.columns = [
            { key: "ref", label: t("field.ref"), primary: true, sub: (r) => r.invoiceRef || t("cert.not_invoiced") },
            { key: "date", label: t("field.date"), type: "date", hideMobile: true },
            { key: "gross", label: t("cert.gross"), type: "money" }, { key: "recovery", label: t("cert.recovery"), type: "money", hideMobile: true },
            { key: "retention", label: t("cert.retention"), type: "money", hideMobile: true }, { key: "vat", label: t("cert.vat"), type: "money", hideMobile: true },
            { key: "net", label: t("cert.net"), type: "money" }, { key: "cumulative", label: t("cert.cumulative"), type: "money", hideMobile: true },
            { key: "collected", label: t("kpi.collected"), type: "money", hideMobile: true }, { key: "state", label: t("field.status"), type: "status" },
        ];
    }
    get totals() {
        const c = this.props.project.certificates.filter((x) => x.state !== "submitted");
        const s = (k) => c.reduce((a, x) => a + x[k], 0);
        return c.length ? { gross: s("gross"), recovery: s("recovery"), retention: s("retention"), vat: s("vat"), net: s("net"), collected: s("collected") } : null;
    }
}

class VariationsTab extends Component {
    static template = xml`<div class="hv-card"><DataTable columns="columns" rows="props.project.variations" emptyTitle="t('vo.empty')" emptyText="t('vo.empty_text')"/></div>`;
    static components = { DataTable };
    static props = { project: Object };
    setup() {
        this.t = t;
        this.columns = [
            { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.description) },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "amount", label: t("vo.contract_impact"), type: "money" }, { key: "budget", label: t("vo.budget_impact"), type: "money" },
            { key: "profit", label: t("vo.profit_impact"), type: "money", value: (r) => r.amount - r.budget },
            { key: "daysImpact", label: t("vo.time_impact"), type: "num" }, { key: "state", label: t("field.status"), type: "status" },
        ];
    }
}

class ActivityTab extends Component {
    static template = xml`<section class="hv-card">
        <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('project.audit_trail')"/><span class="hv-muted hv-small" t-esc="t('audit.protected')"/></header>
        <Timeline items="items"/>
    </section>`;
    static components = { Timeline };
    static props = { project: Object };
    setup() { this.t = t; }
    get items() {
        return this.props.project.audit.map((a) => ({
            id: a.id, date: a.at, title: `${t(`audit.${a.action}`)} — ${a.ref}`, user: L(a.userName), icon: "activity",
            text: a.from || a.to ? `${a.from ? t(`status.${a.from}`) : "∅"} → ${a.to ? t(`status.${a.to}`) : "∅"}${a.reason ? ` · ${a.reason}` : ""}` : a.reason || "",
            meta: a.channel === "api" ? "API" : "Web",
        }));
    }
}

class DocumentsTab extends Component {
    static template = xml`<EmptyState title="t('docs.title')" text="t('docs.text')" icon="'paperclip'">
        <button class="hv-btn hv-btn--secondary" type="button" t-on-click="() => env.ui.toast(t('demo.upload_note'), 'info')"><Icon name="'paperclip'" size="16"/><t t-esc="t('docs.upload')"/></button>
    </EmptyState>`;
    static components = { EmptyState, Icon };
    static props = { project: Object };
    setup() { this.t = t; }
}

export class ProjectPage extends Component {
    static template = xml`<div class="hv-page">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="p" t-value="load.data"/>
            <PageHeader title="L(p.name)" eyebrow="p.code + ' · ' + L(p.client)" crumbs="[{ label: t('nav.overview'), path: '/' }, { label: t('nav.projects'), path: '/projects' }, { label: L(p.name) }]">
                <t t-set-slot="badge"><StatusBadge status="p.status"/></t>
                <t t-set-slot="actions">
                    <button type="button" t-att-class="'hv-icon-btn hv-fav' + (isFav ? ' is-on' : '')" t-on-click="fav" t-att-aria-pressed="isFav ? 'true' : 'false'" t-att-aria-label="t('common.favorite')"><Icon name="'star'"/></button>
                    <a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/finance/projects/' + p.id)"><Icon name="'shield'" size="16"/><span class="hide-mobile" t-esc="t('nav.finance')"/></a>
                    <a class="hv-btn hv-btn--primary" t-att-href="env.router.href('/stages/' + activeStage.id)"><Icon name="'plus'" size="16"/><span t-esc="t('project.new_operation')"/></a>
                </t>
            </PageHeader>
            <div class="hv-project-meta">
                <span><Icon name="'user'" size="14"/><t t-esc="t('field.pm')"/>: <b t-esc="L(p.pm.name)"/></span>
                <span><Icon name="'pin'" size="14"/><t t-esc="L(p.location)"/></span>
                <span><Icon name="'building'" size="14"/><t t-esc="L(p.branch.name)"/></span>
                <span class="hv-num"><Icon name="'calendar'" size="14"/><t t-esc="d(p.start) + ' — ' + d(p.end)"/></span>
                <span t-att-class="p.scheduleVariance lt 0 ? 'hv-text-danger' : 'hv-text-success'"><Icon name="'clock'" size="14"/><t t-esc="t('kpi.schedule_variance')"/>: <b class="hv-num" t-esc="pct(p.scheduleVariance, 1)"/></span>
            </div>
            <Tabs tabs="tabs" active="tab" onChange.bind="setTab"/>
            <div class="hv-tabpanel" role="tabpanel">
                <OverviewTab t-if="tab === 'overview'" project="p" onTab.bind="setTab"/>
                <StagesTab t-elif="tab === 'stages'" project="p"/>
                <ContractTab t-elif="tab === 'contract'" project="p"/>
                <BoqTab t-elif="tab === 'boq'" project="p"/>
                <BudgetTab t-elif="tab === 'budget' and !p.restricted" project="p"/>
                <OpsTab t-elif="tab === 'procurement'" project="p" module="'materials'"/>
                <OpsTab t-elif="tab === 'site'" project="p" module="'execution'"/>
                <OpsTab t-elif="tab === 'subcontractors'" project="p" module="'resources'"/>
                <CertificatesTab t-elif="tab === 'certificates'" project="p"/>
                <VariationsTab t-elif="tab === 'variations'" project="p"/>
                <ProjectFinancePanel t-elif="tab === 'financial'" projectId="p.id" embedded="true"/>
                <DocumentsTab t-elif="tab === 'documents'" project="p"/>
                <ActivityTab t-elif="tab === 'activity'" project="p"/>
                <ClosingPanel t-elif="tab === 'closing'" projectId="p.id" embedded="true"/>
                <EmptyState t-else="" title="t('common.forbidden')" icon="'lock'"/>
            </div>
        </t>
    </div>`;
    static components = { PageHeader, StatusBadge, Tabs, SkeletonLoader, ErrorState, EmptyState, Icon, OverviewTab, StagesTab, ContractTab, BoqTab, BudgetTab, OpsTab, CertificatesTab, VariationsTab, ProjectFinancePanel, DocumentsTab, ActivityTab, ClosingPanel };
    static props = { route: Object };
    setup() {
        Object.assign(this, { t, L, pct });
        this.prefs = useState(this.env.prefs);
        this.load = useLoader(async (api) => {
            const p = await api.project(this.props.route.params.id);
            pushRecent(this.env.prefs, { path: `/projects/${p.id}`, label: p.name, sub: p.code });
            return p;
        });
    }
    get tab() { return TABS.includes(this.props.route.params.tab) ? this.props.route.params.tab : "overview"; }
    get tabs() {
        const p = this.load.data;
        return TABS.filter((x) => !(p.restricted && ["budget", "financial", "certificates"].includes(x))).map((id) => ({
            id, label: t(`tab.${id}`), count: id === "stages" ? p.stages.length : id === "variations" ? p.variations.length : id === "financial" ? p.attentionItems || 0 : 0,
        }));
    }
    get activeStage() { const s = this.load.data.stages; return s.find((x) => ["in_progress", "delayed"].includes(x.status)) || s[0]; }
    get isFav() { return this.prefs.favorites.some((f) => f.path === `/projects/${this.load.data.id}`); }
    fav() { const p = this.load.data; toggleFavorite(this.prefs, { path: `/projects/${p.id}`, label: p.name, sub: p.code }); }
    setTab(id) { this.env.router.navigate(`/projects/${this.load.data.id}${id === "overview" ? "" : "/" + id}`, { replace: true }); }
    d(v) { return date(v, { hijri: this.prefs.hijri }); }
}
