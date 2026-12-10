// MockApiAdapter: implements the same contract as the Odoo adapter
// (addons/hadram_construction_web/static/src/core/api.js) on top of the demo database.
// Simulates latency, permission filtering and server-side validation.
import { buildDatabase, addDays, OP_TYPES } from "./seed.js";
import { COMPANY, BRANCHES, USERS, PARTNERS, ACCOUNTS, STAGE_TEMPLATES, COST_TYPES } from "./reference.js";
import { MAPPING_KEYS, POLICIES, JOURNALS, EVENT_TEMPLATES, LIFECYCLE, ROLES, PERMISSION_GROUPS, ROLE_DEFAULTS } from "./config.js";
import {
    projectFinancials, projectAccounts, closingChecklist, detectAlerts, openBalances, enrichBalance, aging,
    riskScore, monthlySeries, progressCurve, isDelayed, accountById,
} from "./domain.js";

const STORE_KEY = "hv.demo.state.v1";
const MONEY_FIELDS = ["contractOriginal", "contractCurrent", "variationsApproved", "variationsPending", "budgetOriginal", "budgetRevised", "actual", "committed", "available", "eac", "etc", "forecastProfit", "forecastMargin", "plannedMargin", "revenue", "certifiedApproved", "certifiedPending", "invoiced", "collected", "receivable", "retentionHeld", "advanceOriginal", "advanceRecovered", "advanceRemaining", "contractAsset", "contractLiability", "openBalancesAbs", "costConsumption"];

export class ApiError extends Error {
    constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

export class MockApiAdapter {
    constructor({ storage = globalThis.localStorage, latency = [120, 320], failRate = 0 } = {}) {
        this.storage = storage;
        this.latency = latency;
        this.failRate = failRate;
        this.reset(false);
        this.load();
    }

    // ---------------------------------------------------------------- infrastructure
    reset(clear = true) {
        this.db = buildDatabase();
        this.config = {
            mapping: MAPPING_KEYS.map(([key, account, expected]) => ({ key, account, expected })),
            policies: Object.fromEntries(Object.entries(POLICIES).map(([k, v]) => [k, v.value])),
            journals: { ...JOURNALS },
            overrides: [{ scope: "project", projectId: 4, key: "customer_retention", account: "1340", note: { ar: "محتجزات 10% حسب العقد", en: "10% retention per contract" } }],
        };
        this.permissions = Object.fromEntries(ROLES.map((r) => [r, [...ROLE_DEFAULTS[r]]]));
        this.alertState = {};
        this.role = "finance_manager";
        this.idempotency = new Map();
        if (clear) this.storage?.removeItem(STORE_KEY);
    }
    persist() {
        const created = this.db.operations.filter((o) => o.id >= 100000 || o.dirty);
        this.storage?.setItem(STORE_KEY, JSON.stringify({
            ops: created, config: this.config, permissions: this.permissions, alertState: this.alertState,
            closing: Object.fromEntries(this.db.projects.map((p) => [p.id, p.closingManual])), seq: this.db.seq,
        }));
    }
    load() {
        try {
            const s = JSON.parse(this.storage?.getItem(STORE_KEY) || "null");
            if (!s) return;
            for (const op of s.ops || []) {
                const i = this.db.operations.findIndex((o) => o.id === op.id);
                if (i >= 0) this.db.operations[i] = op; else this.db.operations.push(op);
            }
            if (s.config) this.config = s.config;
            if (s.permissions) this.permissions = s.permissions;
            this.alertState = s.alertState || {};
            for (const p of this.db.projects) if (s.closing?.[p.id]) p.closingManual = s.closing[p.id];
            this.db.seq = s.seq || this.db.seq;
        } catch { /* corrupted demo state: ignore */ }
    }
    async call(fn) {
        const [a, b] = this.latency;
        await new Promise((r) => setTimeout(r, a + Math.random() * (b - a)));
        if (this.failRate && Math.random() < this.failRate) throw new ApiError("network", "Simulated network failure", 503);
        return structuredClone(fn());
    }
    can(perm) { return this.permissions[this.role]?.includes(perm); }
    require(perm) { if (!this.can(perm)) throw new ApiError("forbidden", `Missing permission: ${perm}`, 403); }
    /** Financial fields are removed server-side for users without the visibility permission. */
    redact(obj) {
        if (this.can("financials_view") || this.can("cost_view")) return obj;
        const o = { ...obj, restricted: true };
        for (const k of MONEY_FIELDS) if (k in o) o[k] = null;
        return o;
    }
    projectRow(p) {
        const f = projectFinancials(this.db, p);
        const overdue = openBalances(this.db, (b) => b.projectId === p.id).filter((b) => b.remaining > 0.005 && ["overdue", "unmatched", "missing_source"].includes(b.status)).length;
        const closing = closingChecklist(this.db, p);
        return this.redact({
            id: p.id, code: p.code, name: p.name, client: PARTNERS[p.client], clientId: p.client, pm: USERS.find((u) => u.id === p.pm), branch: BRANCHES.find((b) => b.id === p.branch),
            location: p.location, status: p.status, start: p.start, end: p.end, template: p.template, contractRef: p.contractRef, analytic: p.analytic,
            warrantyEnd: p.warrantyEnd || null, ...f, delayed: isDelayed(p, f), alerts: overdue + (f.profitability === "at_risk" ? 1 : 0) + (isDelayed(p, f) ? 1 : 0),
            risk: riskScore(p, f, overdue), closingReadiness: closing.readiness, canClose: closing.canClose,
        });
    }

