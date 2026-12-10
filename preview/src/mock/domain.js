// Demo "backend" domain logic. Mirrors the rules implemented in the Odoo services
// (balance status, account analysis, reconciliation, closing readiness, alerts).
import { ACCOUNTS, ACCOUNT_GROUP, COST_TYPES } from "./reference.js";
import { LIFECYCLE } from "./config.js";

const r2 = (v) => Math.round(v * 100) / 100;
const days = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000);
export const accountById = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a]));
const lifecycleByAccount = Object.fromEntries(LIFECYCLE.map((l) => [l.account, l]));

const FLAG_PRIORITY = ["missing_project", "missing_source", "unmatched", "disputed", "approved_exception"];

/** Status is driven by due date and expected settlement event, not by age alone. */
export function balanceStatus(bi, asOf) {
    const settled = bi.settlements.reduce((a, s) => a + s.amount, 0);
    const remaining = r2(bi.amount - settled);
    const flag = FLAG_PRIORITY.find((f) => bi.flags.includes(f));
    if (remaining <= 0.005) return "settled";
    if (flag) return flag;
    if (!bi.dueDate) return settled > 0 ? "partially_settled" : "open";
    const toDue = days(asOf, bi.dueDate);
    if (toDue < 0) return "overdue";
    if (toDue <= 21) return "due_soon";
    return settled > 0 ? "partially_settled" : "not_due";
}

export function enrichBalance(db, bi) {
    const settled = r2(bi.settlements.reduce((a, s) => a + s.amount, 0));
    const remaining = r2(bi.amount - settled);
    const status = balanceStatus(bi, db.asOf);
    return {
        ...bi, settled, remaining, status, settledPct: bi.amount ? r2((settled / bi.amount) * 100) : 0,
        ageDays: days(bi.date, db.asOf), daysToDue: bi.dueDate ? days(db.asOf, bi.dueDate) : null,
        signed: bi.side === "debit" ? remaining : -remaining,
        lifecycle: lifecycleByAccount[bi.account] || null,
    };
}

export function openBalances(db, filter = () => true) {
    return db.balanceItems.filter(filter).map((b) => enrichBalance(db, b));
}

export function agingBucket(age) {
    if (age <= 30) return 0;
    if (age <= 60) return 1;
    if (age <= 90) return 2;
    if (age <= 180) return 3;
    return 4;
}

export function aging(items, basis = "origin") {
    const buckets = [0, 0, 0, 0, 0].map(() => ({ value: 0, count: 0 }));
    for (const b of items) {
        if (b.remaining <= 0.005) continue;
        const age = basis === "due" ? (b.daysToDue === null ? 0 : Math.max(0, -b.daysToDue)) : b.ageDays;
        const k = agingBucket(age);
        buckets[k].value += Math.abs(b.remaining);
        buckets[k].count++;
    }
    return buckets.map((b) => ({ value: r2(b.value), count: b.count }));
}

export function projectLines(db, projectId) {
    const out = [];
    for (const m of db.moves) {
        if (m.state !== "posted") continue;
        for (const l of m.lines) if (l.projectId === projectId) out.push({ ...l, move: m });
    }
    return out;
}

export function stageProgress(stages) {
    const w = stages.reduce((a, s) => a + s.weight, 0) || 1;
    return r2(stages.reduce((a, s) => a + (s.progress * s.weight), 0) / w);
}

