/** @odoo-module */
import { Component, xml, useState } from "@odoo/owl";
import {
    PageHeader, KpiCard, ProjectCard, DataTable, FilterBar, Segmented, SkeletonLoader, ErrorState, EmptyState, ExportMenu, Icon,
    ChartPanel, BarChart, LineChart, DonutChart, HBarChart, StackedBar,
} from "../components/index";
import { t, L } from "../core/i18n";
import { compact, money, pct, num } from "../core/format";
import { useLoader, usePageFilters } from "../core/hooks";

export function projectColumns(hijri) {
    return [
        { key: "code", label: t("field.code"), primary: true, sub: (r) => L(r.name), format: (r) => r.code },
        { key: "client", label: t("field.client"), value: (r) => L(r.client), hideMobile: true },
        { key: "pm", label: t("field.pm"), value: (r) => L(r.pm.name), hideMobile: true },
        { key: "status", label: t("field.status"), type: "status" },
        { key: "progress", label: t("kpi.physical_progress"), type: "pct" },
        { key: "planned", label: t("kpi.planned_progress"), type: "pct", hideMobile: true },
        { key: "contractCurrent", label: t("kpi.contract_value"), type: "money" },
        { key: "budgetRevised", label: t("kpi.budget"), type: "money", hideMobile: true },
        { key: "actual", label: t("kpi.actual_cost"), type: "money" },
        { key: "profitability", label: t("field.profitability"), type: "status", statusLabel: (r) => t(`profit.${r.profitability}`), hideMobile: true },
        { key: "end", label: t("field.end"), type: "date", hideMobile: true },
    ];
}

/** Shared filter/search logic for project collections. */
export function filterProjects(rows, f) {
    const q = (f.search || "").toLowerCase();
    return rows.filter((r) =>
        (!f.status || r.status === f.status) && (!f.branch || String(r.branch.id) === f.branch) && (!f.pm || String(r.pm.id) === f.pm) &&
        (!q || [r.code, r.name.ar, r.name.en, r.client.ar, r.client.en].some((v) => v.toLowerCase().includes(q))));
}

export function projectFilterDefs(rows) {
    const uniq = (arr) => [...new Map(arr.map((x) => [x.value, x])).values()];
    return [
        { key: "status", label: t("field.status"), options: uniq(rows.map((r) => ({ value: r.status, label: t(`status.${r.status}`) }))) },
        { key: "branch", label: t("field.branch"), options: uniq(rows.map((r) => ({ value: String(r.branch.id), label: L(r.branch.name) }))) },
        { key: "pm", label: t("field.pm"), options: uniq(rows.map((r) => ({ value: String(r.pm.id), label: L(r.pm.name) }))) },
    ];
}

