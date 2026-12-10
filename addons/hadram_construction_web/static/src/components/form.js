/** @odoo-module */
// SmartForm: schema-driven form with inline validation, read-only context chips and dirty tracking.
import { Component, xml, useState } from "@odoo/owl";
import { Icon } from "./Icon";
import { t } from "../core/i18n";

export class FormField extends Component {
    static template = xml`<div t-att-class="'hv-field' + (props.error ? ' has-error' : '') + (props.field.wide ? ' is-wide' : '')">
        <label class="hv-field__label" t-att-for="id"><t t-esc="props.field.label"/><span t-if="props.field.required" class="hv-req" aria-hidden="true"> *</span></label>
        <t t-if="props.field.type === 'select'">
            <div class="hv-select hv-select--block">
                <select t-att-id="id" class="hv-input" t-att-value="props.value" t-on-change="change" t-att-aria-invalid="props.error ? 'true' : 'false'" t-att-aria-describedby="props.error ? id + '-err' : undefined">
                    <option value="" t-esc="t('form.select')"/>
                    <option t-foreach="props.field.options" t-as="o" t-key="o.value" t-att-value="o.value" t-att-selected="o.value == props.value" t-esc="o.label"/>
                </select><Icon name="'chevronDown'" size="14"/>
            </div>
        </t>
        <textarea t-elif="props.field.type === 'textarea'" t-att-id="id" class="hv-input" rows="3" t-att-value="props.value or ''" t-on-input="change"
            t-att-aria-invalid="props.error ? 'true' : 'false'"/>
        <div t-else="" class="hv-input-wrap">
            <input t-att-id="id" class="hv-input" t-att-class="props.field.type === 'number' ? 'hv-num' : ''" t-att-type="props.field.type or 'text'"
                t-att-value="props.value === null or props.value === undefined ? '' : props.value" t-att-min="props.field.min" t-att-step="props.field.step" t-att-inputmode="props.field.type === 'number' ? 'decimal' : undefined"
                t-on-input="change" t-att-aria-invalid="props.error ? 'true' : 'false'" t-att-aria-describedby="props.error ? id + '-err' : undefined"/>
            <span t-if="props.field.suffix" class="hv-input-suffix" t-esc="props.field.suffix"/>
        </div>
        <span t-if="props.error" class="hv-field__error" t-att-id="id + '-err'" role="alert" t-esc="props.error"/>
        <span t-elif="props.field.help" class="hv-field__help" t-esc="props.field.help"/>
    </div>`;
    static components = { Icon };
    static props = { field: Object, value: { optional: true }, error: { type: String, optional: true }, onChange: Function };
    setup() { this.t = t; this.id = `hv-f-${this.props.field.name}-${Math.random().toString(36).slice(2, 7)}`; }
    change(ev) {
        let v = ev.target.value;
        if (this.props.field.type === "number") v = v === "" ? null : Number(v);
        this.props.onChange(this.props.field.name, v);
    }
}

/**
 * fields: [{name, label, type, required, min, options, help, wide, validate(v, values) -> error}]
 * context: [{label, value}] rendered read-only (project / stage / contract / cost code passed automatically).
 */
export class SmartForm extends Component {
    static template = xml`<form class="hv-form" t-on-submit.prevent="submit" novalidate="">
        <div t-if="props.context and props.context.length" class="hv-context">
            <div class="hv-context__title"><Icon name="'link'" size="14"/><t t-esc="t('form.context_title')"/></div>
            <dl><div t-foreach="props.context" t-as="c" t-key="c_index"><dt t-esc="c.label"/><dd t-esc="c.value"/></div></dl>
        </div>
        <div class="hv-form__grid">
            <FormField t-foreach="props.fields" t-as="f" t-key="f.name" field="f" value="state.values[f.name]" error="state.errors[f.name]" onChange.bind="set"/>
        </div>
        <div t-if="state.serverError" class="hv-alert hv-tone-danger" role="alert"><Icon name="'alert'" size="16"/><span t-esc="state.serverError"/></div>
        <div class="hv-form__actions">
            <button type="button" class="hv-btn hv-btn--ghost" t-on-click="() => props.onCancel()" t-esc="t('common.cancel')"/>
            <button type="submit" class="hv-btn hv-btn--primary" t-att-disabled="state.saving">
                <span t-if="state.saving" class="hv-spinner" aria-hidden="true"/><t t-esc="props.submitLabel or t('common.save')"/>
            </button>
        </div>
    </form>`;
    static components = { FormField, Icon };
    static props = { fields: Array, values: { type: Object, optional: true }, context: { type: Array, optional: true }, onSubmit: Function,
        onCancel: Function, submitLabel: { type: String, optional: true }, onDirty: { type: Function, optional: true } };
    setup() {
        this.t = t;
        this.state = useState({ values: { ...(this.props.values || {}) }, errors: {}, saving: false, serverError: null, dirty: false });
    }
    validateField(f, v) {
        if (f.required && (v === null || v === undefined || v === "")) return t("validation.required");
        if (f.type === "number" && v !== null && v !== undefined && f.min !== undefined && v < f.min) return t("validation.min", { min: f.min });
        return f.validate?.(v, this.state.values) || null;
    }
    set(name, v) {
        this.state.values[name] = v;
        this.state.dirty = true;
        this.props.onDirty?.(true);
        const f = this.props.fields.find((x) => x.name === name);
        if (this.state.errors[name]) this.state.errors[name] = this.validateField(f, v);
    }
    async submit() {
        const errors = {};
        for (const f of this.props.fields) { const e = this.validateField(f, this.state.values[f.name]); if (e) errors[f.name] = e; }
        this.state.errors = errors;
        if (Object.keys(errors).length) return;
        this.state.saving = true;
        this.state.serverError = null;
        try {
            await this.props.onSubmit({ ...this.state.values });
            this.state.dirty = false;
            this.props.onDirty?.(false);
        } catch (e) {
            this.state.serverError = e.message;
        } finally {
            this.state.saving = false;
        }
    }
}
