/** @odoo-module */
import { Component, xml, useState, onWillUnmount, onWillUpdateProps } from "@odoo/owl";
import { Icon } from "./Icon";
import { StatusBadge, EmptyState } from "./basic";
import { t } from "../core/i18n";
import { money, num, pct, date, compact } from "../core/format";

export function formatCell(value, type, opts = {}) {
    switch (type) {
        case "money": return money(value, { showCode: false, digits: opts.digits ?? 0 });
        case "compact": return compact(value);
        case "num": return num(value, opts.digits ?? 0);
        case "pct": return pct(value, opts.digits ?? 0);
        case "date": return date(value, { hijri: opts.hijri });
        default: return value === null || value === undefined || value === "" ? "—" : String(value);
    }
}

/**
 * Sortable, paginated table. On narrow screens rows collapse into labelled cards
 * (CSS uses the data-label attribute), so no horizontal scrolling is needed.
 */
export class DataTable extends Component {
    static template = xml`<div class="hv-table-wrap">
        <t t-if="!props.rows.length">
            <EmptyState title="props.emptyTitle or t('common.empty_title')" text="props.emptyText or ''" icon="'list'"/>
        </t>
        <t t-else="">
        <div t-att-class="'hv-table-scroll' + (props.dense ? ' is-dense' : '')">
        <table class="hv-table">
            <caption t-if="props.caption" class="hv-sr-only" t-esc="props.caption"/>
            <thead><tr>
                <th t-foreach="props.columns" t-as="col" t-key="col.key" scope="col"
                    t-att-class="thClass(col)" t-att-aria-sort="ariaSort(col)">
                    <button t-if="col.sortable !== false" type="button" class="hv-th-btn" t-on-click="() => this.sortBy(col)">
                        <t t-esc="col.label"/><Icon name="'chevronDown'" size="14" class="sortIcon(col)"/>
                    </button>
                    <t t-else="" t-esc="col.label"/>
                </th>
            </tr></thead>
            <tbody>
                <tr t-foreach="pageRows" t-as="row" t-key="row[props.rowKey or 'id']"
                    t-att-class="(props.onRowClick ? 'is-clickable' : '') + (props.rowClass ? ' ' + props.rowClass(row) : '')"
                    t-att-tabindex="props.onRowClick ? 0 : undefined"
                    t-on-click="() => this.rowClick(row)" t-on-keydown="(ev) => this.rowKey(ev, row)">
                    <td t-foreach="props.columns" t-as="col" t-key="col.key" t-att-data-label="col.label" t-att-class="tdClass(col)">
                        <StatusBadge t-if="col.type === 'status'" status="value(row, col)" label="col.statusLabel ? col.statusLabel(row) : undefined"/>
                        <t t-elif="col.sub">
                            <span class="hv-cell-main" t-esc="display(row, col)"/>
                            <span class="hv-cell-sub" t-esc="col.sub(row)"/>
                        </t>
                        <t t-else="" t-esc="display(row, col)"/>
                    </td>
                </tr>
            </tbody>
            <tfoot t-if="props.totals"><tr>
                <td t-foreach="props.columns" t-as="col" t-key="col.key" t-att-data-label="col.label" t-att-class="tdClass(col)">
                    <strong t-esc="totalCell(col, col_index)"/>
                </td>
            </tr></tfoot>
        </table>
        </div>
        <div t-if="pages > 1" class="hv-pager">
            <span class="hv-pager__info hv-num" t-esc="pagerText"/>
            <div class="hv-pager__btns">
                <button class="hv-icon-btn" type="button" t-att-disabled="state.page === 0" t-att-aria-label="t('common.prev')"
                    t-on-click="() => this.state.page--"><Icon name="'chevron'" class="'hv-flip-ltr'" size="16"/></button>
                <button class="hv-icon-btn" type="button" t-att-disabled="state.page >= pages - 1" t-att-aria-label="t('common.next')"
                    t-on-click="() => this.state.page++"><Icon name="'chevron'" class="'hv-flip-rtl'" size="16"/></button>
            </div>
        </div>
        </t>
    </div>`;
    static components = { Icon, StatusBadge, EmptyState };
    static props = {
        columns: Array, rows: Array, rowKey: { type: String, optional: true }, onRowClick: { type: Function, optional: true },
        pageSize: { type: Number, optional: true }, emptyTitle: { type: String, optional: true }, emptyText: { type: String, optional: true },
        totals: { type: Object, optional: true }, caption: { type: String, optional: true }, dense: { type: Boolean, optional: true },
        rowClass: { type: Function, optional: true }, hijri: { type: Boolean, optional: true }, mobileCards: { type: Boolean, optional: true },
    };
    setup() {
        this.t = t;
        this.state = useState({ sortKey: null, dir: 1, page: 0 });
        onWillUpdateProps((np) => { if (np.rows !== this.props.rows && np.rows.length !== this.props.rows.length) this.state.page = 0; });
    }
    value(row, col) { return col.value ? col.value(row) : row[col.key]; }
    display(row, col) { return col.format ? col.format(row) : formatCell(this.value(row, col), col.type, { digits: col.digits, hijri: this.props.hijri }); }
    isNum(col) { return ["money", "num", "pct", "compact"].includes(col.type); }
    thClass(col) { return `${this.isNum(col) ? "is-num" : ""} ${col.hideMobile ? "hide-mobile" : ""} ${col.primary ? "is-primary" : ""}`; }
    tdClass(col) { return `${this.isNum(col) ? "is-num hv-num" : ""} ${col.hideMobile ? "hide-mobile" : ""} ${col.primary ? "is-primary" : ""} ${col.cellClass || ""}`; }
    ariaSort(col) { return this.state.sortKey === col.key ? (this.state.dir === 1 ? "ascending" : "descending") : undefined; }
    sortIcon(col) { return `hv-sort ${this.state.sortKey === col.key ? (this.state.dir === 1 ? "is-asc" : "is-desc") : ""}`; }
    sortBy(col) {
        if (this.state.sortKey === col.key) this.state.dir = -this.state.dir;
        else { this.state.sortKey = col.key; this.state.dir = this.isNum(col) ? -1 : 1; }
        this.state.page = 0;
    }
    get sorted() {
        const { sortKey, dir } = this.state;
        if (!sortKey) return this.props.rows;
        const col = this.props.columns.find((c) => c.key === sortKey);
        return [...this.props.rows].sort((a, b) => {
            const va = this.value(a, col), vb = this.value(b, col);
            if (va === vb) return 0;
            if (va === null || va === undefined) return 1;
            if (vb === null || vb === undefined) return -1;
            return (typeof va === "number" ? va - vb : String(va).localeCompare(String(vb))) * dir;
        });
    }
    get size() { return this.props.pageSize || 10; }
    get pages() { return Math.ceil(this.props.rows.length / this.size); }
    get pageRows() { const s = this.state.page * this.size; return this.sorted.slice(s, s + this.size); }
    get pagerText() {
        const s = this.state.page * this.size;
        return t("common.pager", { from: num(s + 1), to: num(Math.min(s + this.size, this.props.rows.length)), total: num(this.props.rows.length) });
    }
    totalCell(col, i) {
        if (i === 0) return t("common.total");
        const v = this.props.totals[col.key];
        return v === undefined ? "" : formatCell(v, col.type);
    }
    rowClick(row) { this.props.onRowClick?.(row); }
    rowKey(ev, row) { if (ev.key === "Enter" && this.props.onRowClick) this.props.onRowClick(row); }
}