export class PortfolioPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('portfolio.title')" subtitle="t('portfolio.subtitle', { date: asOf })">
            <t t-set-slot="actions">
                <a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/finance')"><Icon name="'shield'" size="16"/><span t-esc="t('nav.finance')"/></a>
            </t>
        </PageHeader>
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data"><t t-set="d" t-value="load.data"/>
            <section class="hv-section" t-att-aria-label="t('portfolio.kpis')">
                <div class="hv-grid hv-grid--kpi5">
                    <KpiCard label="t('kpi.total_projects')" value="n(d.kpis.total)" icon="'building'" sub="statusLine(d)" onClick="() => this.go('')"/>
                    <KpiCard label="t('kpi.active_projects')" value="n(d.kpis.active)" icon="'activity'" onClick="() => this.go('active')"/>
                    <KpiCard label="t('kpi.delayed_projects')" value="n(d.kpis.delayed)" icon="'clock'" tone="d.kpis.delayed ? 'danger' : undefined"
                        formula="t('formula.delayed')" onClick="() => this.go('delayed')"/>
                    <KpiCard label="t('kpi.completed_projects')" value="n(d.kpis.completed)" icon="'check'"/>
                    <KpiCard label="t('kpi.needs_followup')" value="n(d.kpis.attention)" icon="'alert'" tone="d.kpis.attention ? 'warning' : undefined"
                        formula="t('formula.attention')" onClick="() => env.router.navigate('/alerts')"/>
                </div>
                <div t-if="!d.restricted" class="hv-grid hv-grid--kpi5">
                    <KpiCard label="t('kpi.contract_value')" value="c(d.kpis.contract)" sub="t('common.sar')" formula="t('formula.contract_current')"/>
                    <KpiCard label="t('kpi.budget')" value="c(d.kpis.budget)" sub="t('kpi.consumed', { p: p0(d.kpis.actual / d.kpis.budget * 100) })"
                        progress="d.kpis.actual / d.kpis.budget * 100" formula="t('formula.budget')"/>
                    <KpiCard label="t('kpi.actual_cost')" value="c(d.kpis.actual)" sub="t('kpi.committed_x', { v: c(d.kpis.committed) })" formula="t('formula.actual')"/>
                    <KpiCard label="t('kpi.eac')" value="c(d.kpis.eac)" sub="t('kpi.profit_x', { v: c(d.kpis.profit) })" formula="t('formula.eac')"/>
                    <KpiCard label="t('kpi.open_balances')" value="c(d.kpis.openBalances)" sub="t('kpi.collected_x', { v: c(d.kpis.collected) })"
                        formula="t('formula.open_abs')" onClick="() => env.router.navigate('/finance')"/>
                </div>
                <p t-else="" class="hv-restricted hv-restricted--block"><Icon name="'lock'" size="16"/><t t-esc="t('common.financials_hidden')"/></p>
            </section>

            <section class="hv-grid hv-grid--charts">
                <ChartPanel title="t('chart.by_status')" table="statusTable(d)">
                    <DonutChart items="statusItems(d)" centerLabel="t('kpi.total_projects')" ariaLabel="t('chart.by_status')"/>
                </ChartPanel>
                <ChartPanel t-if="!d.restricted" title="t('chart.revenue_vs_cost')" subtitle="t('chart.last_12_months')" table="seriesTable(d.series, ['revenue','cost'])">
                    <BarChart labels="months(d.series.keys)" series="[{ label: t('chart.revenue'), values: d.series.revenue }, { label: t('chart.cost'), values: d.series.cost }]" ariaLabel="t('chart.revenue_vs_cost')"/>
                </ChartPanel>
                <ChartPanel t-if="!d.restricted" title="t('chart.budget_vs_actual')" table="budgetTable(d)">
                    <BarChart labels="projNames(d)" series="[{ label: t('kpi.budget'), values: d.projects.map(p => p.budgetRevised) }, { label: t('kpi.actual_cost'), values: d.projects.map(p => p.actual) }]"/>
                </ChartPanel>
                <ChartPanel title="t('chart.planned_vs_actual')" table="progressTable(d)">
                    <BarChart kind="'pct'" labels="projNames(d)" series="[{ label: t('kpi.planned_progress'), values: d.projects.map(p => p.planned) }, { label: t('kpi.physical_progress'), values: d.projects.map(p => p.progress) }]"/>
                </ChartPanel>
                <ChartPanel t-if="!d.restricted" title="t('chart.cash_flow')" subtitle="t('chart.last_12_months')" table="seriesTable(d.series, ['inflow','outflow'])">
                    <LineChart labels="months(d.series.keys)" series="[{ label: t('chart.inflow'), values: d.series.inflow }, { label: t('chart.outflow'), values: d.series.outflow, dashed: true }]"/>
                </ChartPanel>
                <ChartPanel title="t('chart.top_risk')" subtitle="t('formula.risk_short')">
                    <HBarChart kind="'num'" items="riskItems(d)"/>
                </ChartPanel>
                <ChartPanel t-if="!d.restricted" title="t('chart.aging')" subtitle="t('chart.aging_basis_origin')">
                    <StackedBar items="agingItems(d.aging)" ariaLabel="t('chart.aging')"/>
                </ChartPanel>
            </section>

            <section class="hv-section">
                <div class="hv-section__head">
                    <h2 class="hv-section-title" t-esc="t('portfolio.projects')"/>
                    <Segmented options="viewOptions" value="prefs.portfolioView" onChange="(v) => this.prefs.portfolioView = v" label="t('common.view')"/>
                </div>
                <FilterBar filters="filterDefs(d.projects)" values="filters.state" onFilter.bind="setFilter" onReset.bind="resetFilters"
                    search="filters.state.search" onSearch.bind="setSearch" placeholder="t('portfolio.search')">
                    <ExportMenu columns="columns" rows="rows(d)" filename="'projects'"/>
                </FilterBar>
                <t t-set="list" t-value="rows(d)"/>
                <EmptyState t-if="!list.length" title="t('portfolio.no_match')" text="t('portfolio.no_match_text')" icon="'filter'"/>
                <div t-elif="prefs.portfolioView === 'cards'" class="hv-grid hv-grid--cards">
                    <ProjectCard t-foreach="list" t-as="p" t-key="p.id" project="p"/>
                </div>
                <div t-else="" class="hv-card"><DataTable columns="columns" rows="list" onRowClick="(r) => env.router.navigate('/projects/' + r.id)" hijri="prefs.hijri"/></div>
            </section>
        </t>
    </div>`;
    static components = { PageHeader, KpiCard, ProjectCard, DataTable, FilterBar, Segmented, SkeletonLoader, ErrorState, EmptyState, ExportMenu, Icon, ChartPanel, BarChart, LineChart, DonutChart, HBarChart, StackedBar };
    static props = { route: { type: Object, optional: true } };
    setup() {
        Object.assign(this, { t, L });
        this.prefs = useState(this.env.prefs);
        this.load = useLoader((api) => api.portfolio());
        this.filters = usePageFilters("portfolio", { search: "", status: "", branch: "", pm: "" });
        this.viewOptions = [{ id: "cards", label: t("common.cards"), icon: "grid" }, { id: "table", label: t("common.table"), icon: "list" }];
        this.columns = projectColumns();
    }
    get asOf() { return this.env.session.asOf; }
    n(v) { return num(v); }
    c(v) { return compact(v); }
    p0(v) { return pct(v); }
    statusLine(d) { return t("kpi.status_line", { a: d.kpis.active, h: d.kpis.onHold }); }
    go(status) { this.filters.state.status = status === "delayed" ? "delayed" : status; this.filters.save(); }
    filterDefs(rows) { return projectFilterDefs(rows); }
    setFilter(k, v) { this.filters.state[k] = v; this.filters.save(); }
    setSearch(v) { this.filters.state.search = v; this.filters.save(); }
    resetFilters() { Object.assign(this.filters.state, { search: "", status: "", branch: "", pm: "" }); this.filters.save(); }
    rows(d) { return filterProjects(d.projects, this.filters.state); }
    months(keys) { return keys.map((k) => new Intl.DateTimeFormat(this.env.prefs.lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { month: "short" }).format(new Date(`${k}-15`))); }
    projNames(d) { return d.projects.map((p) => p.code.slice(-4)); }
    statusItems(d) { return d.byStatus.filter((s) => s.count).map((s) => ({ label: t(`status.${s.status}`), value: s.count })); }
    statusTable(d) { return { head: [t("field.status"), t("common.count")], rows: d.byStatus.map((s) => [t(`status.${s.status}`), num(s.count)]) }; }
    seriesTable(s, keys) { return { head: [t("common.month"), ...keys.map((k) => t(`chart.${k}`))], rows: s.keys.map((k, i) => [k, ...keys.map((x) => money(s[x][i]))]) }; }
    budgetTable(d) { return { head: [t("field.project"), t("kpi.budget"), t("kpi.actual_cost")], rows: d.projects.map((p) => [`${p.code} ${L(p.name)}`, money(p.budgetRevised), money(p.actual)]) }; }
    progressTable(d) { return { head: [t("field.project"), t("kpi.planned_progress"), t("kpi.physical_progress")], rows: d.projects.map((p) => [`${p.code} ${L(p.name)}`, pct(p.planned), pct(p.progress)]) }; }
    riskItems(d) {
        return [...d.projects].sort((a, b) => b.risk - a.risk).slice(0, 5).map((p) => ({
            label: L(p.name), value: p.risk, path: `/projects/${p.id}`, tone: p.risk >= 30 ? "danger" : p.risk >= 10 ? "warning" : undefined,
            sub: `${t("kpi.schedule_variance")}: ${pct(p.scheduleVariance, 1)}${p.restricted ? "" : ` · ${t("field.profitability")}: ${t(`profit.${p.profitability}`)}`}`,
        }));
    }
    agingItems(a) { return a.map((b, i) => ({ label: t(`aging.b${i}`), value: b.value, count: b.count })); }
}

export class ProjectsPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('nav.projects')" subtitle="t('projects.subtitle')" crumbs="[{ label: t('nav.overview'), path: '/' }, { label: t('nav.projects') }]">
            <t t-set-slot="actions">
                <button class="hv-btn hv-btn--primary" type="button" t-on-click="() => env.ui.toast(t('demo.create_project_note'), 'info')"><Icon name="'plus'" size="16"/><span t-esc="t('projects.new')"/></button>
            </t>
        </PageHeader>
        <SkeletonLoader t-if="load.loading and !load.data" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <FilterBar filters="defs(load.data)" values="filters.state" onFilter.bind="setFilter" onReset.bind="reset" search="filters.state.search" onSearch.bind="setSearch" placeholder="t('portfolio.search')">
                <Segmented options="viewOptions" value="prefs.portfolioView" onChange="(v) => this.prefs.portfolioView = v"/>
                <ExportMenu columns="columns" rows="rows(load.data)" filename="'projects'"/>
            </FilterBar>
            <t t-set="list" t-value="rows(load.data)"/>
            <EmptyState t-if="!list.length" title="t('portfolio.no_match')" text="t('portfolio.no_match_text')" icon="'filter'"/>
            <div t-elif="prefs.portfolioView === 'cards'" class="hv-grid hv-grid--cards"><ProjectCard t-foreach="list" t-as="p" t-key="p.id" project="p"/></div>
            <div t-else="" class="hv-card"><DataTable columns="columns" rows="list" onRowClick="(r) => env.router.navigate('/projects/' + r.id)" hijri="prefs.hijri"/></div>
        </t>
    </div>`;
    static components = { PageHeader, ProjectCard, DataTable, FilterBar, Segmented, SkeletonLoader, ErrorState, EmptyState, ExportMenu, Icon };
    static props = { route: { type: Object, optional: true } };
    setup() {
        this.t = t;
        this.prefs = useState(this.env.prefs);
        this.load = useLoader((api) => api.listProjects());
        this.filters = usePageFilters("portfolio", { search: "", status: "", branch: "", pm: "" });
        this.viewOptions = [{ id: "cards", label: t("common.cards"), icon: "grid", iconOnly: true }, { id: "table", label: t("common.table"), icon: "list", iconOnly: true }];
        this.columns = projectColumns();
    }
    defs(rows) { return projectFilterDefs(rows); }
    rows(rows) { return filterProjects(rows, this.filters.state); }
    setFilter(k, v) { this.filters.state[k] = v; this.filters.save(); }
    setSearch(v) { this.filters.state.search = v; this.filters.save(); }
    reset() { Object.assign(this.filters.state, { search: "", status: "", branch: "", pm: "" }); this.filters.save(); }
}