/** All project KPIs, computed from stages, ledger lines, certificates and balance items. */
export function projectFinancials(db, p) {
    const stages = db.stages.filter((s) => s.projectId === p.id);
    const lines = projectLines(db, p.id);
    const sum = (pred, f) => r2(lines.filter(pred).reduce((a, l) => a + f(l), 0));
    const revenue = sum((l) => l.account === "4100", (l) => l.credit - l.debit);
    const costByType = Object.fromEntries(COST_TYPES.map((ct) => [ct.id, sum((l) => l.account === ct.account, (l) => l.debit - l.credit)]));
    const actual = r2(Object.values(costByType).reduce((a, b) => a + b, 0));
    const certs = db.certificates.filter((c) => c.projectId === p.id);
    const billedCerts = certs.filter((c) => c.state !== "submitted" && c.state !== "draft");
    const certifiedApproved = r2(billedCerts.reduce((a, c) => a + c.gross, 0));
    const invoiced = r2(billedCerts.filter((c) => ["invoiced", "paid"].includes(c.state)).reduce((a, c) => a + c.net, 0));
    const collected = r2(certs.reduce((a, c) => a + c.collected, 0));
    const pendingCerts = certs.filter((c) => c.state === "submitted");
    const items = openBalances(db, (b) => b.projectId === p.id);
    const kindSum = (k, f = "remaining") => r2(items.filter((b) => b.kind === k).reduce((a, b) => a + b[f], 0));
    const advanceItem = items.find((b) => b.kind === "customer_advance");
    const progress = stageProgress(stages);
    const planned = stageProgressPlanned(stages);
    const eac = p.eac ?? Math.max(p.budgetRevised, actual);
    const forecastProfit = r2(p.contractCurrent - eac);
    const plannedMargin = (p.contractCurrent - p.budgetRevised) / p.contractCurrent;
    const overrun = (eac - p.budgetRevised) / p.budgetRevised;
    const profitability = overrun > 0.03 ? "at_risk" : overrun > 0 ? "watch" : "healthy";
    const openItems = items.filter((b) => b.remaining > 0.005);
    const openAbs = r2(openItems.reduce((a, b) => a + Math.abs(b.remaining), 0));
    const overdue = openItems.filter((b) => ["overdue", "unmatched", "missing_source", "missing_project"].includes(b.status));
    const variations = db.variations.filter((v) => v.projectId === p.id);
    return {
        progress, planned, scheduleVariance: r2(progress - planned),
        contractOriginal: p.contractOriginal, variationsApproved: r2(p.contractCurrent - p.contractOriginal),
        variationsPending: r2(variations.filter((v) => v.state === "submitted").reduce((a, v) => a + v.amount, 0)),
        contractCurrent: p.contractCurrent, budgetOriginal: p.budgetOriginal, budgetRevised: p.budgetRevised,
        actual, committed: p.committed, available: r2(p.budgetRevised - actual - p.committed), eac, etc: r2(eac - actual),
        forecastProfit, forecastMargin: r2((forecastProfit / p.contractCurrent) * 100), plannedMargin: r2(plannedMargin * 100), profitability,
        costConsumption: r2((actual / p.budgetRevised) * 100), accountingProgress: p.pocAccounting,
        billingProgress: r2((certifiedApproved / p.contractCurrent) * 100), collectionProgress: invoiced ? r2((collected / invoiced) * 100) : 0,
        revenue, costByType, certifiedApproved, certifiedPending: r2(pendingCerts.reduce((a, c) => a + c.gross, 0)),
        invoiced, collected, receivable: r2(invoiced - collected),
        retentionHeld: kindSum("customer_retention"), advanceOriginal: advanceItem?.amount || 0, advanceRecovered: advanceItem?.settled || 0,
        advanceRemaining: advanceItem?.remaining || 0, contractAsset: kindSum("contract_asset"), contractLiability: kindSum("contract_liability"),
        openBalancesAbs: openAbs, openItems: openItems.length, attentionItems: overdue.length,
    };
}

function stageProgressPlanned(stages) {
    const w = stages.reduce((a, s) => a + s.weight, 0) || 1;
    return r2(stages.reduce((a, s) => a + s.planned * s.weight, 0) / w);
}

export function isDelayed(p, f) {
    return p.status === "delayed" || (p.status === "active" && f.planned - f.progress > 10);
}