/** Debounced search input. */
export class SearchInput extends Component {
    static template = xml`<label class="hv-search">
        <Icon name="'search'" size="16"/>
        <span class="hv-sr-only" t-esc="props.placeholder or t('common.search')"/>
        <input type="search" class="hv-search__input" t-att-placeholder="props.placeholder or t('common.search')"
            t-att-value="props.value or ''" t-on-input="onInput"/>
    </label>`;
    static components = { Icon };
    static props = { value: { type: String, optional: true }, onSearch: Function, placeholder: { type: String, optional: true }, delay: { type: Number, optional: true } };
    setup() { this.t = t; onWillUnmount(() => clearTimeout(this.timer)); }
    onInput(ev) {
        clearTimeout(this.timer);
        const v = ev.target.value;
        this.timer = setTimeout(() => this.props.onSearch(v), this.props.delay ?? 250);
    }
}

/**
 * Filter bar: search + select filters + chips. Filter values are owned by the page
 * (persisted in prefs so the state is restored when the user returns).
 */
export class FilterBar extends Component {
    static template = xml`<div class="hv-filterbar" role="search">
        <SearchInput t-if="props.onSearch" value="props.search" onSearch="props.onSearch" placeholder="props.placeholder"/>
        <label t-foreach="props.filters or []" t-as="f" t-key="f.key" class="hv-select">
            <span class="hv-sr-only" t-esc="f.label"/>
            <select t-on-change="(ev) => props.onFilter(f.key, ev.target.value)" t-att-aria-label="f.label">
                <option value="" t-esc="f.label + ': ' + t('common.all')"/>
                <option t-foreach="f.options" t-as="o" t-key="o.value" t-att-value="o.value" t-att-selected="props.values[f.key] === o.value" t-esc="o.label"/>
            </select>
            <Icon name="'chevronDown'" size="14"/>
        </label>
        <button t-if="hasActive" class="hv-btn hv-btn--ghost hv-btn--sm" type="button" t-on-click="() => props.onReset()">
            <Icon name="'close'" size="14"/><t t-esc="t('common.clear_filters')"/>
        </button>
        <div class="hv-filterbar__end"><t t-slot="default"/></div>
    </div>`;
    static components = { Icon, SearchInput };
    static props = {
        filters: { type: Array, optional: true }, values: { type: Object, optional: true }, onFilter: { type: Function, optional: true },
        onReset: { type: Function, optional: true }, search: { type: String, optional: true }, onSearch: { type: Function, optional: true },
        placeholder: { type: String, optional: true }, slots: { optional: true },
    };
    setup() { this.t = t; }
    get hasActive() { return this.props.onReset && (Object.values(this.props.values || {}).some(Boolean) || this.props.search); }
}

