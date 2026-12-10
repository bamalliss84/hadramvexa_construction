/** @odoo-module */
// Dependency-free SVG charts (shared by preview and Odoo).
// Rules: one y-axis, thin marks with 4px rounded data-ends, 2px gaps, legends for >= 2 series,
// hover tooltips, recessive grid, text in text tokens (never series colors), table fallback.
import { Component, xml, useState, useRef, onMounted, onWillUnmount } from "@odoo/owl";
import { t, isRTL } from "../core/i18n";
import { compact, money, num, pct } from "../core/format";
import { Icon } from "../components/Icon";

export const SERIES = ["var(--hv-series-1)", "var(--hv-series-2)", "var(--hv-series-3)", "var(--hv-series-4)"];
export const SEQ = ["var(--hv-seq-1)", "var(--hv-seq-2)", "var(--hv-seq-3)", "var(--hv-seq-4)", "var(--hv-seq-5)"];

function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function useWidth(refName, fallback = 560) {
    const ref = useRef(refName);
    const state = useState({ w: fallback });
    let ro;
    onMounted(() => {
        const measure = () => { if (ref.el) state.w = Math.max(240, Math.round(ref.el.clientWidth)); };
        measure();
        if (globalThis.ResizeObserver) { ro = new ResizeObserver(measure); ro.observe(ref.el); }
    });
    onWillUnmount(() => ro?.disconnect());
    return state;
}

function fmt(v, kind) {
    if (kind === "pct") return pct(v, 1);
    if (kind === "num") return num(v);
    if (kind === "money") return money(v);
    return compact(v);
}

/** Panel wrapper with title, legend slot, table toggle. */
export class ChartPanel extends Component {
    static template = xml`<section class="hv-card hv-chart-panel">
        <header class="hv-card__head">
            <div><h3 class="hv-card__title" t-esc="props.title"/><p t-if="props.subtitle" class="hv-card__sub" t-esc="props.subtitle"/></div>
            <button t-if="props.table" class="hv-icon-btn hv-icon-btn--sm" type="button" t-on-click="() => this.state.table = !this.state.table"
                t-att-aria-pressed="state.table ? 'true' : 'false'" t-att-title="t('chart.table_view')" t-att-aria-label="t('chart.table_view')">
                <Icon name="state.table ? 'chart' : 'list'" size="16"/></button>
        </header>
        <div class="hv-chart-panel__body">
            <t t-if="state.table and props.table">
                <table class="hv-table hv-table--mini">
                    <thead><tr><th t-foreach="props.table.head" t-as="h" t-key="h_index" t-esc="h"/></tr></thead>
                    <tbody><tr t-foreach="props.table.rows" t-as="r" t-key="r_index"><td t-foreach="r" t-as="c" t-key="c_index" t-att-class="c_index ? 'is-num hv-num' : ''" t-esc="c"/></tr></tbody>
                </table>
            </t>
            <t t-else=""><t t-slot="default"/></t>
        </div>
    </section>`;
    static components = { Icon };
    static props = { title: String, subtitle: { type: String, optional: true }, table: { type: Object, optional: true }, slots: { optional: true } };
    setup() { this.t = t; this.state = useState({ table: false }); }
}

export class Legend extends Component {
    static template = xml`<ul class="hv-legend">
        <li t-foreach="props.items" t-as="it" t-key="it_index"><span t-att-class="'hv-legend__key' + (it.line ? ' is-line' : '') + (it.dashed ? ' is-dashed' : '')" t-att-style="'--c:' + it.color"/><t t-esc="it.label"/></li>
    </ul>`;
    static props = { items: Array };
}

/**
 * Vertical grouped bar chart. series: [{label, values:[...]}], labels: [...]
 */
