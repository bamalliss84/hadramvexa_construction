/** @odoo-module */
import { Component, xml, useState } from "@odoo/owl";
import { Icon } from "./Icon";
import { t } from "../core/i18n";
import { tone } from "../core/status";
import { num, pct } from "../core/format";

export class StatusBadge extends Component {
    static template = xml`<span t-att-class="'hv-badge hv-tone-' + toneName" t-att-title="props.title or ''">
        <span class="hv-badge__dot" aria-hidden="true"/><t t-esc="label"/></span>`;
    static props = { status: String, label: { type: String, optional: true }, title: { type: String, optional: true } };
    get toneName() { return tone(this.props.status); }
    get label() { return this.props.label || t(`status.${this.props.status}`); }
}

export class ProgressBar extends Component {
    static template = xml`<div class="hv-progress" role="progressbar" t-att-aria-valuenow="value" aria-valuemin="0" aria-valuemax="100"
            t-att-aria-label="props.label or ''">
        <div class="hv-progress__track">
            <div t-att-class="'hv-progress__fill ' + (props.tone ? 'hv-fill-' + props.tone : '')" t-att-style="'inline-size:' + value + '%'"/>
            <div t-if="props.planned !== undefined" class="hv-progress__marker" t-att-style="'inset-inline-start:' + clamp(props.planned) + '%'"
                 t-att-title="plannedTitle"/>
        </div>
        <span t-if="props.showValue" class="hv-progress__value hv-num" t-esc="pctText"/>
    </div>`;
    static props = {
        value: Number, planned: { type: Number, optional: true }, tone: { type: String, optional: true },
        showValue: { type: Boolean, optional: true }, label: { type: String, optional: true },
    };
    clamp(v) { return Math.max(0, Math.min(100, v || 0)); }
    get value() { return this.clamp(this.props.value); }
    get pctText() { return pct(this.props.value, 0); }
    get plannedTitle() { return `${t("kpi.planned_progress")}: ${pct(this.props.planned)}`; }
}

export class ProgressRing extends Component {
    static template = xml`<div class="hv-ring" t-att-style="'--size:' + size + 'px'" role="img" t-att-aria-label="(props.label or '') + ' ' + text">
        <svg t-att-width="size" t-att-height="size" t-att-viewBox="'0 0 ' + size + ' ' + size">
            <circle class="hv-ring__track" t-att-cx="c" t-att-cy="c" t-att-r="r" t-att-stroke-width="stroke" fill="none"/>
            <circle t-if="props.planned !== undefined" class="hv-ring__planned" t-att-cx="c" t-att-cy="c" t-att-r="r + stroke/2 + 3" stroke-width="2" fill="none"
                t-att-stroke-dasharray="dash(props.planned, r + stroke/2 + 3)" t-att-transform="'rotate(-90 ' + c + ' ' + c + ')'"/>
            <circle class="hv-ring__fill" t-att-cx="c" t-att-cy="c" t-att-r="r" t-att-stroke-width="stroke" fill="none" stroke-linecap="round"
                t-att-stroke-dasharray="dash(props.value, r)" t-att-transform="'rotate(-90 ' + c + ' ' + c + ')'"/>
        </svg>
        <div class="hv-ring__label"><strong class="hv-num" t-esc="text"/><small t-if="props.caption" t-esc="props.caption"/></div>
    </div>`;
    static props = { value: Number, planned: { type: Number, optional: true }, size: { type: Number, optional: true },
        label: { type: String, optional: true }, caption: { type: String, optional: true } };
    get size() { return this.props.size || 112; }
    get stroke() { return Math.max(6, Math.round(this.size / 12)); }
    get c() { return this.size / 2; }
    get r() { return this.size / 2 - this.stroke - 5; }
    get text() { return pct(this.props.value); }
    dash(v, r) { const len = 2 * Math.PI * r; const p = Math.max(0, Math.min(100, v || 0)) / 100; return `${len * p} ${len}`; }
}

