/** @odoo-module */
import { Component, xml, useState } from "@odoo/owl";
import {
    PageHeader, KpiCard, StatusBadge, ProgressRing, DataTable, SkeletonLoader, ErrorState, EmptyState, Drawer, SmartForm, ApprovalBar,
    Timeline, Icon, Tabs,
} from "../components/index";
import { t, L } from "../core/i18n";
import { compact, money, pct, num, date } from "../core/format";
import { useLoader, useUnsavedGuard } from "../core/hooks";
import { pushRecent } from "../core/prefs";

export const OP_META = {
    material_request: { icon: "package", amount: true, qty: false },
    purchase_order: { icon: "truck", amount: true, qty: false },
    daily_report: { icon: "file", amount: false, qty: false },
    progress_entry: { icon: "trend", amount: false, qty: true },
    timesheet: { icon: "users", amount: true, qty: false },
    equipment_log: { icon: "settings", amount: true, qty: false },
    subcontract_cert: { icon: "handshake", amount: true, qty: false },
};

/** Context passed automatically to every new operation (verified again server-side). */
export function opContext(stage) {
    return [
        { label: t("field.project"), value: `${stage.project.code} — ${L(stage.project.name)}` },
        { label: t("field.stage"), value: L(stage.name) },
        { label: t("field.contract_ref"), value: stage.project.contractRef },
        { label: t("field.branch"), value: L(stage.project.branch.name) },
        { label: t("field.analytic"), value: stage.project.analytic },
        { label: t("field.cost_code"), value: stage.costCode },
    ];
}

export function opFields(type) {
    const meta = OP_META[type];
    const f = [{ name: "name", label: t("field.description"), required: true, wide: true, validate: (v) => (v && v.trim().length < 4 ? t("validation.min_length", { n: 4 }) : null) }];
    f.push({ name: "date", label: t("field.date"), type: "date", required: true });
    if (meta.amount) f.push({ name: "amount", label: t("field.amount"), type: "number", min: 0, step: "0.01", required: true, suffix: t("common.sar") });
    if (meta.qty) f.push({ name: "qty", label: t("field.quantity"), type: "number", min: 0, step: "0.1", required: true, help: t("op.qty_help") });
    f.push({ name: "note", label: t("field.note"), type: "textarea", wide: true });
    return f;
}

