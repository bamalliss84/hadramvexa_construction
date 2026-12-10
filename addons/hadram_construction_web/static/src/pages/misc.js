/** @odoo-module */
import { Component, xml } from "@odoo/owl";
import { PageHeader, DataTable, FilterBar, SkeletonLoader, ErrorState, EmptyState, ExportMenu, Icon } from "../components/index";
import { t, L } from "../core/i18n";
import { useLoader, usePageFilters } from "../core/hooks";

const MODULES = {
    tenders: () => [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.name) },
        { key: "client", label: t("field.client"), value: (r) => L(r.client), hideMobile: true },
        { key: "submission", label: t("tender.submission"), type: "date" },
        { key: "value", label: t("tender.value"), type: "money" },
        { key: "estCost", label: t("tender.est_cost"), type: "money", hideMobile: true },
        { key: "margin", label: t("tender.margin"), type: "pct", value: (r) => ((r.value - r.estCost) / r.value) * 100, hideMobile: true },
        { key: "state", label: t("field.status"), type: "status", statusLabel: (r) => t(`tender.state.${r.state}`) },
    ],
    contracts: () => [
        { key: "ref", label: t("field.contract_ref"), primary: true, sub: (r) => L(r.project) },
        { key: "client", label: t("field.client"), value: (r) => L(r.client), hideMobile: true },
        { key: "original", label: t("contract.original_value"), type: "money", hideMobile: true },
        { key: "current", label: t("kpi.contract_current"), type: "money" },
        { key: "advancePct", label: t("field.advance_pct"), type: "pct", hideMobile: true },
        { key: "retentionPct", label: t("field.retention_pct"), type: "pct", hideMobile: true },
        { key: "end", label: t("field.end"), type: "date", hideMobile: true },
        { key: "state", label: t("field.status"), type: "status" },
    ],
    budgets: () => [
        { key: "project", label: t("field.project"), primary: true, value: (r) => L(r.project) },
        { key: "original", label: t("kpi.budget_original"), type: "money", hideMobile: true },
        { key: "revised", label: t("kpi.budget_revised"), type: "money" },
        { key: "actual", label: t("kpi.actual_cost"), type: "money" },
        { key: "committed", label: t("kpi.committed"), type: "money", hideMobile: true },
        { key: "available", label: t("kpi.available_budget"), type: "money", hideMobile: true },
        { key: "consumption", label: t("kpi.cost_consumption"), type: "pct" },
        { key: "state", label: t("field.profitability"), type: "status", statusLabel: (r) => t(`profit.${r.state}`) },
    ],
    subcontracts: () => [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.project) },
        { key: "partner", label: t("field.partner"), value: (r) => L(r.partner), hideMobile: true },
        { key: "value", label: t("sub.value"), type: "money" },
        { key: "advance", label: t("sub.advance"), type: "money", hideMobile: true },
        { key: "state", label: t("field.status"), type: "status" },
    ],
    certificates: () => [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.project) },
        { key: "date", label: t("field.date"), type: "date", hideMobile: true },
        { key: "gross", label: t("cert.gross"), type: "money" },
        { key: "recovery", label: t("cert.recovery"), type: "money", hideMobile: true },
        { key: "retention", label: t("cert.retention"), type: "money", hideMobile: true },
        { key: "net", label: t("cert.net"), type: "money" },
        { key: "state", label: t("field.status"), type: "status" },
    ],
    variations: () => [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.description) },
        { key: "project", label: t("field.project"), value: (r) => L(r.project), hideMobile: true },
        { key: "amount", label: t("vo.contract_impact"), type: "money" },
        { key: "budget", label: t("vo.budget_impact"), type: "money", hideMobile: true },
        { key: "daysImpact", label: t("vo.time_impact"), type: "num", hideMobile: true },
        { key: "state", label: t("field.status"), type: "status" },
    ],
    ops: () => [
        { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.name) },
        { key: "type", label: t("field.type"), value: (r) => t(`op.${r.type}`) },
        { key: "project", label: t("field.project"), value: (r) => L(r.project), hideMobile: true },
        { key: "stage", label: t("field.stage"), value: (r) => L(r.stage), hideMobile: true },
        { key: "date", label: t("field.date"), type: "date" },
        { key: "amount", label: t("field.amount"), type: "money", hideMobile: true },
        { key: "state", label: t("field.status"), type: "status" },
    ],
};