    // ---------------------------------------------------------------- session
    session() {
        return this.call(() => ({
            company: COMPANY, branches: BRANCHES, user: { id: 6, name: USERS[5].name }, role: this.role, roles: ROLES,
            permissions: this.permissions[this.role], asOf: this.db.asOf, demo: true,
        }));
    }
    setRole(role) { this.role = role; return this.session(); }

    // ---------------------------------------------------------------- portfolio
    portfolio() {
        return this.call(() => {
            this.require("project_view");
            const rows = this.db.projects.map((p) => this.projectRow(p));
            const sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
            const items = openBalances(this.db).filter((b) => b.remaining > 0.005);
            const series = monthlySeries(this.db, 12);
            const statusCount = (s) => rows.filter((r) => r.status === s).length;
            return {
                restricted: rows[0]?.restricted || false,
                kpis: {
                    total: rows.length, active: rows.filter((r) => ["active", "delayed"].includes(r.status)).length,
                    delayed: rows.filter((r) => r.delayed).length, completed: rows.filter((r) => ["completed", "warranty", "closing", "closed"].includes(r.status)).length,
                    onHold: statusCount("on_hold"), contract: sum("contractCurrent"), budget: sum("budgetRevised"), actual: sum("actual"),
                    committed: sum("committed"), eac: sum("eac"), profit: sum("forecastProfit"), certified: sum("certifiedApproved"),
                    collected: sum("collected"), openBalances: items.reduce((a, b) => a + Math.abs(b.remaining), 0),
                    attention: items.filter((b) => ["overdue", "unmatched", "missing_source", "missing_project", "disputed"].includes(b.status)).length,
                },
                byStatus: ["active", "delayed", "on_hold", "warranty", "closing", "completed"].map((s) => ({ status: s, count: statusCount(s) })),
                series, aging: aging(items),
                projects: rows,
            };
        });
    }
    listProjects(params = {}) {
        return this.call(() => {
            this.require("project_view");
            let rows = this.db.projects.map((p) => this.projectRow(p));
            if (params.status) rows = rows.filter((r) => r.status === params.status);
            return rows;
        });
    }