export class StagePage extends Component {
    static template = xml`<div class="hv-page">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="s" t-value="load.data"/>
            <PageHeader title="L(s.name)" eyebrow="s.project.code + ' · ' + L(s.project.name)"
                crumbs="[{ label: t('nav.projects'), path: '/projects' }, { label: L(s.project.name), path: '/projects/' + s.project.id }, { label: t('project.stages'), path: '/projects/' + s.project.id + '/stages' }, { label: L(s.name) }]">
                <t t-set-slot="badge"><StatusBadge status="s.status"/></t>
                <t t-set-slot="actions">
                    <button class="hv-btn hv-btn--primary" type="button" t-on-click="() => this.state.picker = true"><Icon name="'plus'" size="16"/><span t-esc="t('stage.new_operation')"/></button>
                </t>
            </PageHeader>
            <div class="hv-stage-hero hv-card">
                <ProgressRing value="s.progress" planned="s.planned" size="120" label="t('kpi.physical_progress')" caption="t('kpi.planned_x', { p: pct(s.planned, 1) })"/>
                <dl class="hv-deflist hv-deflist--grid">
                    <div><dt t-esc="t('stage.weight')"/><dd class="hv-num" t-esc="pct(s.weight)"/></div>
                    <div><dt t-esc="t('field.manager')"/><dd t-esc="L(s.manager.name)"/></div>
                    <div><dt t-esc="t('field.planned_dates')"/><dd class="hv-num" t-esc="d(s.plannedStart) + ' — ' + d(s.plannedEnd)"/></div>
                    <div><dt t-esc="t('field.actual_dates')"/><dd class="hv-num" t-esc="d(s.actualStart) + ' — ' + (s.actualEnd ? d(s.actualEnd) : t('stage.ongoing'))"/></div>
                    <div><dt t-esc="t('field.predecessor')"/><dd t-esc="s.predecessorName ? L(s.predecessorName) : '—'"/></div>
                    <div><dt t-esc="t('field.cost_code')"/><dd class="hv-code" t-esc="s.costCode"/></div>
                </dl>
            </div>
            <div class="hv-grid hv-grid--kpi4">
                <KpiCard t-if="!s.restricted" label="t('kpi.budget')" value="m(s.budget)" progress="s.actual / s.budget * 100" sub="t('kpi.consumed', { p: pct(s.actual / s.budget * 100) })" onClick="() => env.router.navigate('/projects/' + s.project.id + '/budget')"/>
                <KpiCard t-if="!s.restricted" label="t('kpi.actual_cost')" value="m(s.actual)" sub="t('kpi.committed_x', { v: c(s.committed) })"/>
                <KpiCard t-if="!s.restricted" label="t('kpi.available_budget')" value="m(s.remainingBudget)" tone="s.remainingBudget lt 0 ? 'danger' : undefined" formula="t('formula.available')"/>
                <KpiCard label="s.delayDays ? t('kpi.delay') : t('kpi.days_remaining')" value="s.delayDays ? t('stage.n_days', { n: s.delayDays }) : t('stage.n_days', { n: Math.max(0, s.daysRemaining) })" tone="s.delayDays ? 'danger' : undefined" icon="'clock'"/>
            </div>
            <section class="hv-section">
                <h2 class="hv-section-title" t-esc="t('stage.operations')"/>
                <div class="hv-grid hv-grid--ops">
                    <button t-foreach="opTypes" t-as="ot" t-key="ot" type="button" class="hv-card hv-op-tile" t-on-click="() => env.router.navigate('/stages/' + s.id + '/ops/' + ot)">
                        <span class="hv-op-tile__icon"><Icon name="meta[ot].icon" size="20"/></span>
                        <span class="hv-op-tile__label" t-esc="t('op.' + ot + '_plural')"/>
                        <b class="hv-op-tile__count hv-num" t-esc="num(s.opsCount[ot])"/>
                    </button>
                    <button type="button" class="hv-card hv-op-tile" t-on-click="() => env.router.navigate('/finance/projects/' + s.project.id)">
                        <span class="hv-op-tile__icon"><Icon name="'shield'" size="20"/></span>
                        <span class="hv-op-tile__label" t-esc="t('stage.open_balances')"/>
                        <b class="hv-op-tile__count hv-num" t-esc="s.restricted ? '—' : compact(s.openBalances)"/>
                    </button>
                </div>
            </section>
            <div class="hv-grid hv-grid--2">
                <section class="hv-card">
                    <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('stage.recent_operations')"/></header>
                    <DataTable columns="opCols" rows="s.recentOps" onRowClick="(r) => env.router.navigate('/stages/' + s.id + '/ops/' + r.type)" pageSize="6" emptyText="t('project.no_ops')"/>
                </section>
                <section class="hv-card">
                    <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('stage.boq_items')"/></header>
                    <DataTable columns="boqCols" rows="s.boq" pageSize="6" emptyText="t('stage.no_boq')"/>
                </section>
            </div>
            <Drawer t-if="state.picker" title="t('stage.choose_operation')" onClose="() => this.state.picker = false">
                <div class="hv-picker">
                    <button t-foreach="opTypes" t-as="ot" t-key="ot" type="button" class="hv-picker__item" t-on-click="() => this.pick(ot)">
                        <Icon name="meta[ot].icon" size="20"/><span><b t-esc="t('op.' + ot)"/><small t-esc="t('op.' + ot + '_desc')"/></span>
                    </button>
                </div>
            </Drawer>
        </t>
    </div>`;
    static components = { PageHeader, KpiCard, StatusBadge, ProgressRing, DataTable, SkeletonLoader, ErrorState, Drawer, Icon };
    static props = { route: Object };
    setup() {
        Object.assign(this, { t, L, pct, num, compact, Math, meta: OP_META, opTypes: Object.keys(OP_META) });
        this.state = useState({ picker: false });
        this.load = useLoader(async (api) => {
            const s = await api.stage(this.props.route.params.id);
            pushRecent(this.env.prefs, { path: `/stages/${s.id}`, label: { ar: `${s.name.ar} — ${s.project.name.ar}`, en: `${s.name.en} — ${s.project.name.en}` }, sub: s.project.code });
            return s;
        });
        this.opCols = [
            { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.name) },
            { key: "type", label: t("field.type"), value: (r) => t(`op.${r.type}`), hideMobile: true },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "state", label: t("field.status"), type: "status" },
        ];
        this.boqCols = [
            { key: "code", label: t("field.code"), primary: true, sub: (r) => L(r.name) },
            { key: "qty", label: t("boq.qty"), type: "num", format: (r) => `${num(r.qty)} ${r.unit}` },
            { key: "pct", label: t("boq.progress"), type: "pct", value: (r) => (r.executedQty / r.qty) * 100 },
        ];
    }
    m(v) { return money(v); }
    c(v) { return compact(v); }
    d(v) { return v ? date(v, { hijri: this.env.prefs.hijri }) : "—"; }
    pick(type) { this.state.picker = false; this.env.router.navigate(`/stages/${this.load.data.id}/ops/${type}?new=1`); }
}

