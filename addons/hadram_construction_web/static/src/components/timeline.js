/** @odoo-module */
import { Component, xml } from "@odoo/owl";
import { Icon } from "./Icon";
import { StatusBadge, ProgressBar } from "./basic";
import { t } from "../core/i18n";
import { money, date, pct, num } from "../core/format";
import { tone } from "../core/status";

/**
 * Generic vertical timeline used by ActivityLog, AuditTimeline and FinancialEventTimeline.
 * item: {id, date, title, text?, amount?, status?, icon?, path?, meta?, future?, user?}
 */
export class Timeline extends Component {
    static template = xml`<ol t-att-class="'hv-timeline' + (props.compact ? ' is-compact' : '')">
        <li t-foreach="props.items" t-as="it" t-key="it.id" t-att-class="'hv-timeline__item' + (it.future ? ' is-future' : '') + (it.status ? ' hv-tone-' + toneOf(it.status) : '')">
            <span class="hv-timeline__dot" aria-hidden="true"><Icon name="it.icon or 'activity'" size="14"/></span>
            <div class="hv-timeline__body">
                <div class="hv-timeline__head">
                    <a t-if="it.path" class="hv-timeline__title" t-att-href="env.router.href(it.path)" t-esc="it.title"/>
                    <button t-elif="it.onOpen" class="hv-timeline__title hv-link-btn" type="button" t-on-click="() => it.onOpen()" t-esc="it.title"/>
                    <span t-else="" class="hv-timeline__title" t-esc="it.title"/>
                    <span t-if="it.amount !== undefined" t-att-class="'hv-timeline__amount hv-num' + (it.amount lt 0 ? ' is-neg' : '')" t-esc="amount(it.amount)"/>
                </div>
                <p t-if="it.text" class="hv-timeline__text" t-esc="it.text"/>
                <div class="hv-timeline__meta">
                    <span t-if="it.date" class="hv-num" t-esc="fmtDate(it.date)"/>
                    <span t-if="it.user" t-esc="it.user"/>
                    <span t-if="it.meta" t-esc="it.meta"/>
                    <StatusBadge t-if="it.status and it.showStatus !== false" status="it.status"/>
                </div>
            </div>
        </li>
    </ol>`;
    static components = { Icon, StatusBadge };
    static props = { items: Array, compact: { type: Boolean, optional: true }, hijri: { type: Boolean, optional: true } };
    toneOf(s) { return tone(s); }
    amount(v) { return money(v, { digits: 2 }); }
    fmtDate(d) { return date(d, { hijri: this.props.hijri, withTime: d.length > 10 }); }
}

/** Horizontal stage strip: weight-proportional segments, parallel stages allowed. */
export class StageTimeline extends Component {
    static template = xml`<div class="hv-stage-strip" role="list" t-att-aria-label="t('project.stages')">
        <button t-foreach="props.stages" t-as="s" t-key="s.id" type="button" role="listitem"
            t-att-class="'hv-stage-strip__seg hv-tone-' + toneOf(s.status)" t-att-style="'flex-grow:' + s.weight"
            t-att-title="label(s)" t-on-click="() => props.onOpen and props.onOpen(s)">
            <span class="hv-stage-strip__fill" t-att-style="'inline-size:' + s.progress + '%'"/>
            <span class="hv-stage-strip__name" t-esc="s.name"/>
        </button>
    </div>`;
    static props = { stages: Array, onOpen: { type: Function, optional: true } };
    setup() { this.t = t; }
    toneOf(s) { return tone(s); }
    label(s) { return `${s.name} — ${pct(s.progress)} · ${t("stage.weight")} ${num(s.weight)}%`; }
}

