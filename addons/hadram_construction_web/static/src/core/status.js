/** @odoo-module */
// Status -> tone mapping. Tones map to reserved semantic colors and are always
// rendered with a text label (never color alone).
export const TONES = {
    // projects
    active: "info", delayed: "danger", completed: "success", on_hold: "warning", warranty: "neutral",
    closing: "teal", closed: "neutral", tender: "neutral", draft: "neutral",
    // stages
    not_started: "neutral", in_progress: "info", under_review: "teal",
    // workflow
    submitted: "info", approved: "success", executed: "success", rejected: "danger", cancelled: "neutral",
    reversed: "warning", posted: "success", failed: "danger", pending_approval: "warning", invoiced: "teal", paid: "success",
    // balances
    open: "info", not_due: "neutral", due_soon: "warning", overdue: "danger", partially_settled: "teal",
    settled: "success", unmatched: "danger", missing_source: "danger", missing_project: "danger",
    disputed: "warning", approved_exception: "neutral",
    // closing checklist
    done: "success", blocked: "danger", pending: "warning", exception: "neutral", na: "neutral",
    // severity
    critical: "danger", high: "danger", medium: "warning", low: "neutral",
    // profitability
    healthy: "success", watch: "warning", at_risk: "danger",
};

export const TONE_ICON = {
    success: "check", danger: "alert", warning: "clock", info: "info", neutral: "info", teal: "info",
};

export function tone(status) { return TONES[status] || "neutral"; }