/** KPI tile: one headline number, optional delta and a formula explanation (info popover). */
export class KpiCard extends Component {
    static template = xml`<div t-att-class="'hv-kpi' + (props.onClick ? ' hv-kpi--link' : '') + (props.tone ? ' hv-kpi--' + props.tone : '')"
            t-att-role="props.onClick ? 'button' : undefined" t-att-tabindex="props.onClick ? 0 : undefined"
            t-on-click="onClick" t-on-keydown="onKey">
        <div class="hv-kpi__head">
            <span t-if="props.icon" class="hv-kpi__icon"><Icon name="props.icon" size="18"/></span>
            <span class="hv-kpi__label" t-esc="props.label"/>
            <button t-if="props.formula" class="hv-kpi__info" type="button" t-att-aria-label="t('common.how_calculated')"
                t-on-click.stop="toggle" t-att-aria-expanded="state.open ? 'true' : 'false'"><Icon name="'info'" size="14"/></button>
        </div>
        <div class="hv-kpi__value hv-num" t-esc="props.value"/>
        <div t-if="props.sub" class="hv-kpi__sub">
            <span t-if="props.delta" t-att-class="'hv-delta hv-delta--' + (props.deltaTone or 'neutral')" t-esc="props.delta"/>
            <span t-esc="props.sub"/>
        </div>
        <div t-if="props.progress !== undefined" class="hv-kpi__bar"><ProgressBar value="props.progress" planned="props.planned" tone="props.barTone"/></div>
        <div t-if="state.open" class="hv-popover" role="note" t-on-click.stop="() => {}">
            <strong t-esc="t('common.how_calculated')"/><p t-esc="props.formula"/>
        </div>
    </div>`;
    static components = { Icon, ProgressBar };
    static props = {
        label: String, value: String, sub: { type: String, optional: true }, icon: { type: String, optional: true },
        delta: { type: String, optional: true }, deltaTone: { type: String, optional: true }, tone: { type: String, optional: true },
        formula: { type: String, optional: true }, onClick: { type: Function, optional: true },
        progress: { type: Number, optional: true }, planned: { type: Number, optional: true }, barTone: { type: String, optional: true },
    };
    setup() { this.state = useState({ open: false }); this.t = t; }
    toggle() { this.state.open = !this.state.open; }
    onClick() { this.props.onClick?.(); }
    onKey(ev) { if (this.props.onClick && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); this.props.onClick(); } }
}

/** Compact label/value pair used in dense info grids. */
export class MetricCard extends Component {
    static template = xml`<div t-att-class="'hv-metric' + (props.onClick ? ' hv-metric--link' : '')" t-on-click="() => props.onClick and props.onClick()"
            t-att-role="props.onClick ? 'button' : undefined" t-att-tabindex="props.onClick ? 0 : undefined">
        <span class="hv-metric__label" t-esc="props.label"/>
        <span t-att-class="'hv-metric__value hv-num' + (props.tone ? ' hv-text-' + props.tone : '')" t-esc="props.value"/>
        <span t-if="props.hint" class="hv-metric__hint" t-esc="props.hint"/>
    </div>`;
    static props = { label: String, value: String, hint: { type: String, optional: true }, tone: { type: String, optional: true },
        onClick: { type: Function, optional: true } };
}

export class EmptyState extends Component {
    static template = xml`<div class="hv-empty" role="status">
        <div class="hv-empty__icon"><Icon name="props.icon or 'layers'" size="28"/></div>
        <h3 t-esc="props.title or t('common.empty_title')"/>
        <p t-if="props.text" t-esc="props.text"/>
        <t t-slot="default"/>
    </div>`;
    static components = { Icon };
    static props = { title: { type: String, optional: true }, text: { type: String, optional: true }, icon: { type: String, optional: true }, slots: { optional: true } };
    setup() { this.t = t; }
}

export class ErrorState extends Component {
    static template = xml`<div class="hv-empty hv-empty--error" role="alert">
        <div class="hv-empty__icon"><Icon name="'alert'" size="28"/></div>
        <h3 t-esc="t('common.error_title')"/>
        <p t-esc="props.message or t('common.error_text')"/>
        <button t-if="props.onRetry" class="hv-btn hv-btn--secondary" t-on-click="() => props.onRetry()"><Icon name="'refresh'" size="16"/><t t-esc="t('common.retry')"/></button>
    </div>`;
    static components = { Icon };
    static props = { message: { type: String, optional: true }, onRetry: { type: Function, optional: true } };
    setup() { this.t = t; }
}