/** Shows original / settled / remaining for an open balance item. */
export class SettlementProgress extends Component {
    static template = xml`<div class="hv-settle">
        <div class="hv-settle__bar" role="img" t-att-aria-label="t('balance.settled_pct') + ' ' + pctText">
            <span class="hv-settle__done" t-att-style="'inline-size:' + p + '%'"/>
        </div>
        <dl class="hv-settle__legend">
            <div><dt t-esc="t('balance.original')"/><dd class="hv-num" t-esc="m(props.original)"/></div>
            <div><dt><span class="hv-key hv-key--done"/><t t-esc="t('balance.settled')"/></dt><dd class="hv-num" t-esc="m(props.settled)"/></div>
            <div><dt><span class="hv-key"/><t t-esc="t('balance.remaining')"/></dt><dd class="hv-num" t-esc="m(props.original - props.settled)"/></div>
            <div><dt t-esc="t('balance.settled_pct')"/><dd class="hv-num" t-esc="pctText"/></div>
        </dl>
    </div>`;
    static props = { original: Number, settled: Number, currency: { type: String, optional: true } };
    setup() { this.t = t; }
    get p() { return this.props.original ? Math.min(100, (this.props.settled / this.props.original) * 100) : 0; }
    get pctText() { return pct(this.p, this.p % 1 ? 1 : 0); }
    m(v) { return money(v, { currency: this.props.currency || "SAR" }); }
}

/** Workflow state bar with permitted actions (server re-validates every action). */
export class ApprovalBar extends Component {
    static template = xml`<div class="hv-approval">
        <ol class="hv-approval__steps">
            <li t-foreach="steps" t-as="s" t-key="s" t-att-class="stepClass(s)">
                <span class="hv-approval__dot"><Icon t-if="isDone(s)" name="'check'" size="12"/></span>
                <span t-esc="t('status.' + s)"/>
            </li>
        </ol>
        <div class="hv-approval__actions">
            <button t-foreach="props.actions" t-as="a" t-key="a.id" type="button"
                t-att-class="'hv-btn hv-btn--sm ' + (a.style or 'hv-btn--secondary')" t-att-disabled="a.disabled"
                t-att-title="a.reason or ''" t-on-click="() => props.onAction(a.id)" t-esc="a.label"/>
        </div>
    </div>`;
    static components = { Icon };
    static props = { state: String, actions: Array, onAction: Function, steps: { type: Array, optional: true } };
    setup() { this.t = t; }
    get steps() { return this.props.steps || ["draft", "submitted", "under_review", "approved", "executed"]; }
    idx(s) { return this.steps.indexOf(s); }
    isDone(s) { return this.idx(s) < this.idx(this.props.state) || (this.props.state === "executed" && s === "executed"); }
    stepClass(s) {
        if (["rejected", "cancelled"].includes(this.props.state)) return s === "draft" ? "is-current is-bad" : "";
        return this.isDone(s) ? "is-done" : s === this.props.state ? "is-current" : "";
    }
}

/** Closing checklist with blocker reasons and required actions. */
export class ClosingChecklist extends Component {
    static template = xml`<ul class="hv-checklist">
        <li t-foreach="props.items" t-as="it" t-key="it.id" t-att-class="'hv-checklist__item hv-tone-' + toneOf(it.state)">
            <span class="hv-checklist__icon"><Icon name="icon(it.state)" size="16"/></span>
            <div class="hv-checklist__body">
                <div class="hv-checklist__head">
                    <strong t-esc="it.label"/>
                    <span t-if="it.blocking and it.state !== 'done'" class="hv-chip hv-chip--danger" t-esc="t('closing.blocking')"/>
                    <StatusBadge status="it.state"/>
                </div>
                <p t-if="it.reason" class="hv-checklist__reason" t-esc="it.reason"/>
                <p t-if="it.action and it.state !== 'done'" class="hv-checklist__action"><Icon name="'chevron'" size="12" class="'hv-flip-rtl'"/><t t-esc="it.action"/></p>
                <a t-if="it.path and it.state !== 'done'" class="hv-link" t-att-href="env.router.href(it.path)" t-esc="t('common.open_details')"/>
            </div>
        </li>
    </ul>`;
    static components = { Icon, StatusBadge };
    static props = { items: Array };
    setup() { this.t = t; }
    toneOf(s) { return tone(s); }
    icon(s) { return { done: "check", blocked: "alert", pending: "clock", exception: "flag", na: "info" }[s] || "info"; }
}
