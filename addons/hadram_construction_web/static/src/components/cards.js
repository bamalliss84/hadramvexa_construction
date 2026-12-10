/** @odoo-module */
import { Component, xml, useState } from "@odoo/owl";
import { Icon } from "./Icon";
import { StatusBadge, ProgressBar } from "./basic";
import { t, L } from "../core/i18n";
import { compact, date, pct, money } from "../core/format";
import { toggleFavorite } from "../core/prefs";

export class ProjectCard extends Component {
    static template = xml`<article class="hv-card hv-project-card" tabindex="0" role="link" t-att-aria-label="name"
            t-on-click="open" t-on-keydown="(ev) => ev.key === 'Enter' and this.open()">
        <header class="hv-project-card__head">
            <div class="hv-project-card__ids">
                <span class="hv-code" t-esc="p.code"/>
                <StatusBadge status="p.status"/>
            </div>
            <button type="button" t-att-class="'hv-icon-btn hv-icon-btn--sm hv-fav' + (isFav ? ' is-on' : '')" t-on-click.stop="fav"
                t-att-aria-pressed="isFav ? 'true' : 'false'" t-att-aria-label="t('common.favorite')"><Icon name="'star'" size="16"/></button>
        </header>
        <h3 class="hv-project-card__title" t-esc="name"/>
        <p class="hv-project-card__meta"><Icon name="'user'" size="14"/><t t-esc="L(p.client)"/></p>
        <p class="hv-project-card__meta"><Icon name="'pin'" size="14"/><t t-esc="L(p.location)"/> · <t t-esc="L(p.branch.name)"/></p>
        <div class="hv-project-card__progress">
            <div class="hv-row-between"><span class="hv-muted" t-esc="t('kpi.physical_progress')"/><strong class="hv-num" t-esc="pct(p.progress)"/></div>
            <ProgressBar value="p.progress" planned="p.planned" tone="p.delayed ? 'danger' : undefined" label="t('kpi.physical_progress')"/>
            <div class="hv-row-between hv-small"><span class="hv-muted"><t t-esc="t('kpi.planned_progress')"/>: <span class="hv-num" t-esc="pct(p.planned)"/></span>
                <span t-att-class="'hv-num ' + (p.scheduleVariance lt 0 ? 'hv-text-danger' : 'hv-text-success')" t-esc="variance"/></div>
        </div>
        <dl class="hv-project-card__figures" t-if="!p.restricted">
            <div><dt t-esc="t('kpi.contract_value')"/><dd class="hv-num" t-esc="compact(p.contractCurrent)"/></div>
            <div><dt t-esc="t('kpi.budget')"/><dd class="hv-num" t-esc="compact(p.budgetRevised)"/></div>
            <div><dt t-esc="t('kpi.actual_cost')"/><dd class="hv-num" t-esc="compact(p.actual)"/></div>
        </dl>
        <p t-else="" class="hv-restricted"><Icon name="'lock'" size="14"/><t t-esc="t('common.financials_hidden')"/></p>
        <footer class="hv-project-card__foot">
            <span class="hv-small hv-muted hv-num"><Icon name="'calendar'" size="14"/> <t t-esc="dates"/></span>
            <span class="hv-project-card__flags">
                <StatusBadge t-if="!p.restricted" status="p.profitability" label="t('profit.' + p.profitability)"/>
                <span t-if="p.alerts" class="hv-chip hv-chip--danger" t-att-title="t('project.alerts')"><Icon name="'alert'" size="12"/> <t t-esc="p.alerts"/></span>
                <span t-if="['completed','warranty','closing'].includes(p.status)" class="hv-chip" t-att-title="t('closing.readiness')"><Icon name="'lock'" size="12"/> <span class="hv-num" t-esc="pct(p.closingReadiness)"/></span>
            </span>
        </footer>
    </article>`;
    static components = { Icon, StatusBadge, ProgressBar };
    static props = { project: Object };
    setup() { Object.assign(this, { t, L, compact, pct, money }); this.prefs = useState(this.env.prefs); }
    get p() { return this.props.project; }
    get name() { return L(this.p.name); }
    get dates() { return `${date(this.p.start, { hijri: this.prefs.hijri })} — ${date(this.p.end, { hijri: this.prefs.hijri })}`; }
    get variance() { const v = this.p.scheduleVariance; return `${v > 0 ? "+" : ""}${pct(v, 1)}`; }
    get isFav() { return this.prefs.favorites.some((f) => f.path === `/projects/${this.p.id}`); }
    fav() { toggleFavorite(this.prefs, { path: `/projects/${this.p.id}`, label: this.p.name, sub: this.p.code }); }
    open() { this.env.router.navigate(`/projects/${this.p.id}`); }
}