/** Export current (permission-filtered) rows. CSV is UTF-8 with BOM so Excel opens Arabic correctly. */
export class ExportMenu extends Component {
    static template = xml`<div class="hv-menu-wrap">
        <button class="hv-btn hv-btn--secondary hv-btn--sm" type="button" t-att-aria-expanded="state.open ? 'true' : 'false'"
            t-on-click="() => this.state.open = !this.state.open"><Icon name="'download'" size="16"/><span class="hide-mobile" t-esc="t('common.export')"/></button>
        <div t-if="state.open" class="hv-menu" role="menu">
            <button role="menuitem" type="button" t-on-click="csv"><t t-esc="t('common.export_excel')"/></button>
            <button role="menuitem" type="button" t-on-click="print"><t t-esc="t('common.export_pdf')"/></button>
        </div>
    </div>`;
    static components = { Icon };
    static props = { columns: Array, rows: Array, filename: String };
    setup() { this.t = t; this.state = useState({ open: false }); }
    csv() {
        const cols = this.props.columns.filter((c) => c.type !== "actions");
        const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const lines = [cols.map((c) => esc(c.label)).join(",")];
        for (const r of this.props.rows) {
            lines.push(cols.map((c) => esc(c.value ? c.value(r) : r[c.key])).join(","));
        }
        const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${this.props.filename}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.state.open = false;
        this.env.ui.toast(t("common.exported"));
    }
    print() { this.state.open = false; setTimeout(() => window.print(), 50); }
}