/** Operation workspace: list + create/edit drawer + approval workflow, all inside OWL. */
export class OperationsPage extends Component {
    static template = xml`<div class="hv-page">
        <SkeletonLoader t-if="stage.loading and !stage.data" variant="'page'"/>
        <ErrorState t-elif="stage.error" message="stage.error" onRetry="stage.reload"/>
        <t t-elif="stage.data">
            <t t-set="s" t-value="stage.data"/>
            <PageHeader title="t('op.' + type + '_plural')" eyebrow="s.project.code + ' · ' + L(s.name)"
                crumbs="[{ label: L(s.project.name), path: '/projects/' + s.project.id }, { label: L(s.name), path: '/stages/' + s.id }, { label: t('op.' + type + '_plural') }]">
                <t t-set-slot="actions">
                    <button class="hv-btn hv-btn--primary" type="button" t-on-click="openNew"><Icon name="'plus'" size="16"/><span t-esc="t('common.new')"/></button>
                </t>
            </PageHeader>
            <Tabs tabs="typeTabs" active="type" onChange="(id) => env.router.navigate('/stages/' + s.id + '/ops/' + id, { replace: true })"/>
            <SkeletonLoader t-if="state.loading" rows="5"/>
            <div t-else="" class="hv-card">
                <DataTable columns="columns" rows="state.rows" onRowClick.bind="openRow" emptyTitle="t('op.empty_title')" emptyText="t('op.empty_text')"/>
            </div>
            <Drawer t-if="state.form" title="state.form.id ? state.form.ref : t('op.new_x', { x: t('op.' + type) })" eyebrow="t('op.' + type)" onClose.bind="closeForm" wide="true">
                <t t-if="state.form.id and state.form.state !== 'draft'">
                    <ApprovalBar state="state.form.state" actions="actions(state.form)" onAction.bind="act"/>
                    <dl class="hv-deflist">
                        <div><dt t-esc="t('field.description')"/><dd t-esc="L(state.form.name)"/></div>
                        <div><dt t-esc="t('field.date')"/><dd class="hv-num" t-esc="fmtDate(state.form.date)"/></div>
                        <div t-if="state.form.amount !== null"><dt t-esc="t('field.amount')"/><dd class="hv-num" t-esc="money(state.form.amount)"/></div>
                        <div t-if="state.form.qty !== null"><dt t-esc="t('field.quantity')"/><dd class="hv-num" t-esc="num(state.form.qty)"/></div>
                        <div><dt t-esc="t('field.cost_code')"/><dd class="hv-code" t-esc="state.form.costCode"/></div>
                        <div><dt t-esc="t('field.analytic')"/><dd class="hv-code" t-esc="state.form.analytic"/></div>
                    </dl>
                    <p class="hv-note"><Icon name="'lock'" size="14"/><t t-esc="t('op.locked_note')"/></p>
                    <h4 class="hv-subtitle" t-esc="t('op.approval_log')"/>
                    <Timeline items="approvalItems(state.form)" compact="true"/>
                </t>
                <t t-else="">
                    <ApprovalBar t-if="state.form.id" state="state.form.state" actions="actions(state.form)" onAction.bind="act"/>
                    <SmartForm fields="fields" values="state.form.values" context="context" onSubmit.bind="save" onCancel.bind="closeForm"
                        onDirty="(d) => this.dirty = d" submitLabel="state.form.id ? t('common.save') : t('op.save_draft')"/>
                </t>
            </Drawer>
        </t>
    </div>`;
    static components = { PageHeader, Tabs, DataTable, SkeletonLoader, ErrorState, Drawer, SmartForm, ApprovalBar, Timeline, Icon };
    static props = { route: Object };
    setup() {
        Object.assign(this, { t, L, num, money: (v) => money(v) });
        this.state = useState({ rows: [], loading: true, form: null });
        this.dirty = false;
        useUnsavedGuard(() => this.dirty);
        this.stage = useLoader(async (api) => {
            const s = await api.stage(this.props.route.params.id);
            await this.refresh(api);
            if (this.props.route.query.new) this.openNew();
            return s;
        });
        this.columns = [
            { key: "ref", label: t("field.ref"), primary: true, sub: (r) => L(r.name) },
            { key: "date", label: t("field.date"), type: "date" },
            { key: "amount", label: t("field.amount"), type: "money", hideMobile: !OP_META[this.type].amount },
            { key: "createdBy", label: t("field.created_by"), value: (r) => L(r.createdByName), hideMobile: true },
            { key: "state", label: t("field.status"), type: "status" },
        ];
    }
    get type() { return OP_META[this.props.route.params.type] ? this.props.route.params.type : "material_request"; }
    get typeTabs() { return Object.keys(OP_META).map((id) => ({ id, label: t(`op.${id}_plural`), count: this.stage.data?.opsCount[id] })); }
    get fields() { return opFields(this.type); }
    get context() { return opContext(this.stage.data); }
    async refresh(api = this.env.api) {
        this.state.loading = true;
        this.state.rows = await api.operations(this.props.route.params.id, this.type);
        this.state.loading = false;
    }
    fmtDate(v) { return date(v, { hijri: this.env.prefs.hijri }); }
    openNew() { this.state.form = { values: { date: this.env.session.asOf } }; }
    openRow(r) { this.state.form = { ...r, values: { name: L(r.name), date: r.date, amount: r.amount, qty: r.qty, note: r.note || "" } }; }
    async closeForm() {
        if (this.dirty && !(await this.env.ui.confirm({ title: t("form.unsaved_title"), body: t("form.unsaved_leave"), danger: true, confirmLabel: t("form.discard") }))) return;
        this.dirty = false;
        this.state.form = null;
    }
    async save(values) {
        const api = this.env.api;
        let op;
        if (this.state.form.id) op = await api.updateOperation(this.state.form.id, values);
        else op = await api.createOperation({ ...values, type: this.type, stageId: this.stage.data.id, projectId: this.stage.data.project.id }, `new-${this.type}-${Date.now()}`);
        this.dirty = false;
        this.env.ui.toast(t(this.state.form.id ? "op.saved" : "op.created", { ref: op.ref }));
        await this.refresh();
        this.openRow(this.state.rows.find((r) => r.id === op.id) || op);
    }
    actions(op) {
        const A = (id, style) => ({ id, label: t(`action.${id}`), style });
        switch (op.state) {
            case "draft": return [A("submit", "hv-btn--primary"), A("cancel", "hv-btn--ghost")];
            case "submitted": return [A("approve", "hv-btn--primary"), A("review"), A("return", "hv-btn--ghost"), A("reject", "hv-btn--danger-ghost")];
            case "under_review": return [A("approve", "hv-btn--primary"), A("return", "hv-btn--ghost"), A("reject", "hv-btn--danger-ghost")];
            case "approved": return [A("execute", "hv-btn--primary")];
            default: return [];
        }
    }
    async act(action) {
        let reason = null;
        if (["reject", "return", "cancel"].includes(action)) {
            reason = await this.env.ui.confirm({ title: t(`action.${action}`), body: t("action.reason_required"), reason: true, danger: action !== "return", confirmLabel: t(`action.${action}`) });
            if (!reason) return;
        } else if (action === "approve") {
            if (!(await this.env.ui.confirm({ title: t("action.approve"), body: t("action.approve_confirm", { ref: this.state.form.ref }) }))) return;
        }
        try {
            const op = await this.env.api.transition(this.state.form.id, action, reason);
            this.env.ui.toast(t("action.done", { action: t(`action.${action}`), ref: op.ref }));
            await this.refresh();
            this.openRow(this.state.rows.find((r) => r.id === op.id));
        } catch (e) {
            this.env.ui.toast(e.code === "sod" ? t("error.sod") : e.message, "error", 6000);
        }
    }
    approvalItems(op) {
        return [...op.approvals].reverse().map((a, i) => ({ id: i, date: a.at.length > 10 ? a.at : a.at, title: t(`action.${a.action}`), text: a.reason || "", icon: a.action === "reject" ? "alert" : "check" }));
    }
}