/** Per-account analysis for a project: ledger totals + open-item layer + reconciliation. */
export function projectAccounts(db, projectId) {
    const lines = projectId === undefined ? db.moves.flatMap((m) => m.lines.map((l) => ({ ...l, move: m }))) : projectLines(db, projectId);
    const items = openBalances(db, (b) => projectId === undefined || b.projectId === projectId);
    const byAcc = new Map();
    for (const l of lines) {
        const a = byAcc.get(l.account) || { account: l.account, debit: 0, credit: 0, lines: 0 };
        a.debit += l.debit; a.credit += l.credit; a.lines++;
        byAcc.set(l.account, a);
    }
    const out = [];
    for (const a of byAcc.values()) {
        const acc = accountById[a.account];
        const its = items.filter((b) => b.account === a.account);
        const open = its.filter((b) => b.remaining > 0.005);
        const openDebit = r2(open.filter((b) => b.side === "debit").reduce((x, b) => x + b.remaining, 0));
        const openCredit = r2(open.filter((b) => b.side === "credit").reduce((x, b) => x + b.remaining, 0));
        const net = r2(a.debit - a.credit);
        const reconDiff = acc.controlled ? r2(net - (openDebit - openCredit)) : 0;
        const worst = ["missing_project", "missing_source", "unmatched", "overdue", "disputed", "due_soon"].find((s) => open.some((b) => b.status === s));
        let status = acc.controlled ? (open.length ? worst || "open" : "settled") : "na";
        if (acc.controlled && Math.abs(reconDiff) > 0.005) status = "unmatched";
        const lc = lifecycleByAccount[a.account];
        out.push({
            account: a.account, code: a.account, name: acc.name, type: acc.type, group: ACCOUNT_GROUP(acc), controlled: !!acc.controlled, clearing: !!lc?.clearing,
            debit: r2(a.debit), credit: r2(a.credit), net, openDebit, openCredit,
            settled: r2(its.reduce((x, b) => x + b.settled, 0)), openCount: open.length,
            oldest: open.length ? open.map((b) => b.date).sort()[0] : null,
            nextDue: open.filter((b) => b.dueDate).map((b) => b.dueDate).sort()[0] || null,
            status, reconDiff, netZeroUnmatched: Math.abs(net) < 0.005 && open.length > 0, lifecycle: lc || null,
        });
    }
    return out.sort((x, y) => x.code.localeCompare(y.code));
}

export function closingChecklist(db, p) {
    const f = projectFinancials(db, p);
    const stages = db.stages.filter((s) => s.projectId === p.id);
    const items = openBalances(db, (b) => b.projectId === p.id && b.remaining > 0.005);
    const accounts = projectAccounts(db, p.id);
    const certs = db.certificates.filter((c) => c.projectId === p.id);
    const ops = db.operations.filter((o) => o.projectId === p.id && !["executed", "cancelled", "rejected"].includes(o.state));
    const m = p.closingManual || {};
    const open = (k) => items.filter((b) => b.kind === k);
    const sumRem = (arr) => r2(arr.reduce((a, b) => a + Math.abs(b.remaining), 0));
    const auto = (id, ok, blocking, reason, action, path) => ({ id, state: ok ? "done" : "blocked", blocking, reasonData: ok ? null : reason, actionKey: ok ? null : action, path: ok ? null : path });
    const manual = (id, blocking, path) => ({ id, state: m[id] || "pending", blocking, manual: true, path });
    const fin = `/finance/projects/${p.id}`;
    const list = [
        auto("stages_complete", stages.every((s) => s.progress >= 100), true, { count: stages.filter((s) => s.progress < 100).length }, "complete_stages", `/projects/${p.id}/stages`),
        manual("works_approved", true),
        auto("certificates_complete", !certs.some((c) => c.state === "submitted" || c.state === "draft"), true, { count: certs.filter((c) => c.state === "submitted").length }, "approve_certificates", `/projects/${p.id}/certificates`),
        auto("invoices_complete", certs.every((c) => c.state === "paid" || c.state === "invoiced" || c.state === "submitted") && !certs.some((c) => c.state === "submitted"), true, {}, "invoice_certificates", `/projects/${p.id}/certificates`),
        auto("customer_advance_settled", !open("customer_advance").length, true, { amount: sumRem(open("customer_advance")) }, "recover_advance", `${fin}/accounts/2310`),
        auto("sub_advance_settled", !open("subcontract_advance").length, true, { amount: sumRem(open("subcontract_advance")) }, "recover_sub_advance", `${fin}/accounts/1360`),
        auto("custody_cleared", !open("custody").length, true, { amount: sumRem(open("custody")) }, "clear_custody", `${fin}/accounts/1380`),
        manual("inventory_reconciled", true),
        manual("materials_handled", false),
        auto("accruals_handled", !open("accrual").length, true, { amount: sumRem(open("accrual")) }, "settle_accruals", `${fin}/accounts/2150`),
        auto("clearing_reconciled", !accounts.some((a) => a.clearing && (a.openCount || Math.abs(a.reconDiff) > 0.005)), true,
            { count: accounts.filter((a) => a.clearing && (a.openCount || Math.abs(a.reconDiff) > 0.005)).length }, "reconcile_clearing", fin),
        manual("contract_assets_reviewed", true, `${fin}/accounts/1350`),
        manual("contract_liabilities_reviewed", true),
        manual("revenue_reviewed", true),
        manual("costs_reviewed", true),
        manual("profit_reviewed", false),
        manual("retention_documented", false, `${fin}/accounts/1340`),
        manual("warranty_reviewed", false),
        auto("open_ops_handled", !ops.length, true, { count: ops.length }, "handle_operations", `/projects/${p.id}`),
        auto("unlinked_entries_reviewed", !items.some((b) => b.flags.includes("missing_source")), true, { count: items.filter((b) => b.flags.includes("missing_source")).length }, "review_unlinked", fin),
        manual("accountant_approval", true),
        manual("fm_approval", true),
        manual("pm_approval", true),
    ];
    // Ongoing retentions documented as an approved exception do not block.
    const retention = list.find((x) => x.id === "retention_documented");
    if (open("customer_retention").length && retention.state === "pending") retention.reasonData = { amount: sumRem(open("customer_retention")) };
    const applicable = list.filter((x) => x.state !== "na");
    const done = applicable.filter((x) => x.state === "done" || x.state === "exception").length;
    const blockers = applicable.filter((x) => x.blocking && !["done", "exception"].includes(x.state));
    return { items: list, readiness: Math.round((done / applicable.length) * 100), blockers: blockers.length, canClose: blockers.length === 0, financials: f };
}