export class ModulePage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('nav.' + module)" subtitle="t('module.' + module + '_sub')" crumbs="[{ label: t('nav.overview'), path: '/' }, { label: t('nav.' + module) }]"/>
        <SkeletonLoader t-if="load.loading and !load.data" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <FilterBar search="filters.state.search" onSearch.bind="setSearch" values="filters.state" filters="defs" onFilter.bind="setFilter" onReset.bind="reset">
                <ExportMenu columns="columns" rows="rows" filename="module"/>
            </FilterBar>
            <div class="hv-card"><DataTable columns="columns" rows="rows" onRowClick.bind="open" pageSize="15"/></div>
        </t>
    </div>`;
    static components = { PageHeader, DataTable, FilterBar, SkeletonLoader, ErrorState, ExportMenu };
    static props = { route: Object };
    setup() {
        this.t = t;
        this.load = useLoader((api) => api.moduleList(this.module));
        this.filters = usePageFilters(`m.${this.module}`, { search: "", state: "" });
        this.columns = (MODULES[this.module] || MODULES.ops)();
    }
    get module() { return this.props.route.params.module; }
    get defs() {
        const uniq = [...new Set(this.load.data.map((r) => r.state).filter(Boolean))];
        return [{ key: "state", label: t("field.status"), options: uniq.map((s) => ({ value: s, label: this.module === "tenders" ? t(`tender.state.${s}`) : t(`status.${s}`) })) }];
    }
    get rows() {
        const f = this.filters.state, q = (f.search || "").toLowerCase();
        return this.load.data.filter((r) => (!f.state || r.state === f.state) && (!q || JSON.stringify(r).toLowerCase().includes(q)));
    }
    open(r) {
        if (r.stageId && r.type) this.env.router.navigate(`/stages/${r.stageId}/ops/${r.type}`);
        else if (this.module === "certificates") this.env.router.navigate(`/projects/${r.projectId}/certificates`);
        else if (this.module === "variations") this.env.router.navigate(`/projects/${r.projectId}/variations`);
        else if (this.module === "budgets") this.env.router.navigate(`/projects/${r.projectId}/budget`);
        else if (this.module === "contracts") this.env.router.navigate(`/projects/${r.projectId}/contract`);
        else if (r.projectId) this.env.router.navigate(`/projects/${r.projectId}`);
        else this.env.ui.toast(t("demo.tender_note"), "info");
    }
    setSearch(v) { this.filters.state.search = v; this.filters.save(); }
    setFilter(k, v) { this.filters.state[k] = v; this.filters.save(); }
    reset() { Object.assign(this.filters.state, { search: "", state: "" }); this.filters.save(); }
}

const REPORTS = {
    projects: ["projects", "status", "progress", "schedule_variance", "contracts", "boq"],
    costs: ["budget_vs_actual", "cost_by_project", "cost_by_stage", "cost_codes", "commitments", "procurement", "materials", "labor", "equipment", "subcontractors"],
    revenue: ["certificates", "variations", "advances", "retentions", "profitability", "cash_flow", "revenue_recognition"],
    control: ["account_balances", "aging", "clearing_accounts", "unexplained", "settlements", "entries_by_event", "entries_without_source", "closing_readiness", "exceptions"],
};
const REPORT_PATH = { projects: "/projects", status: "/projects", progress: "/projects", budget_vs_actual: "/m/budgets", certificates: "/m/certificates", variations: "/m/variations",
    account_balances: "/finance", aging: "/finance", clearing_accounts: "/finance", unexplained: "/alerts", closing_readiness: "/closing", exceptions: "/alerts", contracts: "/m/contracts",
    subcontractors: "/m/subcontracts", materials: "/m/materials", procurement: "/m/materials", labor: "/m/resources", equipment: "/m/resources" };

export class ReportsPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('nav.reports')" subtitle="t('reports.subtitle')"/>
        <div class="hv-reports">
            <section t-foreach="Object.keys(groups)" t-as="g" t-key="g" class="hv-card">
                <h3 class="hv-card__title" t-esc="t('reports.group.' + g)"/>
                <ul class="hv-report-list">
                    <li t-foreach="groups[g]" t-as="r" t-key="r">
                        <a t-if="paths[r]" t-att-href="env.router.href(paths[r])"><Icon name="'chart'" size="16"/><span t-esc="t('report.' + r)"/><Icon name="'chevron'" size="14" class="'hv-flip-rtl hv-muted'"/></a>
                        <span t-else="" class="is-planned"><Icon name="'clock'" size="16"/><span t-esc="t('report.' + r)"/><small t-esc="t('reports.planned')"/></span>
                    </li>
                </ul>
            </section>
        </div>
    </div>`;
    static components = { PageHeader, Icon };
    static props = { route: { type: Object, optional: true } };
    setup() { Object.assign(this, { t, Object, groups: REPORTS, paths: REPORT_PATH }); }
}

export class NotFoundPage extends Component {
    static template = xml`<div class="hv-page"><EmptyState title="t('common.not_found')" text="t('common.not_found_text')" icon="'target'">
        <a class="hv-btn hv-btn--primary" t-att-href="env.router.href('/')" t-esc="t('nav.overview')"/></EmptyState></div>`;
    static components = { EmptyState };
    static props = { route: { type: Object, optional: true } };
    setup() { this.t = t; }
}
