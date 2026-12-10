// Demo configuration: accounting mapping, policies, account lifecycle matrix, roles and permissions.

export const MAPPING_KEYS = [
    ["contract_revenue", "4100", "income"],
    ["contract_assets", "1350", "asset_current"],
    ["contract_liabilities", "2320", "liability_current"],
    ["customer_advances", "2310", "liability_current"],
    ["customer_retention", "1340", "asset_current"],
    ["subcontract_advances", "1360", "asset_current"],
    ["subcontract_retention", "2330", "liability_current"],
    ["material_cost", "5100", "expense_direct_cost"],
    ["labor_cost", "5200", "expense_direct_cost"],
    ["equipment_cost", "5300", "expense_direct_cost"],
    ["subcontract_cost", "5400", "expense_direct_cost"],
    ["other_project_cost", "5900", "expense_direct_cost"],
    ["accrued_expenses", "2150", "liability_current"],
    ["materials_in_transit", "1370", "asset_current"],
    ["stock_interim", "2140", "liability_current"],
    ["employee_custody", "1380", "asset_current"],
    ["penalties", null, "income"],
    ["contract_losses", null, "liability_current"],
    ["bank_cash", "1110", "asset_cash"],
    ["fx_difference", null, "expense"],
];

export const POLICIES = {
    revenue_recognition: { value: "cost_to_cost", options: ["cost_to_cost", "output_method", "point_in_time"] },
    inventory_valuation: { value: "perpetual_avco", options: ["perpetual_avco", "perpetual_fifo", "periodic"] },
    advance_recovery: { value: "pro_rata_certificate", options: ["pro_rata_certificate", "fixed_installments", "manual"] },
    retention: { value: "per_certificate_capped", options: ["per_certificate_capped", "per_certificate", "none"] },
    vat_basis: { value: "gross_less_advance", options: ["gross_less_advance", "gross", "net_payable"] },
    settlement: { value: "native_reconcile", options: ["native_reconcile", "allocation_only"] },
    analytic_distribution: { value: "project_stage", options: ["project_stage", "project_only"] },
    posting: { value: "post_on_approval", options: ["post_on_approval", "draft_then_review"] },
    approval: { value: "amount_tiers", options: ["amount_tiers", "single_level", "multi_level"] },
    financial_closing: { value: "block_on_material", options: ["block_on_material", "warn_only"] },
};

export const JOURNALS = { sales: "INV", purchase: "BILL", bank: "BNK", misc: "MISC", cost: "COST" };

/** Expected entry templates for the "preview before approval" feature. */
export const EVENT_TEMPLATES = {
    customer_advance: { amount: 100000, lines: [["bank_cash", "debit", 1.15], ["customer_advances", "credit", 1], ["vat", "credit", 0.15]] },
    client_invoice: { amount: 170000, lines: [["receivable", "debit", 0.985], ["customer_advances", "debit", 0.1], ["customer_retention", "debit", 0.05], ["contract_revenue", "credit", 1], ["vat", "credit", 0.135]] },
    material_consumption: { amount: 80000, lines: [["material_cost", "debit", 1], ["inventory", "credit", 1]] },
    labor_cost: { amount: 25000, lines: [["labor_cost", "debit", 1], ["accrued_payroll", "credit", 1]] },
    equipment_rent: { amount: 10000, lines: [["equipment_cost", "debit", 1], ["accrued_expenses", "credit", 1]] },
    subcontract_advance: { amount: 20000, lines: [["subcontract_advances", "debit", 1], ["bank_cash", "credit", 1]] },
    fx_vendor_bill: { amount: 4800, lines: [["material_cost", "debit", 1], ["payable", "credit", 0.98], ["fx_difference", "credit", 0.02]] },
};