/** Exception / alert detection across the ledger and the open-item layer. */
export function detectAlerts(db, config) {
    const alerts = [];
    const add = (a) => alerts.push({ id: `${a.type}:${a.ref ?? a.projectId ?? "co"}`, state: "open", assignee: a.assignee ?? null, ...a });
    for (const b of openBalances(db)) {
        if (b.remaining <= 0.005) continue;
        const path = `/balance/${b.id}`;
        if (b.status === "overdue") add({ type: "balance_overdue", severity: "high", projectId: b.projectId, ref: b.ref, amount: b.remaining, path, assignee: b.responsible, data: { days: -b.daysToDue } });
        if (b.flags.includes("missing_project")) add({ type: "missing_project", severity: "critical", projectId: null, ref: b.ref, amount: b.remaining, path });
        if (b.flags.includes("missing_source")) add({ type: "missing_source", severity: "high", projectId: b.projectId, ref: b.ref, amount: b.remaining, path });
        if (b.flags.includes("unmatched")) add({ type: "unmatched", severity: "high", projectId: b.projectId, ref: b.ref, amount: b.remaining, path, assignee: b.responsible });
        if (!b.responsible) add({ type: "no_responsible", severity: "medium", projectId: b.projectId, ref: `${b.ref}:r`, amount: b.remaining, path });
        const p = db.projects.find((x) => x.id === b.projectId);
        if (p && ["closing", "closed"].includes(p.status)) add({ type: "open_in_closed", severity: "high", projectId: p.id, ref: `${b.ref}:c`, amount: b.remaining, path });
    }
    for (const p of db.projects) {
        const f = projectFinancials(db, p);
        for (const a of projectAccounts(db, p.id)) {
            if (a.controlled && Math.abs(a.reconDiff) > 0.005) add({ type: "recon_difference", severity: "critical", projectId: p.id, ref: `${p.id}:${a.code}`, amount: Math.abs(a.reconDiff), path: `/finance/projects/${p.id}/accounts/${a.code}`, data: { account: a.code } });
            if (a.netZeroUnmatched) add({ type: "net_zero_unmatched", severity: "medium", projectId: p.id, ref: `${p.id}:${a.code}:z`, amount: 0, path: `/finance/projects/${p.id}/accounts/${a.code}`, data: { account: a.code } });
        }
        if (f.eac > p.budgetRevised) add({ type: "budget_overrun", severity: "high", projectId: p.id, ref: `${p.id}:bud`, amount: r2(f.eac - p.budgetRevised), path: `/projects/${p.id}/budget` });
        if (isDelayed(p, f)) add({ type: "schedule_delay", severity: "medium", projectId: p.id, ref: `${p.id}:sch`, data: { gap: r2(f.planned - f.progress) }, path: `/projects/${p.id}/stages` });
    }
    for (const e of db.events) {
        if (e.state === "failed") add({ type: "event_failed", severity: "critical", projectId: e.projectId, ref: e.sourceRef, amount: e.amount, path: `/projects/${e.projectId}/financial`, data: { error: e.error } });
        if (e.state === "pending_approval") add({ type: "event_pending", severity: "low", projectId: e.projectId, ref: e.sourceRef, amount: e.amount, path: `/projects/${e.projectId}/certificates` });
    }
    const unmapped = config.mapping.filter((m) => !m.account);
    if (unmapped.length) add({ type: "unmapped_accounts", severity: "high", projectId: null, ref: "mapping", data: { count: unmapped.length }, path: "/config/accounting" });
    const order = { critical: 0, high: 1, medium: 2, low: 3 };
    return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function riskScore(p, f, overdueCount) {
    return r2(Math.max(0, f.planned - f.progress) * 1.5 + Math.max(0, ((f.eac - p.budgetRevised) / p.budgetRevised) * 100) * 3 + overdueCount * 5 + (p.status === "on_hold" ? 12 : 0));
}

/** Monthly series from bank / revenue / cost ledger lines for the last n months. */
export function monthlySeries(db, months = 12, projectId) {
    const end = db.asOf.slice(0, 7);
    const keys = [];
    let [y, m] = end.split("-").map(Number);
    for (let i = 0; i < months; i++) { keys.unshift(`${y}-${String(m).padStart(2, "0")}`); m--; if (!m) { m = 12; y--; } }
    const z = () => Object.fromEntries(keys.map((k) => [k, 0]));
    const revenue = z(), cost = z(), inflow = z(), outflow = z();
    for (const mv of db.moves) {
        const k = mv.date.slice(0, 7);
        if (!(k in revenue)) continue;
        for (const l of mv.lines) {
            if (projectId !== undefined && l.projectId !== projectId) continue;
            if (l.account === "4100") revenue[k] += l.credit - l.debit;
            if (l.account.startsWith("5")) cost[k] += l.debit - l.credit;
            if (l.account === "1110") { inflow[k] += l.debit; outflow[k] += l.credit; }
        }
        // cost lines are paid via payables in this demo; approximate cash out as cost booked
        if (mv.journal === "COST") for (const l of mv.lines) if (l.account === "2110" && (projectId === undefined || l.projectId === projectId)) outflow[k] += l.credit;
    }
    return { keys, revenue: keys.map((k) => r2(revenue[k])), cost: keys.map((k) => r2(cost[k])), inflow: keys.map((k) => r2(inflow[k])), outflow: keys.map((k) => r2(outflow[k])) };
}

/** Planned vs actual S-curve (monthly) for a project. */
export function progressCurve(db, p) {
    const f = projectFinancials(db, p);
    const start = new Date(`${p.start}T00:00:00Z`), end = new Date(`${p.end}T00:00:00Z`), now = new Date(`${db.asOf}T00:00:00Z`);
    const n = Math.max(2, Math.round((end - start) / (30.4 * 86400000)));
    const labels = [], planned = [], actual = [];
    const nowF = Math.min(1, (now - start) / (end - start));
    const curve = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
    const kPlan = f.planned / 100 / (curve(nowF) || 1);
    for (let i = 0; i <= n; i++) {
        const fx = i / n;
        const dt = new Date(start); dt.setUTCMonth(dt.getUTCMonth() + i);
        labels.push(dt.toISOString().slice(0, 7));
        planned.push(r2(Math.min(100, curve(fx) * 100 * (fx <= nowF ? kPlan : 1) + (fx > nowF ? (f.planned - curve(nowF) * 100) * (1 - (fx - nowF) / (1 - nowF || 1)) : 0))));
        actual.push(fx <= nowF + 1e-9 ? r2((curve(fx) / (curve(nowF) || 1)) * f.progress) : null);
    }
    return { labels, planned, actual };
}