    // ---------------------------------------------------------------- project
    project(id) {
        return this.call(() => {
            this.require("project_view");
            const p = this.getProject(id);
            const stages = this.db.stages.filter((s) => s.projectId === p.id).map((s) => this.stageRow(s));
            const certs = this.db.certificates.filter((c) => c.projectId === p.id);
            const audit = this.db.audit.filter((a) => a.projectId === p.id).sort((a, b) => b.at.localeCompare(a.at));
            const alerts = this.alerts().filter((a) => a.projectId === p.id);
            return {
                ...this.projectRow(p), stages, certificates: this.can("financials_view") ? certs : [], variations: this.db.variations.filter((v) => v.projectId === p.id),
                curve: progressCurve(this.db, p), series: monthlySeries(this.db, 12, p.id), audit: audit.map((a) => ({ ...a, userName: USERS.find((u) => u.id === a.user)?.name })),
                alertsList: alerts, template: STAGE_TEMPLATES[p.template].name, costTypes: COST_TYPES.map((c) => ({ id: c.id, name: c.name })),
                retentionPct: p.retentionPct, advancePct: p.advancePct,
                operations: this.db.operations.filter((o) => o.projectId === p.id).length,
            };
        });
    }
    getProject(id) {
        const p = this.db.projects.find((x) => x.id === Number(id));
        if (!p) throw new ApiError("not_found", "Project not found", 404);
        return p;
    }
    stageRow(s) {
        const p = this.db.projects.find((x) => x.id === s.projectId);
        const lines = this.db.moves.flatMap((m) => m.lines).filter((l) => l.projectId === p.id);
        // Stage actual cost: stage-tagged ledger lines + monthly costs allocated by earned weight.
        const totalCost = lines.filter((l) => l.account.startsWith("5")).reduce((a, l) => a + l.debit - l.credit, 0);
        const stages = this.db.stages.filter((x) => x.projectId === p.id);
        const earned = stages.reduce((a, x) => a + x.weight * x.progress, 0) || 1;
        const actual = Math.round((totalCost * (s.weight * s.progress)) / earned * 100) / 100;
        const committed = Math.round((p.committed * (s.status === "in_progress" || s.status === "delayed" ? s.weight : 0)) / (stages.filter((x) => x.status === "in_progress" || x.status === "delayed").reduce((a, x) => a + x.weight, 0) || 1));
        const ops = this.db.operations.filter((o) => o.stageId === s.id);
        const items = openBalances(this.db, (b) => b.stageId === s.id && b.remaining > 0.005);
        return this.redact({
            ...s, actual, committed, remainingBudget: Math.round((s.budget - actual - committed) * 100) / 100,
            daysRemaining: Math.round((new Date(s.plannedEnd) - new Date(this.db.asOf)) / 86400000),
            delayDays: s.progress < 100 && s.plannedEnd < this.db.asOf ? Math.round((new Date(this.db.asOf) - new Date(s.plannedEnd)) / 86400000) : 0,
            opsCount: Object.fromEntries(OP_TYPES.map((t) => [t, ops.filter((o) => o.type === t).length])),
            openOps: ops.filter((o) => !["executed", "cancelled", "rejected", "approved"].includes(o.state)).length,
            openBalances: items.reduce((a, b) => a + Math.abs(b.remaining), 0), openBalanceCount: items.length,
            budget: s.budget,
        });
    }
    stage(id) {
        return this.call(() => {
            const s = this.db.stages.find((x) => x.id === Number(id));
            if (!s) throw new ApiError("not_found", "Stage not found", 404);
            const p = this.getProject(s.projectId);
            const ops = this.db.operations.filter((o) => o.stageId === s.id).sort((a, b) => b.date.localeCompare(a.date));
            return {
                ...this.stageRow(s), project: { id: p.id, code: p.code, name: p.name, contractRef: p.contractRef, analytic: p.analytic, companyId: 1, branch: BRANCHES.find((b) => b.id === p.branch) },
                manager: USERS.find((u) => u.id === s.manager), predecessorName: this.db.stages.find((x) => x.id === s.predecessor)?.name || null,
                recentOps: ops.slice(0, 8), boq: this.db.boq.filter((b) => b.stageId === s.id),
                balances: openBalances(this.db, (b) => b.stageId === s.id && b.remaining > 0.005),
            };
        });
    }
    operations(stageId, type) {
        return this.call(() => this.db.operations.filter((o) => o.stageId === Number(stageId) && (!type || o.type === type)).sort((a, b) => b.id - a.id)
            .map((o) => ({ ...o, createdByName: USERS.find((u) => u.id === o.createdBy)?.name })));
    }
    /** Create an operation. Context (project/stage/contract/analytic/cost code) is resolved and verified server-side. */
    createOperation(payload, idempotencyKey) {
        return this.call(() => {
            if (idempotencyKey && this.idempotency.has(idempotencyKey)) return this.idempotency.get(idempotencyKey);
            const perm = { material_request: "material_request", purchase_order: "purchase_request", progress_entry: "progress_record", subcontract_cert: "subcontract_create" }[payload.type] || "project_view";
            this.require(perm);
            const s = this.db.stages.find((x) => x.id === Number(payload.stageId));
            if (!s) throw new ApiError("validation", "Unknown stage");
            const p = this.getProject(s.projectId);
            if (payload.projectId && Number(payload.projectId) !== p.id) throw new ApiError("validation", "Stage does not belong to project");
            if (["closing", "closed"].includes(p.status)) throw new ApiError("validation", "Project is closing; new operations are blocked");
            if (!payload.name?.trim()) throw new ApiError("validation", "Name is required");
            if (payload.amount !== null && payload.amount !== undefined && payload.amount < 0) throw new ApiError("validation", "Amount must be positive");
            const id = ++this.db.seq + 100000;
            const op = {
                id, ref: `${payload.type.slice(0, 3).toUpperCase()}-${String(id).padStart(6, "0")}`, type: payload.type, projectId: p.id, stageId: s.id,
                contractRef: p.contractRef, analytic: p.analytic, costCode: s.costCode, name: { ar: payload.name, en: payload.name },
                date: payload.date || this.db.asOf, amount: payload.amount ?? null, qty: payload.qty ?? null, note: payload.note || "",
                state: "draft", createdBy: 6, approvals: [{ at: new Date().toISOString(), user: 6, action: "created" }],
            };
            this.db.operations.push(op);
            this.db.audit.push({ id: this.db.audit.length + 1, at: new Date().toISOString(), user: 6, projectId: p.id, action: "operation_created", model: payload.type, ref: op.ref, from: null, to: "draft", channel: "web" });
            this.persist();
            if (idempotencyKey) this.idempotency.set(idempotencyKey, op);
            return op;
        });
    }
    updateOperation(id, patch) {
        return this.call(() => {
            const op = this.db.operations.find((o) => o.id === Number(id));
            if (!op) throw new ApiError("not_found", "Operation not found", 404);
            if (op.state !== "draft") throw new ApiError("locked", "Only draft operations can be edited; approved documents need a formal revision");
            if (patch.name !== undefined) op.name = { ar: patch.name, en: patch.name };
            for (const k of ["amount", "qty", "note", "date"]) if (patch[k] !== undefined) op[k] = patch[k];
            op.dirty = true;
            this.persist();
            return op;
        });
    }
    transition(id, action, reason) {
        return this.call(() => {
            const op = this.db.operations.find((o) => o.id === Number(id));
            if (!op) throw new ApiError("not_found", "Operation not found", 404);
            const flow = {
                submit: [["draft"], "submitted"], review: [["submitted"], "under_review"], approve: [["submitted", "under_review"], "approved"],
                execute: [["approved"], "executed"], reject: [["submitted", "under_review"], "rejected"], cancel: [["draft", "submitted"], "cancelled"],
                return: [["submitted", "under_review"], "draft"],
            }[action];
            if (!flow) throw new ApiError("validation", "Unknown action");
            if (!flow[0].includes(op.state)) throw new ApiError("invalid_state", `Cannot ${action} from ${op.state}`, 409);
            if (["approve", "reject"].includes(action) && !this.can("progress_approve") && !this.can("material_approve")) throw new ApiError("forbidden", "Not allowed to approve", 403);
            if (action === "approve" && op.createdBy === 6 && this.role !== "system_admin" && this.config.policies.approval !== "single_level") {
                // Segregation of duties: creator cannot approve own document.
                const created = op.approvals.find((a) => a.action === "created");
                if (created && created.user === 6 && op.id > 100000) throw new ApiError("sod", "Segregation of duties: you cannot approve an operation you created", 403);
            }
            if (["reject", "return", "cancel"].includes(action) && !reason) throw new ApiError("validation", "Reason is required");
            const from = op.state;
            op.state = flow[1];
            op.approvals.push({ at: new Date().toISOString(), user: 6, action, reason: reason || null });
            op.dirty = true;
            this.db.audit.push({ id: this.db.audit.length + 1, at: new Date().toISOString(), user: 6, projectId: op.projectId, action: `operation_${action}`, model: op.type, ref: op.ref, from, to: op.state, reason, channel: "web" });
            this.persist();
            return op;
        });
    }
    boq(projectId) { return this.call(() => this.db.boq.filter((b) => b.projectId === Number(projectId))); }
    budget(projectId) {
        return this.call(() => {
            this.require("budget_view");
            const p = this.getProject(projectId);
            const stages = this.db.stages.filter((s) => s.projectId === p.id).map((s) => this.stageRow(s));
            const f = projectFinancials(this.db, p);
            return {
                stages, byType: COST_TYPES.map((ct) => ({ id: ct.id, name: ct.name, budget: Math.round(p.budgetRevised * ct.share), actual: f.costByType[ct.id] })),
                revisions: [{ ref: "BR-01", date: p.start, amount: p.budgetOriginal, reason: { ar: "الميزانية الأصلية المعتمدة", en: "Original approved budget" }, approvedBy: USERS[5].name },
                    ...this.db.variations.filter((v) => v.projectId === p.id && v.state === "approved").map((v, i) => ({ ref: `BR-0${i + 2}`, date: v.date, amount: v.budget, reason: { ar: "أثر أمر التغيير على الميزانية", en: "Variation order budget impact" }, approvedBy: USERS[5].name }))],
                overspendPolicy: { ar: "التجاوز يتطلب صلاحية «تجاوز الميزانية» واعتماد المدير المالي", en: "Overspend requires the 'Budget override' permission and Finance Manager approval" },
            };
        });
    }
    events(projectId) {
        return this.call(() => this.db.events.filter((e) => projectId === undefined || e.projectId === Number(projectId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200));
    }

    // ---------------------------------------------------------------- financial control
    financePortfolio() {
        return this.call(() => {
            this.require("fcc_view");
            const items = openBalances(this.db).filter((b) => b.remaining > 0.005);
            const sum = (arr) => arr.reduce((a, b) => a + Math.abs(b.remaining), 0);
            const accounts = projectAccounts(this.db);
            const alerts = this.alerts();
            const byProject = this.db.projects.map((p) => ({ id: p.id, code: p.code, name: p.name, value: sum(items.filter((b) => b.projectId === p.id)), count: items.filter((b) => b.projectId === p.id).length })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
            const unassigned = items.filter((b) => !b.projectId);
            if (unassigned.length) byProject.push({ id: null, code: "—", name: { ar: "دون مشروع", en: "No project" }, value: sum(unassigned), count: unassigned.length });
            const byAccount = Object.values(items.reduce((m, b) => { (m[b.account] ||= { account: b.account, name: accountById[b.account].name, value: 0, count: 0 }); m[b.account].value += Math.abs(b.remaining); m[b.account].count++; return m; }, {})).sort((a, b) => b.value - a.value);
            const byKind = Object.values(items.reduce((m, b) => { (m[b.kind] ||= { kind: b.kind, value: 0, count: 0 }); m[b.kind].value += Math.abs(b.remaining); m[b.kind].count++; return m; }, {})).sort((a, b) => b.value - a.value);
            const byResponsible = Object.values(items.reduce((m, b) => { const k = b.responsible || 0; (m[k] ||= { user: USERS.find((u) => u.id === k)?.name || null, value: 0, count: 0 }); m[k].value += Math.abs(b.remaining); m[k].count++; return m; }, {})).sort((a, b) => b.value - a.value);
            const rows = this.db.projects.map((p) => ({ p, c: closingChecklist(this.db, p) }));
            return {
                kpis: {
                    openAbs: sum(items), openDebit: items.filter((b) => b.side === "debit").reduce((a, b) => a + b.remaining, 0),
                    openCredit: items.filter((b) => b.side === "credit").reduce((a, b) => a + b.remaining, 0),
                    normal: sum(items.filter((b) => ["open", "not_due", "partially_settled", "due_soon", "approved_exception"].includes(b.status))),
                    overdue: sum(items.filter((b) => b.status === "overdue")), unexplained: sum(items.filter((b) => ["missing_source", "missing_project"].includes(b.status))),
                    needsMatching: items.filter((b) => b.status === "unmatched").length,
                    notReadyToClose: rows.filter(({ p, c }) => ["completed", "warranty", "closing"].includes(p.status) && !c.canClose).length,
                    opsWithoutEntry: this.db.events.filter((e) => e.state === "failed").length,
                    entriesWithoutSource: this.db.moves.filter((m) => m.manual && m.lines.some((l) => accountById[l.account].controlled)).length,
                    differences: accounts.filter((a) => a.controlled && Math.abs(a.reconDiff) > 0.005).length,
                    itemCount: items.length,
                },
                byProject, byAccount, byKind, byResponsible, aging: aging(items), agingDue: aging(items, "due"),
                dueTimeline: this.dueTimeline(items), alerts: alerts.slice(0, 8), alertCount: alerts.length,
                items: items.map((b) => this.balanceRow(b)),
            };
        });
    }
    dueTimeline(items) {
        const buckets = [["overdue", -99999, -1], ["next_30", 0, 30], ["next_90", 31, 90], ["later", 91, 99999], ["no_due", null, null]];
        return buckets.map(([k, a, b]) => {
            const list = items.filter((x) => (a === null ? x.daysToDue === null : x.daysToDue !== null && x.daysToDue >= a && x.daysToDue <= b));
            return { key: k, value: list.reduce((s, x) => s + Math.abs(x.remaining), 0), count: list.length };
        });
    }
    balanceRow(b) {
        const p = this.db.projects.find((x) => x.id === b.projectId);
        return { id: b.id, ref: b.ref, account: b.account, accountName: accountById[b.account].name, kind: b.kind, side: b.side, projectId: b.projectId,
            projectCode: p?.code || null, projectName: p?.name || null, partner: b.partner ? PARTNERS[b.partner] : null, amount: b.amount, settled: b.settled,
            remaining: b.remaining, status: b.status, date: b.date, dueDate: b.dueDate, ageDays: b.ageDays, daysToDue: b.daysToDue,
            responsible: USERS.find((u) => u.id === b.responsible)?.name || null, settledPct: b.settledPct, sourceRef: b.source?.ref || null };
    }
    projectFinance(id) {
        return this.call(() => {
            this.require("fcc_view");
            const p = this.getProject(id);
            const items = openBalances(this.db, (b) => b.projectId === p.id);
            const open = items.filter((b) => b.remaining > 0.005);
            const accounts = projectAccounts(this.db, p.id);
            return {
                project: { id: p.id, code: p.code, name: p.name, status: p.status }, accounts, aging: aging(open),
                kpis: {
                    openAbs: open.reduce((a, b) => a + Math.abs(b.remaining), 0), openDebit: open.filter((b) => b.side === "debit").reduce((a, b) => a + b.remaining, 0),
                    openCredit: open.filter((b) => b.side === "credit").reduce((a, b) => a + b.remaining, 0), overdue: open.filter((b) => b.status === "overdue").length,
                    differences: accounts.filter((a) => Math.abs(a.reconDiff) > 0.005).length, settledTotal: items.reduce((a, b) => a + b.settled, 0),
                },
                items: items.map((b) => this.balanceRow(b)), events: this.db.events.filter((e) => e.projectId === p.id && e.state !== "posted"),
            };
        });
    }
    accountAnalysis(projectId, account) {
        return this.call(() => {
            this.require("balance_detail_view");
            const p = this.getProject(projectId);
            const acc = projectAccounts(this.db, p.id).find((a) => a.code === account);
            if (!acc) throw new ApiError("not_found", "Account has no activity in this project", 404);
            const items = openBalances(this.db, (b) => b.projectId === p.id && b.account === account).map((b) => this.balanceRow(b));
            const linkedMoveIds = new Set(this.db.balanceItems.filter((b) => b.projectId === p.id && b.account === account).flatMap((b) => [b.originMoveId, ...b.settlements.map((s) => s.moveId)]));
            const lines = this.db.moves.flatMap((m) => m.lines.filter((l) => l.projectId === p.id && l.account === account).map((l) => ({
                id: l.id, moveId: m.id, moveRef: m.ref, date: m.date, journal: m.journal, label: m.sourceLabel, debit: l.debit, credit: l.credit,
                sourceRef: m.sourceRef || null, linked: linkedMoveIds.has(m.id), manual: !!m.manual,
            }))).sort((a, b) => a.date.localeCompare(b.date));
            let run = 0;
            for (const l of lines) { run += l.debit - l.credit; l.balance = Math.round(run * 100) / 100; }
            return { project: { id: p.id, code: p.code, name: p.name }, account: { ...acc, name: accountById[account].name }, items, lines };
        });
    }
    balanceItem(id) {
        return this.call(() => {
            this.require("balance_detail_view");
            const raw = this.db.balanceItems.find((b) => b.id === Number(id));
            if (!raw) throw new ApiError("not_found", "Balance item not found", 404);
            const b = enrichBalance(this.db, raw);
            const p = this.db.projects.find((x) => x.id === b.projectId);
            const origin = this.db.moves.find((m) => m.id === b.originMoveId);
            const ev = this.db.events.find((e) => e.id === b.eventId);
            const futureCerts = p ? this.db.certificates.filter((c) => c.projectId === p.id && c.state === "submitted") : [];
            return {
                ...this.balanceRow(b), raw: { flags: b.flags, exceptionNote: b.exceptionNote || null }, source: b.source, project: p ? { id: p.id, code: p.code, name: p.name, end: p.end } : null,
                stage: this.db.stages.find((s) => s.id === b.stageId) || null, lifecycle: b.lifecycle, currency: b.currency,
                origin: origin && { id: origin.id, ref: origin.ref, date: origin.date, journal: origin.journal, label: origin.sourceLabel },
                event: ev ? { id: ev.id, key: ev.key, type: ev.type, state: ev.state, createdBy: USERS.find((u) => u.id === ev.createdBy)?.name, approvedBy: USERS.find((u) => u.id === ev.approvedBy)?.name, channel: ev.channel } : null,
                settlements: b.settlements.map((s) => ({ ...s, move: this.db.moves.find((m) => m.id === s.moveId)?.ref })),
                expected: futureCerts.map((c) => ({ ref: c.ref, amount: c.recovery, date: c.date })),
                accountName: accountById[b.account].name,
            };
        });
    }
    move(id) {
        return this.call(() => {
            const m = this.db.moves.find((x) => x.id === Number(id));
            if (!m) throw new ApiError("not_found", "Entry not found", 404);
            const p = this.db.projects.find((x) => x.id === m.projectId);
            return { ...m, project: p ? { id: p.id, code: p.code, name: p.name } : null, lines: m.lines.map((l) => ({ ...l, accountName: accountById[l.account].name, partnerName: l.partner ? PARTNERS[l.partner] : null })),
                totalDebit: m.lines.reduce((a, l) => a + l.debit, 0), totalCredit: m.lines.reduce((a, l) => a + l.credit, 0) };
        });
    }
    alerts() {
        return detectAlerts(this.db, this.config).map((a) => {
            const p = this.db.projects.find((x) => x.id === a.projectId);
            const st = this.alertState[a.id] || {};
            return { ...a, ...st, projectCode: p?.code || null, projectName: p?.name || null, assigneeName: USERS.find((u) => u.id === (st.assignee ?? a.assignee))?.name || null };
        });
    }
    listAlerts() { return this.call(() => this.alerts()); }
    updateAlert(id, patch) {
        return this.call(() => {
            this.require("exception_handle");
            this.alertState[id] = { ...(this.alertState[id] || {}), ...patch };
            this.persist();
            return this.alerts().find((a) => a.id === id);
        });
    }

    // ---------------------------------------------------------------- closing
    closing(id) {
        return this.call(() => {
            const p = this.getProject(id);
            const c = closingChecklist(this.db, p);
            return { project: { id: p.id, code: p.code, name: p.name, status: p.status, end: p.end, warrantyEnd: p.warrantyEnd || null }, ...c,
                phases: [
                    { id: "operational", state: c.items.find((i) => i.id === "open_ops_handled").state === "done" ? "done" : "pending" },
                    { id: "engineering", state: c.items.find((i) => i.id === "stages_complete").state === "done" ? "done" : "pending" },
                    { id: "financial", state: c.blockers === 0 ? "done" : "blocked" },
                    { id: "warranty", state: p.status === "warranty" ? "pending" : p.warrantyEnd ? "pending" : ["closing", "closed"].includes(p.status) ? "done" : "na" },
                    { id: "final", state: c.canClose && ["closing"].includes(p.status) ? "pending" : "na" },
                ] };
        });
    }
    closingList() { return this.call(() => this.db.projects.map((p) => { const c = closingChecklist(this.db, p); return { id: p.id, code: p.code, name: p.name, status: p.status, readiness: c.readiness, blockers: c.blockers, canClose: c.canClose }; })); }
    setClosingItem(projectId, itemId, state, reason) {
        return this.call(() => {
            const perm = itemId === "fm_approval" ? "closing_approve" : state === "exception" ? "exception_handle" : "fcc_view";
            this.require(perm);
            if (state === "exception" && !reason) throw new ApiError("validation", "A justified exception requires a reason");
            const p = this.getProject(projectId);
            p.closingManual = { ...p.closingManual, [itemId]: state };
            this.db.audit.push({ id: this.db.audit.length + 1, at: new Date().toISOString(), user: 6, projectId: p.id, action: `closing_${state}`, model: "construction.financial.closing", ref: itemId, reason, channel: "web" });
            this.persist();
            return closingChecklist(this.db, p);
        });
    }
    finalClose(projectId) {
        return this.call(() => {
            this.require("project_close");
            const p = this.getProject(projectId);
            const c = closingChecklist(this.db, p);
            if (!c.canClose) throw new ApiError("blocked", `Final closing blocked by ${c.blockers} material item(s)`, 409);
            return { ok: true };
        });
    }

    // ---------------------------------------------------------------- configuration
    accountingConfig() {
        return this.call(() => ({
            ...this.config, accounts: ACCOUNTS, policyOptions: Object.fromEntries(Object.entries(POLICIES).map(([k, v]) => [k, v.options])),
            checks: this.configChecks(),
        }));
    }
    configChecks() {
        return this.config.mapping.map((m) => {
            const acc = ACCOUNTS.find((a) => a.id === m.account);
            let state = "done", issue = null;
            if (!m.account) { state = "blocked"; issue = "unmapped"; }
            else if (!acc) { state = "blocked"; issue = "not_found"; }
            else if (acc.type !== m.expected && !(m.expected.startsWith("expense") && acc.type.startsWith("expense"))) { state = "pending"; issue = "type_mismatch"; }
            return { key: m.key, state, issue };
        });
    }
    saveAccountingConfig(cfg) {
        return this.call(() => {
            this.require("accounting_config_manage");
            for (const m of cfg.mapping) if (m.account && !ACCOUNTS.find((a) => a.id === m.account)) throw new ApiError("validation", `Unknown account ${m.account}`);
            this.config = { ...this.config, mapping: cfg.mapping, policies: cfg.policies, journals: cfg.journals };
            this.persist();
            return { ...this.config, checks: this.configChecks() };
        });
    }
    previewEntry(eventType, amount) {
        return this.call(() => {
            const tpl = EVENT_TEMPLATES[eventType];
            const base = amount || tpl.amount;
            const map = Object.fromEntries(this.config.mapping.map((m) => [m.key, m.account]));
            const fixed = { vat: "2210", receivable: "1210", inventory: "1410", payable: "2110", accrued_payroll: "2150" };
            const lines = tpl.lines.map(([key, side, ratio]) => {
                const account = map[key] ?? fixed[key] ?? null;
                const v = Math.round(base * ratio * 100) / 100;
                return { key, account, accountName: account ? accountById[account]?.name : null, debit: side === "debit" ? v : 0, credit: side === "credit" ? v : 0 };
            });
            const d = lines.reduce((a, l) => a + l.debit, 0), c = lines.reduce((a, l) => a + l.credit, 0);
            const missing = lines.filter((l) => !l.account).map((l) => l.key);
            return { eventType, amount: base, lines, balanced: Math.abs(d - c) < 0.01, totalDebit: d, totalCredit: c, missing, journal: eventType.includes("advance") ? this.config.journals.bank : this.config.journals.misc,
                checks: [
                    { id: "company", ok: true }, { id: "active", ok: true }, { id: "type", ok: true }, { id: "journal", ok: true }, { id: "currency", ok: true },
                    { id: "balanced", ok: Math.abs(d - c) < 0.01 }, { id: "period_open", ok: true }, { id: "permission", ok: this.can("entry_post") },
                    { id: "duplicate", ok: true }, { id: "mapped", ok: missing.length === 0 },
                ] };
        });
    }
    lifecycle() { return this.call(() => LIFECYCLE.map((l) => ({ ...l, name: accountById[l.account].name, debitName: accountById[l.debit].name, creditName: accountById[l.credit].name }))); }
    permissionsMatrix() { return this.call(() => ({ roles: ROLES, groups: PERMISSION_GROUPS, matrix: this.permissions })); }
    savePermissions(matrix) {
        return this.call(() => {
            this.require("users_manage");
            this.permissions = matrix;
            this.persist();
            return { ok: true };
        });
    }

    // ---------------------------------------------------------------- misc
    search(q) {
        return this.call(() => {
            const s = q.trim().toLowerCase();
            if (s.length < 2) return [];
            const hit = (...vals) => vals.some((v) => v && String(v).toLowerCase().includes(s));
            const out = [];
            for (const p of this.db.projects) if (hit(p.code, p.name.ar, p.name.en, PARTNERS[p.client].ar, PARTNERS[p.client].en)) out.push({ type: "project", label: p.name, sub: p.code, path: `/projects/${p.id}` });
            for (const st of this.db.stages) if (hit(st.name.ar, st.name.en)) { const p = this.db.projects.find((x) => x.id === st.projectId); out.push({ type: "stage", label: st.name, sub: p.code, path: `/stages/${st.id}` }); }
            for (const b of this.db.balanceItems) if (hit(b.ref, b.source?.ref)) out.push({ type: "balance", label: { ar: `${b.ref} — ${accountById[b.account].name.ar}`, en: `${b.ref} — ${accountById[b.account].name.en}` }, sub: b.source?.ref || "", path: `/balance/${b.id}` });
            for (const c of this.db.certificates) if (hit(c.ref, c.invoiceRef)) out.push({ type: "certificate", label: { ar: c.ref, en: c.ref }, sub: c.invoiceRef || "", path: `/projects/${c.projectId}/certificates` });
            for (const o of this.db.operations) if (hit(o.ref, o.name.ar, o.name.en)) out.push({ type: "operation", label: o.name, sub: o.ref, path: `/stages/${o.stageId}/ops/${o.type}` });
            return out.slice(0, 12);
        });
    }
    notifications() {
        return this.call(() => this.alerts().filter((a) => a.state !== "resolved").slice(0, 12));
    }
    moduleList(module) {
        return this.call(() => {
            const P = (id) => this.db.projects.find((p) => p.id === id);
            switch (module) {
                case "contracts": return this.db.projects.map((p) => ({ id: p.id, ref: p.contractRef, project: p.name, projectId: p.id, client: PARTNERS[p.client], original: p.contractOriginal, current: p.contractCurrent, advancePct: p.advancePct, retentionPct: p.retentionPct, start: p.start, end: p.end, state: p.status === "closing" ? "closed" : "approved" }));
                case "certificates": return this.db.certificates.map((c) => ({ ...c, project: P(c.projectId).name }));
                case "variations": return this.db.variations.map((v) => ({ ...v, project: P(v.projectId).name }));
                case "budgets": return this.db.projects.map((p) => { const f = projectFinancials(this.db, p); return { id: p.id, project: p.name, projectId: p.id, original: p.budgetOriginal, revised: p.budgetRevised, actual: f.actual, committed: f.committed, available: f.available, consumption: f.costConsumption, state: f.eac > p.budgetRevised ? "at_risk" : "healthy" }; });
                case "tenders": return [
                    { id: 1, ref: "TND-2026-011", name: { ar: "مستشفى الأمل — المرحلة الأولى", en: "Al Amal Hospital — Phase 1" }, client: { ar: "مجموعة الأمل الصحية", en: "Al Amal Health Group" }, submission: "2026-12-28", value: 18500000, estCost: 15100000, state: "under_review" },
                    { id: 2, ref: "TND-2026-009", name: { ar: "مجمع سكني — حي العارض", en: "Residential compound — Al Arid" }, client: { ar: "شركة العارض العقارية", en: "Al Arid Real Estate" }, submission: "2026-11-15", value: 7200000, estCost: 5900000, state: "submitted" },
                    { id: 3, ref: "TND-2026-004", name: { ar: "مدرسة ابتدائية — جدة", en: "Primary school — Jeddah" }, client: { ar: "مؤسسة المستقبل التعليمية", en: "Future Education Foundation" }, submission: "2026-07-10", value: 4100000, estCost: 3400000, state: "approved" },
                    { id: 4, ref: "TND-2026-002", name: { ar: "مستودعات تبريد", en: "Cold storage warehouses" }, client: { ar: "شركة الخليج اللوجستية", en: "Gulf Logistics Co." }, submission: "2026-05-02", value: 5600000, estCost: 4900000, state: "rejected" },
                ];
                case "subcontracts": return this.db.projects.map((p) => ({ id: p.id, ref: `SUB-${p.code.slice(4)}-01`, project: p.name, projectId: p.id, partner: PARTNERS.s1, value: Math.round(p.contractOriginal * 0.22), advance: p.id === 1 ? 30000 : Math.round((p.contractOriginal * 0.03) / 1000) * 1000, state: p.status === "closing" ? "closed" : "approved" }));
                case "execution": case "materials": case "resources": {
                    const types = { execution: ["daily_report", "progress_entry"], materials: ["material_request", "purchase_order"], resources: ["timesheet", "equipment_log", "subcontract_cert"] }[module];
                    return this.db.operations.filter((o) => types.includes(o.type)).map((o) => ({ ...o, project: P(o.projectId).name, stage: this.db.stages.find((s) => s.id === o.stageId).name })).sort((a, b) => b.date.localeCompare(a.date));
                }
                default: throw new ApiError("not_found", "Unknown module", 404);
            }
        });
    }
}