/** Account lifecycle matrix: why a balance exists and how it is expected to close. */
export const LIFECYCLE = [
    { account: "2310", kind: "customer_advance", origin: "customer_advance", debit: "1110", credit: "2310", settleEvent: "advance_recovery", timing: "with_certificates", closing: "fully_recovered", responsible: "senior_accountant", exception: true, approval: "finance_manager", clearing: false },
    { account: "1340", kind: "customer_retention", origin: "client_invoice", debit: "1340", credit: "4100", settleEvent: "retention_release", timing: "per_contract", closing: "released_collected", responsible: "senior_accountant", exception: true, approval: "finance_manager", clearing: false },
    { account: "1360", kind: "subcontract_advance", origin: "subcontract_advance", debit: "1360", credit: "1110", settleEvent: "advance_recovery", timing: "with_certificates", closing: "fully_recovered", responsible: "accountant", exception: true, approval: "finance_manager", clearing: false },
    { account: "2330", kind: "subcontract_retention", origin: "subcontract_certificate", debit: "2110", credit: "2330", settleEvent: "retention_release", timing: "per_contract", closing: "released_paid", responsible: "accountant", exception: true, approval: "finance_manager", clearing: false },
    { account: "1370", kind: "in_transit", origin: "goods_in_transit", debit: "1370", credit: "2110", settleEvent: "goods_receipt", timing: "30_days", closing: "received_or_adjusted", responsible: "procurement_officer", exception: false, approval: "senior_accountant", clearing: true },
    { account: "2140", kind: "grni", origin: "goods_receipt", debit: "1410", credit: "2140", settleEvent: "vendor_bill", timing: "30_days", closing: "matched", responsible: "procurement_officer", exception: false, approval: "senior_accountant", clearing: true },
    { account: "2150", kind: "accrual", origin: "accrual", debit: "5300", credit: "2150", settleEvent: "vendor_bill", timing: "next_period", closing: "invoiced_or_reversed", responsible: "accountant", exception: false, approval: "senior_accountant", clearing: true },
    { account: "1380", kind: "custody", origin: "custody_issue", debit: "1380", credit: "1110", settleEvent: "custody_clearance", timing: "30_days", closing: "cleared", responsible: "accountant", exception: true, approval: "finance_manager", clearing: true },
    { account: "1350", kind: "contract_asset", origin: "revenue_recognition", debit: "1350", credit: "4100", settleEvent: "invoicing", timing: "on_billing", closing: "unconditional_right", responsible: "senior_accountant", exception: false, approval: "finance_manager", clearing: false },
    { account: "2320", kind: "contract_liability", origin: "revenue_recognition", debit: "4100", credit: "2320", settleEvent: "performance", timing: "on_performance", closing: "obligation_satisfied", responsible: "senior_accountant", exception: false, approval: "finance_manager", clearing: false },
];

export const ROLES = [
    "system_admin", "construction_admin", "project_manager", "site_engineer", "quantity_surveyor", "procurement_officer",
    "warehouse_officer", "equipment_officer", "hr_officer", "accountant", "senior_accountant", "finance_manager",
    "internal_auditor", "executive_manager", "read_only",
];

export const PERMISSION_GROUPS = {
    projects: ["project_view", "project_create", "project_edit", "draft_delete", "project_approve", "project_close", "project_reopen"],
    contracts: ["contract_view", "contract_create", "contract_edit", "contract_approve", "price_edit"],
    financial_visibility: ["cost_view", "profit_view", "financials_view", "budget_view", "budget_approve", "budget_override"],
    stages: ["stage_create", "stage_edit", "stage_start", "stage_finish", "progress_record", "progress_review", "progress_approve"],
    materials: ["material_request", "material_approve", "material_issue", "material_return", "purchase_request", "purchase_approve"],
    subcontract: ["subcontract_create", "subcontract_approve"],
    billing: ["certificate_create", "certificate_edit", "certificate_approve", "invoice_create", "variation_approve"],
    accounting: ["entry_create", "entry_post", "entry_reverse", "settlement_execute", "settlement_approve", "retention_release"],
    financial_control: ["fcc_view", "balance_detail_view", "exception_handle", "closing_approve", "closing_reopen"],
    output: ["report_print", "export_excel", "export_pdf"],
    administration: ["settings_manage", "accounting_config_manage", "api_manage", "users_manage"],
};

const ALL = Object.values(PERMISSION_GROUPS).flat();
const pick = (...groups) => groups.flatMap((g) => PERMISSION_GROUPS[g]);
export const ROLE_DEFAULTS = {
    system_admin: ALL,
    construction_admin: ALL.filter((p) => !["entry_post", "entry_reverse", "closing_reopen"].includes(p)),
    project_manager: [...pick("projects", "stages", "materials"), "contract_view", "cost_view", "budget_view", "progress_approve", "certificate_approve", "variation_approve", "subcontract_approve", "report_print", "export_excel", "fcc_view"].filter((p) => p !== "project_reopen"),
    site_engineer: ["project_view", "stage_start", "progress_record", "material_request", "material_return", "report_print"],
    quantity_surveyor: ["project_view", "contract_view", "progress_record", "progress_review", "certificate_create", "certificate_edit", "budget_view", "cost_view", "report_print", "export_excel"],
    procurement_officer: ["project_view", "material_approve", "purchase_request", "purchase_approve", "budget_view", "report_print"],
    warehouse_officer: ["project_view", "material_issue", "material_return"],
    equipment_officer: ["project_view", "report_print"],
    hr_officer: ["project_view", "report_print"],
    accountant: ["project_view", "contract_view", ...pick("financial_visibility").filter((p) => p !== "budget_override" && p !== "budget_approve"), "invoice_create", "entry_create", "settlement_execute", "fcc_view", "balance_detail_view", "report_print", "export_excel", "export_pdf"],
    senior_accountant: ["project_view", "contract_view", ...pick("financial_visibility", "accounting", "output"), "invoice_create", "fcc_view", "balance_detail_view", "exception_handle"],
    finance_manager: [...ALL.filter((p) => !["users_manage", "api_manage", "settings_manage"].includes(p))],
    internal_auditor: ["project_view", "contract_view", "cost_view", "profit_view", "financials_view", "budget_view", "fcc_view", "balance_detail_view", ...pick("output")],
    executive_manager: ["project_view", "contract_view", "cost_view", "profit_view", "financials_view", "budget_view", "budget_approve", "project_approve", "fcc_view", ...pick("output")],
    read_only: ["project_view"],
};