export class SkeletonLoader extends Component {
    static template = xml`<div class="hv-skeleton-wrap" aria-busy="true" t-att-aria-label="t('common.loading')">
        <t t-if="props.variant === 'page'">
            <div class="hv-skel hv-skel--title"/>
            <div class="hv-grid hv-grid--kpi"><t t-foreach="range(4)" t-as="i" t-key="i"><div class="hv-skel hv-skel--kpi"/></t></div>
            <div class="hv-grid hv-grid--2"><div class="hv-skel hv-skel--panel"/><div class="hv-skel hv-skel--panel"/></div>
        </t>
        <t t-else=""><t t-foreach="range(props.rows or 5)" t-as="i" t-key="i"><div class="hv-skel hv-skel--row"/></t></t>
    </div>`;
    static props = { variant: { type: String, optional: true }, rows: { type: Number, optional: true } };
    setup() { this.t = t; }
    range(n) { return [...Array(n).keys()]; }
}

export class Breadcrumbs extends Component {
    static template = xml`<nav class="hv-breadcrumbs" t-att-aria-label="t('common.breadcrumbs')"><ol>
        <li t-foreach="props.items" t-as="item" t-key="item_index">
            <a t-if="item.path and !item_last" t-att-href="env.router.href(item.path)" t-esc="item.label"/>
            <span t-else="" t-att-aria-current="item_last ? 'page' : undefined" t-esc="item.label"/>
            <Icon t-if="!item_last" name="'chevron'" size="14" class="'hv-flip-rtl'"/>
        </li></ol></nav>`;
    static components = { Icon };
    static props = { items: Array };
    setup() { this.t = t; }
}

export class PageHeader extends Component {
    static template = xml`<header class="hv-page-header">
        <Breadcrumbs t-if="props.crumbs" items="props.crumbs"/>
        <div class="hv-page-header__row">
            <div class="hv-page-header__titles">
                <div class="hv-page-header__eyebrow" t-if="props.eyebrow" t-esc="props.eyebrow"/>
                <h1 class="hv-page-title"><t t-esc="props.title"/><t t-slot="badge"/></h1>
                <p t-if="props.subtitle" class="hv-page-subtitle" t-esc="props.subtitle"/>
            </div>
            <div class="hv-page-header__actions"><t t-slot="actions"/></div>
        </div>
    </header>`;
    static components = { Breadcrumbs };
    static props = { title: String, subtitle: { type: String, optional: true }, eyebrow: { type: String, optional: true },
        crumbs: { type: Array, optional: true }, slots: { optional: true } };
}

/** Accessible tab list (roving focus with arrow keys). */
export class Tabs extends Component {
    static template = xml`<div class="hv-tabs" role="tablist" t-on-keydown="onKey">
        <button t-foreach="props.tabs" t-as="tab" t-key="tab.id" role="tab" type="button"
            t-att-class="'hv-tab' + (tab.id === props.active ? ' is-active' : '')"
            t-att-aria-selected="tab.id === props.active ? 'true' : 'false'" t-att-tabindex="tab.id === props.active ? 0 : -1"
            t-on-click="() => props.onChange(tab.id)">
            <t t-esc="tab.label"/><span t-if="tab.count" class="hv-tab__count hv-num" t-esc="count(tab.count)"/>
        </button>
    </div>`;
    static props = { tabs: Array, active: String, onChange: Function };
    count(n) { return num(n); }
    onKey(ev) {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
        const ids = this.props.tabs.map((x) => x.id);
        let i = ids.indexOf(this.props.active);
        const rtl = document.documentElement.dir === "rtl";
        if (ev.key === "Home") i = 0;
        else if (ev.key === "End") i = ids.length - 1;
        else i += (ev.key === "ArrowRight") !== rtl ? 1 : -1;
        i = (i + ids.length) % ids.length;
        this.props.onChange(ids[i]);
        ev.currentTarget.querySelectorAll('[role="tab"]')[i]?.focus();
        ev.preventDefault();
    }
}

/** Segmented control (view switchers, small filters). */
export class Segmented extends Component {
    static template = xml`<div class="hv-segmented" role="radiogroup" t-att-aria-label="props.label or ''">
        <button t-foreach="props.options" t-as="o" t-key="o.id" type="button" role="radio"
            t-att-aria-checked="o.id === props.value ? 'true' : 'false'" t-att-class="o.id === props.value ? 'is-active' : ''"
            t-att-title="o.label" t-on-click="() => props.onChange(o.id)">
            <Icon t-if="o.icon" name="o.icon" size="16"/><span t-if="!o.iconOnly" t-esc="o.label"/>
        </button>
    </div>`;
    static components = { Icon };
    static props = { options: Array, value: String, onChange: Function, label: { type: String, optional: true } };
}