export class BarChart extends Component {
    static template = xml`<div class="hv-chart" t-ref="root">
        <Legend t-if="props.series.length > 1" items="legend"/>
        <svg t-att-width="size.w" t-att-height="H" role="img" t-att-aria-label="props.ariaLabel or ''" class="hv-chart__svg">
            <g t-foreach="ticks" t-as="tk" t-key="tk_index">
                <line t-att-x1="padS" t-att-x2="size.w - padE" t-att-y1="y(tk)" t-att-y2="y(tk)" class="hv-chart__grid"/>
                <text t-att-x="axisX" t-att-y="y(tk) + 4" class="hv-chart__axis" t-att-text-anchor="anchorAxis" t-esc="fmt(tk)"/>
            </g>
            <g t-foreach="props.labels" t-as="lab" t-key="lab_index">
                <rect t-att-x="groupX(lab_index)" t-att-y="padT" t-att-width="groupW" t-att-height="plotH" class="hv-chart__hit"
                    t-on-mouseenter="() => this.hover(lab_index)" t-on-mouseleave="() => this.hover(null)"/>
                <t t-foreach="props.series" t-as="s" t-key="s_index">
                    <path t-att-d="barPath(lab_index, s_index, s.values[lab_index])" t-att-fill="color(s_index)"
                        t-att-class="state.hover !== null and state.hover !== lab_index ? 'is-dim' : ''" pointer-events="none"/>
                </t>
                <text t-att-x="groupX(lab_index) + groupW / 2" t-att-y="H - 8" class="hv-chart__axis" text-anchor="middle" t-esc="short(lab)"/>
            </g>
        </svg>
        <div t-if="state.hover !== null" class="hv-tooltip" t-att-style="tipStyle">
            <strong t-esc="props.labels[state.hover]"/>
            <div t-foreach="props.series" t-as="s" t-key="s_index" class="hv-tooltip__row">
                <span class="hv-legend__key" t-att-style="'--c:' + color(s_index)"/><span t-esc="s.label"/><b class="hv-num" t-esc="fmtFull(s.values[state.hover])"/>
            </div>
        </div>
    </div>`;
    static components = { Legend };
    static props = { labels: Array, series: Array, height: { type: Number, optional: true }, kind: { type: String, optional: true },
        ariaLabel: { type: String, optional: true }, colors: { type: Array, optional: true } };
    setup() { this.state = useState({ hover: null }); this.size = useWidth("root"); }
    get H() { return this.props.height || 240; }
    get padT() { return 12; }
    get padB() { return 28; }
    get padS() { return isRTL() ? 8 : 52; }
    get padE() { return isRTL() ? 52 : 8; }
    get plotH() { return this.H - this.padT - this.padB; }
    get plotW() { return this.size.w - this.padS - this.padE; }
    get axisX() { return isRTL() ? this.size.w - 4 : 4; }
    get anchorAxis() { return isRTL() ? "end" : "start"; }
    get max() { return niceMax(Math.max(0, ...this.props.series.flatMap((s) => s.values))); }
    get ticks() { return [0, 0.25, 0.5, 0.75, 1].map((f) => f * this.max); }
    get legend() { return this.props.series.map((s, i) => ({ label: s.label, color: this.color(i) })); }
    color(i) { return (this.props.colors || SERIES)[i % 4]; }
    y(v) { return this.padT + this.plotH - (v / this.max) * this.plotH; }
    get groupW() { return this.plotW / this.props.labels.length; }
    groupX(i) {
        const idx = isRTL() ? this.props.labels.length - 1 - i : i;
        return this.padS + idx * this.groupW;
    }
    barPath(gi, si, v) {
        const n = this.props.series.length;
        const inner = Math.min(this.groupW * 0.7, n * 28);
        const bw = (inner - (n - 1) * 2) / n;
        const order = isRTL() ? n - 1 - si : si;
        const x = this.groupX(gi) + (this.groupW - inner) / 2 + order * (bw + 2);
        const y0 = this.y(0), y1 = this.y(Math.max(0, v || 0));
        const r = Math.min(4, bw / 2, y0 - y1);
        if (y0 - y1 < 0.5) return "";
        return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + r}V${y0}Z`;
    }
    fmt(v) { return fmt(v, this.props.kind === "pct" ? "pct" : "compact"); }
    fmtFull(v) { return fmt(v, this.props.kind || "money"); }
    short(l) { return l.length > 12 ? l.slice(0, 11) + "…" : l; }
    hover(i) { this.state.hover = i; }
    get tipStyle() {
        const x = this.groupX(this.state.hover) + this.groupW / 2;
        return `inset-inline-start:${Math.min(Math.max(isRTL() ? this.size.w - x : x, 80), this.size.w - 80)}px;top:8px`;
    }
}

/** Line chart with crosshair tooltip. series: [{label, values, dashed?}] */
export class LineChart extends Component {
    static template = xml`<div class="hv-chart" t-ref="root">
        <Legend t-if="props.series.length > 1" items="legend"/>
        <svg t-att-width="size.w" t-att-height="H" role="img" t-att-aria-label="props.ariaLabel or ''" class="hv-chart__svg"
            t-on-mousemove="move" t-on-mouseleave="() => this.state.hover = null">
            <g t-foreach="ticks" t-as="tk" t-key="tk_index">
                <line t-att-x1="padS" t-att-x2="size.w - padE" t-att-y1="y(tk)" t-att-y2="y(tk)" class="hv-chart__grid"/>
                <text t-att-x="axisX" t-att-y="y(tk) + 4" class="hv-chart__axis" t-att-text-anchor="anchorAxis" t-esc="fmt(tk)"/>
            </g>
            <t t-foreach="props.labels" t-as="lab" t-key="lab_index">
                <text t-if="showLabel(lab_index)" t-att-x="x(lab_index)" t-att-y="H - 8" class="hv-chart__axis" text-anchor="middle" t-esc="lab"/>
            </t>
            <path t-if="props.area" t-att-d="areaPath(props.series[0].values)" fill="var(--hv-series-1)" opacity="0.10"/>
            <path t-foreach="props.series" t-as="s" t-key="s_index" t-att-d="linePath(s.values)" fill="none" t-att-stroke="color(s_index)"
                stroke-width="2" stroke-linejoin="round" stroke-linecap="round" t-att-stroke-dasharray="s.dashed ? '5 4' : undefined"/>
            <t t-if="state.hover !== null">
                <line t-att-x1="x(state.hover)" t-att-x2="x(state.hover)" t-att-y1="padT" t-att-y2="padT + plotH" class="hv-chart__cross"/>
                <t t-foreach="props.series" t-as="s" t-key="s_index">
                    <circle t-if="s.values[state.hover] !== null" t-att-cx="x(state.hover)" t-att-cy="y(s.values[state.hover])" r="4.5"
                        t-att-fill="color(s_index)" stroke="var(--hv-surface)" stroke-width="2"/>
                </t>
            </t>
        </svg>
        <div t-if="state.hover !== null" class="hv-tooltip" t-att-style="tipStyle">
            <strong t-esc="props.labels[state.hover]"/>
            <div t-foreach="props.series" t-as="s" t-key="s_index" class="hv-tooltip__row">
                <span class="hv-legend__key is-line" t-att-style="'--c:' + color(s_index)"/><span t-esc="s.label"/><b class="hv-num" t-esc="fmtFull(s.values[state.hover])"/>
            </div>
        </div>
    </div>`;
    static components = { Legend };
    static props = { labels: Array, series: Array, height: { type: Number, optional: true }, kind: { type: String, optional: true },
        area: { type: Boolean, optional: true }, ariaLabel: { type: String, optional: true }, max: { type: Number, optional: true } };
    setup() { this.state = useState({ hover: null }); this.size = useWidth("root"); }
    get H() { return this.props.height || 240; }
    get padT() { return 12; }
    get padS() { return isRTL() ? 12 : 52; }
    get padE() { return isRTL() ? 52 : 12; }
    get plotH() { return this.H - this.padT - 28; }
    get plotW() { return this.size.w - this.padS - this.padE; }
    get axisX() { return isRTL() ? this.size.w - 4 : 4; }
    get anchorAxis() { return isRTL() ? "end" : "start"; }
    get max() { return this.props.max || niceMax(Math.max(0, ...this.props.series.flatMap((s) => s.values.filter((v) => v !== null)))); }
    get ticks() { return [0, 0.25, 0.5, 0.75, 1].map((f) => f * this.max); }
    get legend() { return this.props.series.map((s, i) => ({ label: s.label, color: this.color(i), line: true, dashed: s.dashed })); }
    color(i) { return SERIES[i % 4]; }
    x(i) {
        const n = this.props.labels.length - 1 || 1;
        const f = i / n;
        return this.padS + (isRTL() ? 1 - f : f) * this.plotW;
    }
    y(v) { return this.padT + this.plotH - (v / this.max) * this.plotH; }
    linePath(vals) {
        let d = "", pen = false;
        vals.forEach((v, i) => {
            if (v === null || v === undefined) { pen = false; return; }
            d += `${pen ? "L" : "M"}${this.x(i).toFixed(1)},${this.y(v).toFixed(1)}`;
            pen = true;
        });
        return d;
    }
    areaPath(vals) {
        const pts = vals.map((v, i) => (v === null ? null : [this.x(i), this.y(v)])).filter(Boolean);
        if (!pts.length) return "";
        return `M${pts[0][0]},${this.y(0)}` + pts.map((p) => `L${p[0]},${p[1]}`).join("") + `L${pts[pts.length - 1][0]},${this.y(0)}Z`;
    }
    showLabel(i) { const n = this.props.labels.length; const step = Math.ceil(n / Math.max(2, Math.floor(this.plotW / 70))); return i % step === 0 || i === n - 1; }
    fmt(v) { return fmt(v, this.props.kind === "pct" ? "pct" : "compact"); }
    fmtFull(v) { return v === null || v === undefined ? "—" : fmt(v, this.props.kind || "money"); }
    move(ev) {
        const rect = ev.currentTarget.getBoundingClientRect();
        const px = ev.clientX - rect.left;
        const n = this.props.labels.length - 1 || 1;
        let f = (px - this.padS) / this.plotW;
        if (isRTL()) f = 1 - f;
        this.state.hover = Math.max(0, Math.min(n, Math.round(f * n)));
    }
    get tipStyle() {
        const x = this.x(this.state.hover);
        const fromStart = isRTL() ? this.size.w - x : x;
        const flip = fromStart > this.size.w / 2;
        return flip ? `inset-inline-end:${this.size.w - fromStart + 12}px;top:8px` : `inset-inline-start:${fromStart + 12}px;top:8px`;
    }
}

/** Donut with direct labels in the legend (value + share). items: [{label, value, color?}] */
export class DonutChart extends Component {
    static template = xml`<div class="hv-donut">
        <svg t-att-width="S" t-att-height="S" t-att-viewBox="'0 0 ' + S + ' ' + S" role="img" t-att-aria-label="props.ariaLabel or ''">
            <circle t-att-cx="S/2" t-att-cy="S/2" t-att-r="R" fill="none" stroke="var(--hv-grid)" t-att-stroke-width="W"/>
            <circle t-foreach="arcs" t-as="a" t-key="a_index" t-att-cx="S/2" t-att-cy="S/2" t-att-r="R" fill="none" t-att-stroke="a.color" t-att-stroke-width="W"
                t-att-stroke-dasharray="a.dash" t-att-stroke-dashoffset="a.offset" t-att-transform="'rotate(-90 ' + S/2 + ' ' + S/2 + ')'"
                t-att-class="state.hover !== null and state.hover !== a_index ? 'is-dim' : ''"
                t-on-mouseenter="() => this.state.hover = a_index" t-on-mouseleave="() => this.state.hover = null"/>
            <text t-att-x="S/2" t-att-y="S/2 - 2" text-anchor="middle" class="hv-donut__total hv-num" t-esc="centerValue"/>
            <text t-att-x="S/2" t-att-y="S/2 + 16" text-anchor="middle" class="hv-donut__cap" t-esc="centerLabel"/>
        </svg>
        <ul class="hv-donut__legend">
            <li t-foreach="props.items" t-as="it" t-key="it_index" t-att-class="state.hover === it_index ? 'is-active' : ''"
                t-on-mouseenter="() => this.state.hover = it_index" t-on-mouseleave="() => this.state.hover = null">
                <span class="hv-legend__key" t-att-style="'--c:' + color(it_index)"/>
                <span class="hv-donut__lab" t-esc="it.label"/>
                <b class="hv-num" t-esc="fmtVal(it.value)"/>
                <span class="hv-donut__share hv-num" t-esc="share(it.value)"/>
            </li>
        </ul>
    </div>`;
    static props = { items: Array, size: { type: Number, optional: true }, kind: { type: String, optional: true },
        centerLabel: { type: String, optional: true }, ariaLabel: { type: String, optional: true } };
    setup() { this.state = useState({ hover: null }); }
    get S() { return this.props.size || 168; }
    get W() { return 18; }
    get R() { return this.S / 2 - this.W / 2 - 2; }
    get total() { return this.props.items.reduce((a, b) => a + b.value, 0); }
    color(i) { return this.props.items[i].color || SERIES[i % 4]; }
    get arcs() {
        const len = 2 * Math.PI * this.R;
        let acc = 0;
        const gap = this.props.items.filter((x) => x.value > 0).length > 1 ? 2 : 0;
        return this.props.items.map((it, i) => {
            const l = this.total ? (it.value / this.total) * len : 0;
            const a = { color: this.color(i), dash: `${Math.max(0, l - gap)} ${len}`, offset: -acc };
            acc += l;
            return a;
        });
    }
    get centerValue() {
        if (this.state.hover !== null) return this.fmtVal(this.props.items[this.state.hover].value);
        return this.fmtVal(this.total);
    }
    get centerLabel() { return this.state.hover !== null ? this.props.items[this.state.hover].label : (this.props.centerLabel || t("common.total")); }
    fmtVal(v) { return this.props.kind === "money" ? compact(v) : num(v); }
    share(v) { return this.total ? pct((v / this.total) * 100) : "—"; }
}

/** Horizontal bars, sorted, with direct value labels. items: [{label, value, sub?, path?, tone?}] */
export class HBarChart extends Component {
    static template = xml`<ul class="hv-hbar">
        <li t-foreach="props.items" t-as="it" t-key="it_index">
            <div class="hv-hbar__head">
                <a t-if="it.path" class="hv-hbar__label" t-att-href="env.router.href(it.path)" t-esc="it.label"/>
                <span t-else="" class="hv-hbar__label" t-esc="it.label"/>
                <b class="hv-num" t-esc="fmtVal(it.value)"/>
            </div>
            <div class="hv-hbar__track"><span t-att-class="'hv-hbar__fill' + (it.tone ? ' hv-fill-' + it.tone : '')" t-att-style="'inline-size:' + w(it.value) + '%'"/></div>
            <div t-if="it.sub" class="hv-hbar__sub" t-esc="it.sub"/>
        </li>
    </ul>`;
    static props = { items: Array, kind: { type: String, optional: true } };
    get max() { return Math.max(1, ...this.props.items.map((x) => Math.abs(x.value))); }
    w(v) { return Math.max(1.5, (Math.abs(v) / this.max) * 100); }
    fmtVal(v) { return fmt(v, this.props.kind || "money"); }
}

/** Single stacked bar for ordinal buckets (aging) using the sequential ramp. */
export class StackedBar extends Component {
    static template = xml`<div class="hv-stacked">
        <div class="hv-stacked__bar" role="img" t-att-aria-label="props.ariaLabel or ''">
            <t t-foreach="props.items" t-as="it" t-key="it_index">
                <span t-if="it.value > 0" t-att-style="'flex-grow:' + it.value + ';background:' + color(it_index)"
                    t-att-title="it.label + ': ' + fmtVal(it.value)" t-att-class="state.hover !== null and state.hover !== it_index ? 'is-dim' : ''"/>
            </t>
        </div>
        <ul class="hv-stacked__legend">
            <li t-foreach="props.items" t-as="it" t-key="it_index" t-on-mouseenter="() => this.state.hover = it_index" t-on-mouseleave="() => this.state.hover = null">
                <span class="hv-legend__key" t-att-style="'--c:' + color(it_index)"/>
                <span t-esc="it.label"/>
                <b class="hv-num" t-esc="fmtVal(it.value)"/>
                <small t-if="it.count !== undefined" class="hv-num" t-esc="'(' + it.count + ')'"/>
            </li>
        </ul>
    </div>`;
    static props = { items: Array, ariaLabel: { type: String, optional: true }, colors: { type: Array, optional: true } };
    setup() { this.state = useState({ hover: null }); }
    color(i) {
        if (this.props.colors) return this.props.colors[i];
        const n = this.props.items.length;
        return SEQ[Math.round((i / Math.max(1, n - 1)) * (SEQ.length - 2)) + 1];
    }
    fmtVal(v) { return compact(v); }
}
