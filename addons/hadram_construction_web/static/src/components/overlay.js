/** @odoo-module */
// Modal, Drawer, ConfirmDialog and Toasts, driven by a small UI service (env.ui).
import { Component, xml, reactive, useRef, useState, onMounted, onWillUnmount } from "@odoo/owl";
import { Icon } from "./Icon";
import { t } from "../core/i18n";

let uid = 0;
export function createUI() {
    const ui = reactive({
        toasts: [],
        confirmState: null,
        toast(message, type = "success", timeout = 3800) {
            const id = ++uid;
            ui.toasts.push({ id, message, type });
            if (timeout) setTimeout(() => ui.dismiss(id), timeout);
            return id;
        },
        dismiss(id) {
            const i = ui.toasts.findIndex((x) => x.id === id);
            if (i >= 0) ui.toasts.splice(i, 1);
        },
        confirm(opts) {
            return new Promise((resolve) => {
                ui.confirmState = { ...opts, resolve };
            });
        },
    });
    return ui;
}

/** Traps focus inside an overlay, restores it on close, closes on Escape. */
function useOverlay(refName, onClose) {
    const ref = useRef(refName);
    let previous;
    const onKey = (ev) => {
        if (ev.key === "Escape") { ev.stopPropagation(); onClose(); return; }
        if (ev.key !== "Tab" || !ref.el) return;
        const f = ref.el.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { last.focus(); ev.preventDefault(); }
        else if (!ev.shiftKey && document.activeElement === last) { first.focus(); ev.preventDefault(); }
    };
    onMounted(() => {
        previous = document.activeElement;
        document.addEventListener("keydown", onKey, true);
        const target = ref.el?.querySelector("[data-autofocus]") || ref.el?.querySelector("input,select,textarea,button");
        target?.focus();
        document.body.classList.add("hv-no-scroll");
    });
    onWillUnmount(() => {
        document.removeEventListener("keydown", onKey, true);
        document.body.classList.remove("hv-no-scroll");
        previous?.focus?.();
    });
    return ref;
}

export class Modal extends Component {
    static template = xml`<div class="hv-overlay" t-on-click.self="() => props.onClose()">
        <div t-ref="panel" t-att-class="'hv-modal hv-modal--' + (props.size or 'md')" role="dialog" aria-modal="true" t-att-aria-label="props.title">
            <header class="hv-modal__head">
                <h2 t-esc="props.title"/>
                <button class="hv-icon-btn" type="button" t-att-aria-label="t('common.close')" t-on-click="() => props.onClose()"><Icon name="'close'"/></button>
            </header>
            <div class="hv-modal__body"><t t-slot="default"/></div>
            <footer t-if="props.slots and props.slots.footer" class="hv-modal__foot"><t t-slot="footer"/></footer>
        </div>
    </div>`;
    static components = { Icon };
    static props = { title: String, onClose: Function, size: { type: String, optional: true }, slots: { optional: true } };
    setup() { this.t = t; useOverlay("panel", () => this.props.onClose()); }
}

export class Drawer extends Component {
    static template = xml`<div class="hv-overlay hv-overlay--drawer" t-on-click.self="() => props.onClose()">
        <aside t-ref="panel" t-att-class="'hv-drawer' + (props.wide ? ' hv-drawer--wide' : '')" role="dialog" aria-modal="true" t-att-aria-label="props.title">
            <header class="hv-drawer__head">
                <div><div t-if="props.eyebrow" class="hv-page-header__eyebrow" t-esc="props.eyebrow"/><h2 t-esc="props.title"/></div>
                <button class="hv-icon-btn" type="button" t-att-aria-label="t('common.close')" t-on-click="() => props.onClose()"><Icon name="'close'"/></button>
            </header>
            <div class="hv-drawer__body"><t t-slot="default"/></div>
            <footer t-if="props.slots and props.slots.footer" class="hv-drawer__foot"><t t-slot="footer"/></footer>
        </aside>
    </div>`;
    static components = { Icon };
    static props = { title: String, onClose: Function, eyebrow: { type: String, optional: true }, wide: { type: Boolean, optional: true }, slots: { optional: true } };
    setup() { this.t = t; useOverlay("panel", () => this.props.onClose()); }
}

export class ConfirmHost extends Component {
    static template = xml`<t t-if="state.confirmState">
        <Modal title="state.confirmState.title" onClose="() => this.close(false)" size="'sm'">
            <p class="hv-confirm__text" t-esc="state.confirmState.body"/>
            <label t-if="state.confirmState.reason" class="hv-field">
                <span class="hv-field__label"><t t-esc="t('common.reason')"/> <span class="hv-req">*</span></span>
                <textarea class="hv-input" rows="3" t-ref="reason" t-on-input="(ev) => this.reason = ev.target.value"/>
                <span t-if="error" class="hv-field__error" t-esc="error"/>
            </label>
            <t t-set-slot="footer">
                <button class="hv-btn hv-btn--ghost" type="button" t-on-click="() => this.close(false)" t-esc="t('common.cancel')"/>
                <button t-att-class="'hv-btn ' + (state.confirmState.danger ? 'hv-btn--danger' : 'hv-btn--primary')" type="button" data-autofocus=""
                    t-on-click="() => this.close(true)" t-esc="state.confirmState.confirmLabel or t('common.confirm')"/>
            </t>
        </Modal>
    </t>`;
    static components = { Modal };
    static props = {};
    setup() { this.t = t; this.state = useState(this.env.ui); this.reason = ""; this.error = ""; }
    close(ok) {
        const c = this.state.confirmState;
        if (ok && c.reason && !this.reason.trim()) { this.error = t("validation.required"); this.render(); return; }
        this.state.confirmState = null;
        c.resolve(ok ? (c.reason ? this.reason.trim() : true) : false);
        this.reason = ""; this.error = "";
    }
}

export class ToastHost extends Component {
    static template = xml`<div class="hv-toasts" aria-live="polite" aria-atomic="false">
        <div t-foreach="ui.toasts" t-as="toast" t-key="toast.id" t-att-class="'hv-toast hv-tone-' + tone(toast.type)" role="status">
            <Icon name="toast.type === 'error' ? 'alert' : toast.type === 'info' ? 'info' : 'check'" size="18"/>
            <span t-esc="toast.message"/>
            <button class="hv-icon-btn hv-icon-btn--sm" type="button" t-att-aria-label="t('common.close')" t-on-click="() => ui.dismiss(toast.id)"><Icon name="'close'" size="14"/></button>
        </div>
    </div>`;
    static components = { Icon };
    static props = {};
    setup() { this.t = t; this.ui = useState(this.env.ui); }
    tone(type) { return { success: "success", error: "danger", info: "info", warning: "warning" }[type] || "info"; }
}
