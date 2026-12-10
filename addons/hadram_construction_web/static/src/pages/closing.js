/** @odoo-module */
import { Component, xml } from "@odoo/owl";
import { PageHeader, ProgressRing, ClosingChecklist, StatusBadge, DataTable, SkeletonLoader, ErrorState, Icon, ProgressBar } from "../components/index";
import { t, L } from "../core/i18n";
import { money, pct, date } from "../core/format";
import { useLoader } from "../core/hooks";

export class ClosingPanel extends Component {
    static template = xml`<div class="hv-stack">
        <SkeletonLoader t-if="load.loading and !load.data" variant="'page'"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <t t-elif="load.data">
            <t t-set="c" t-value="load.data"/>
            <div class="hv-closing-hero hv-card">
                <ProgressRing value="c.readiness" size="128" label="t('closing.readiness')" caption="t('closing.readiness')"/>
                <div class="hv-closing-hero__body">
                    <h3 class="hv-card__title" t-esc="c.canClose ? t('closing.ready') : t('closing.not_ready', { n: c.blockers })"/>
                    <p class="hv-muted" t-esc="t('closing.explain')"/>
                    <ol class="hv-phases">
                        <li t-foreach="c.phases" t-as="ph" t-key="ph.id" t-att-class="'hv-phase hv-tone-' + phaseTone(ph.state)">
                            <span class="hv-phase__dot"><Icon name="ph.state === 'done' ? 'check' : ph.state === 'blocked' ? 'alert' : 'clock'" size="12"/></span>
                            <span t-esc="t('closing.phase.' + ph.id)"/><small t-esc="t('status.' + ph.state)"/>
                        </li>
                    </ol>
                    <div class="hv-row-gap">
                        <button class="hv-btn hv-btn--primary" type="button" t-att-disabled="!c.canClose" t-att-title="c.canClose ? '' : t('closing.blocked_tip')" t-on-click="finalClose">
                            <Icon name="'lock'" size="16"/><t t-esc="t('closing.final_close')"/></button>
                    </div>
                </div>
            </div>
            <section class="hv-card">
                <header class="hv-card__head"><h3 class="hv-card__title" t-esc="t('closing.checklist')"/>
                    <span class="hv-small hv-muted" t-esc="t('closing.auto_manual')"/></header>
                <ClosingChecklist items="items(c)"/>
                <div class="hv-manual-actions">
                    <h4 class="hv-subtitle" t-esc="t('closing.manual_reviews')"/>
                    <div t-foreach="c.items.filter(i => i.manual and i.state !== 'done')" t-as="it" t-key="it.id" class="hv-manual-row">
                        <span t-esc="t('closing.item.' + it.id)"/>
                        <div class="hv-row-gap">
                            <button class="hv-btn hv-btn--sm hv-btn--secondary" type="button" t-on-click="() => this.mark(it, 'done')" t-esc="t('closing.mark_done')"/>
                            <button class="hv-btn hv-btn--sm hv-btn--ghost" type="button" t-on-click="() => this.mark(it, 'exception')" t-esc="t('closing.exception')"/>
                        </div>
                    </div>
                </div>
            </section>
        </t>
    </div>`;
    static components = { ProgressRing, ClosingChecklist, SkeletonLoader, ErrorState, Icon };
    static props = { projectId: Number, embedded: { type: Boolean, optional: true } };
    setup() { this.t = t; this.load = useLoader((api) => api.closing(this.props.projectId)); }
    phaseTone(s) { return { done: "success", blocked: "danger", pending: "warning", na: "neutral" }[s]; }
    items(c) {
        return c.items.map((it) => ({
            id: it.id, state: it.state, blocking: it.blocking, path: it.path,
            label: t(`closing.item.${it.id}`),
            reason: it.reasonData ? t(`closing.reason.${it.id}`, { count: it.reasonData.count, amount: money(it.reasonData.amount) }) : (it.manual && it.state === "pending" ? t("closing.reason.manual") : null),
            action: it.actionKey ? t(`closing.action.${it.actionKey}`) : null,
        }));
    }
    async mark(it, state) {
        let reason = null;
        if (state === "exception") {
            reason = await this.env.ui.confirm({ title: t("closing.exception"), body: t("closing.exception_body"), reason: true });
            if (!reason) return;
        }
        try {
            await this.env.api.setClosingItem(this.props.projectId, it.id, state, reason);
            this.env.ui.toast(t("closing.updated"));
            this.load.reload();
        } catch (e) { this.env.ui.toast(e.message, "error"); }
    }
    async finalClose() {
        if (!(await this.env.ui.confirm({ title: t("closing.final_close"), body: t("closing.final_confirm"), danger: true }))) return;
        try { await this.env.api.finalClose(this.props.projectId); this.env.ui.toast(t("closing.final_done_demo"), "info"); }
        catch (e) { this.env.ui.toast(e.message, "error"); }
    }
}

export class ClosingPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('closing.title')" eyebrow="t('closing.eyebrow')" crumbs="[{ label: t('nav.closing'), path: '/closing' }, { label: t('closing.title') }]">
            <t t-set-slot="actions"><a class="hv-btn hv-btn--secondary" t-att-href="env.router.href('/finance/projects/' + props.route.params.id)"><Icon name="'shield'" size="16"/><span t-esc="t('nav.finance')"/></a></t>
        </PageHeader>
        <ClosingPanel projectId="Number(props.route.params.id)"/>
    </div>`;
    static components = { PageHeader, ClosingPanel, Icon };
    static props = { route: Object };
    setup() { Object.assign(this, { t, Number }); }
}

export class ClosingListPage extends Component {
    static template = xml`<div class="hv-page">
        <PageHeader title="t('nav.closing')" subtitle="t('closing.list_subtitle')" crumbs="[{ label: t('nav.overview'), path: '/' }, { label: t('nav.closing') }]"/>
        <SkeletonLoader t-if="load.loading and !load.data" rows="8"/>
        <ErrorState t-elif="load.error" message="load.error" onRetry="load.reload"/>
        <div t-elif="load.data" class="hv-card"><DataTable columns="columns" rows="load.data" onRowClick="(r) => env.router.navigate('/closing/' + r.id)"/></div>
    </div>`;
    static components = { PageHeader, DataTable, SkeletonLoader, ErrorState };
    static props = { route: { type: Object, optional: true } };
    setup() {
        this.t = t;
        this.load = useLoader((api) => api.closingList());
        this.columns = [
            { key: "code", label: t("field.code"), primary: true, sub: (r) => L(r.name) },
            { key: "status", label: t("field.status"), type: "status" },
            { key: "readiness", label: t("closing.readiness"), type: "pct" },
            { key: "blockers", label: t("closing.blockers"), type: "num" },
            { key: "canClose", label: t("closing.can_close"), type: "status", value: (r) => (r.canClose ? "done" : "blocked"), statusLabel: (r) => (r.canClose ? t("common.yes") : t("common.no")) },
        ];
    }
}
