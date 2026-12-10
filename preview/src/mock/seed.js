// Deterministic demo database. Every figure shown in the preview is derived from
// these records (ledger lines, balance items, certificates), never typed twice.
import {
    AS_OF, PROJECT_DEFS, STAGE_TEMPLATES, COST_TYPES, NOOR_BOQ, PARTNERS,
} from "./reference.js";

const r2 = (v) => Math.round(v * 100) / 100;
const r0 = (v, step = 100) => Math.round(v / step) * step;
const d = (s) => new Date(`${s}T00:00:00Z`);
const iso = (dt) => dt.toISOString().slice(0, 10);
export const addDays = (s, n) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const addMonths = (s, n) => { const x = d(s); x.setUTCMonth(x.getUTCMonth() + n); return iso(x); };
const days = (a, b) => Math.round((d(b) - d(a)) / 86400000);
const minDate = (a, b) => (a < b ? a : b);
const monthKey = (s) => s.slice(0, 7);

function rng(seed) {
    return () => {
        seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Fill stages sequentially to hit a weighted target, then overlap the active stage with the next. */
function distribute(weights, target) {
    let remaining = target;
    const pts = weights.map((w) => { const p = Math.min(w, Math.max(0, remaining)); remaining -= p; return p; });
    const i = pts.findIndex((p, k) => p > 0 && p < weights[k]);
    if (i > 0 && pts[i - 1] === weights[i - 1] && i + 1 < weights.length) {
        // parallel work: shift part of the active stage into the next one
        const shift = Math.min(pts[i] * 0.12, weights[i + 1] * 0.25);
        pts[i] -= shift; pts[i + 1] += shift;
    }
    return pts.map((p, k) => r2((p / weights[k]) * 100));
}

function sCurve(f) { return f <= 0 ? 0 : f >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * f); }

export function buildDatabase() {
    const db = {
        asOf: AS_OF, projects: [], stages: [], certificates: [], variations: [], moves: [], events: [],
        balanceItems: [], operations: [], boq: [], budgets: [], audit: [], seq: 1000,
    };
    const rnd = rng(42);
    let moveSeq = 1, evSeq = 1, biSeq = 1, opSeq = 1, auditSeq = 1;

    const addMove = (m) => {
        const id = moveSeq++;
        const debit = r2(m.lines.reduce((a, l) => a + (l.debit || 0), 0));
        const credit = r2(m.lines.reduce((a, l) => a + (l.credit || 0), 0));
        if (Math.abs(debit - credit) > 0.005) throw new Error(`Unbalanced demo move ${m.ref}: ${debit} != ${credit}`);
        const move = { id, state: "posted", journal: "MISC", ...m, ref: m.ref || `MOVE/${String(id).padStart(5, "0")}` };
        move.lines = m.lines.map((l, k) => ({ id: `${id}-${k}`, debit: 0, credit: 0, projectId: m.projectId ?? null, ...l, debit: r2(l.debit || 0), credit: r2(l.credit || 0) }));
        db.moves.push(move);
        if (m.eventType) {
            const ev = {
                id: evSeq++, key: `${m.eventType}:${m.sourceModel || "manual"}:${m.sourceRef || id}`, type: m.eventType,
                projectId: m.projectId ?? null, stageId: m.stageId ?? null, date: m.date, moveId: id, state: "posted",
                sourceModel: m.sourceModel, sourceRef: m.sourceRef, sourceLabel: m.sourceLabel, amount: debit,
                createdBy: m.createdBy || 4, approvedBy: m.approvedBy || 6, channel: "web",
            };
            db.events.push(ev);
            move.eventId = ev.id;
        }
        return move;
    };
    const addBI = (b) => {
        const item = { id: biSeq++, settlements: [], flags: [], currency: "SAR", ...b };
        item.ref = `BAL-${String(item.id).padStart(5, "0")}`;
        db.balanceItems.push(item);
        return item;
    };
    const settle = (bi, s) => bi.settlements.push({ id: `${bi.id}-${bi.settlements.length + 1}`, ...s, amount: r2(s.amount) });
    const audit = (a) => db.audit.push({ id: auditSeq++, channel: "web", ...a });

    for (const def of PROJECT_DEFS) {
        const tpl = STAGE_TEMPLATES[def.template];
        const approvedVO = def.variations.filter((v) => v.state === "approved");
        const contractCurrent = def.contract + approvedVO.reduce((a, v) => a + v.amount, 0);
        const budgetRevised = def.budget + approvedVO.reduce((a, v) => a + v.budget, 0);
        const p = {
            ...def, companyId: 1, contractOriginal: def.contract, contractCurrent, budgetOriginal: def.budget, budgetRevised,
            contractRef: `CON-${def.code.slice(4)}`, analytic: `AA-${def.code.slice(4)}`, closingManual: {},
        };
        delete p.contract; delete p.budget;
        db.projects.push(p);

        // ---- Stages ----------------------------------------------------------------
        const weights = tpl.stages.map((s) => s[1]);
        const prog = distribute(weights, def.progress);
        const plan = distribute(weights, def.planned);
        const dur = days(def.start, def.end);
        let cum = 0;
        const stageIds = [];
        tpl.stages.forEach(([key, w, name, cc], i) => {
            const sStart = addDays(def.start, Math.round((cum / 100) * dur * 0.92));
            const sEnd = addDays(def.start, Math.min(dur, Math.round(((cum + w) / 100) * dur * 1.04) + 10));
            cum += w;
            const progress = prog[i];
            let status = "not_started";
            if (progress >= 100) status = def.status === "closing" ? "closed" : "completed";
            else if (progress > 0) status = def.status === "on_hold" ? "on_hold" : sEnd < AS_OF ? "delayed" : (i === 3 && def.id === 1 ? "in_progress" : "in_progress");
            else if (sStart < AS_OF && def.status !== "on_hold") status = "delayed";
            const id = def.id * 100 + i + 1;
            stageIds.push(id);
            db.stages.push({
                id, projectId: def.id, key, seq: i + 1, name, weight: w, costCode: cc, progress, planned: plan[i],
                plannedStart: sStart, plannedEnd: sEnd, actualStart: progress > 0 ? addDays(sStart, Math.round(rnd() * 12)) : null,
                actualEnd: progress >= 100 ? addDays(sEnd, Math.round(rnd() * 20) - 5) : null,
                predecessor: i ? id - 1 : null, manager: def.id === 1 ? [7, 7, 7, 7, 7, 9, 7, 1][i] : def.pm, status,
                budget: r2((budgetRevised * w) / 100),
            });
        });
        if (def.id === 1) db.stages.find((s) => s.id === 105).status = "in_progress";

        // ---- Certificates (client progress billing) --------------------------------
        const advance = r2((def.contract * def.advancePct) / 100);
        const retentionCap = r2(def.contract * 0.1);
        const certTotal = contractCurrent * (def.progress / 100) * def.certLag;
        let grosses;
        if (def.id === 1) grosses = [170000, 170000, 160000];
        else {
            const w = [...Array(def.nCerts).keys()].map((i) => 1 + 0.35 * Math.sin(i + 1));
            const sw = w.reduce((a, b) => a + b, 0);
            grosses = w.map((x) => r0((certTotal * x) / sw, 500));
            if (def.progress === 100) grosses[grosses.length - 1] = r2(contractCurrent - grosses.slice(0, -1).reduce((a, b) => a + b, 0));
        }
        const active = ["active", "delayed", "on_hold"].includes(def.status);
        const billEnd = minDate(def.end, addDays(AS_OF, -12));
        const span = days(addMonths(def.start, 2), billEnd);
        let recovered = 0, retained = 0, cumGross = 0;
        const certs = grosses.map((gross, i) => {
            const n = grosses.length;
            const date = def.id === 1 ? ["2026-08-31", "2026-10-31", "2026-11-30"][i] : addDays(addMonths(def.start, 2), Math.round((span * (i + 1)) / n));
            let state = "paid";
            if (active) state = i === n - 1 ? "submitted" : i === n - 2 ? "invoiced" : "paid";
            if (def.id === 8 && i === n - 1) state = "invoiced";
            const billed = state !== "submitted";
            const recovery = billed ? r2(Math.min((gross * def.advancePct) / 100, advance - recovered)) : r2(Math.min((gross * def.advancePct) / 100, advance - recovered));
            const retention = r2(Math.min((gross * def.retentionPct) / 100, retentionCap - retained));
            if (billed) { recovered += recovery; retained += retention; }
            const taxable = r2(gross - recovery);
            const vat = r2(taxable * 0.15);
            const net = r2(taxable - retention + vat);
            cumGross += gross;
            const cert = {
                id: def.id * 100 + i + 1, ref: `CERT-${def.code.slice(4)}-${String(i + 1).padStart(2, "0")}`, projectId: def.id, seq: i + 1,
                date, periodTo: date, gross, recovery, retention, deductions: 0, taxable, vat, net, cumulative: r2(cumGross), state,
                collected: state === "paid" ? net : state === "invoiced" ? (def.id === 8 ? r2(net * 0.4) : 0) : 0,
                invoiceRef: billed ? `INV/${date.slice(0, 4)}/${String(def.id * 100 + i + 1).padStart(5, "0")}` : null,
                createdBy: 9, approvedBy: billed ? 1 : null,
            };
            db.certificates.push(cert);
            return cert;
        });

        // ---- Variations ------------------------------------------------------------
        def.variations.forEach((v, i) => db.variations.push({
            id: def.id * 10 + i + 1, ref: `VO-${def.code.slice(4)}-${String(i + 1).padStart(2, "0")}`, projectId: def.id, ...v,
            description: i === 0 ? { ar: "إضافة دور ملحق علوي وأعمال سترة", en: "Additional roof annex and parapet works" } : { ar: "تعديل مواصفات الواجهات", en: "Facade specification change" },
            daysImpact: i === 0 ? 30 : 10,
        }));

        // ---- Ledger: advance receipt -------------------------------------------------
        const advDate = addDays(def.start, 10);
        const advMove = addMove({
            date: advDate, journal: "BNK", projectId: def.id, eventType: "customer_advance", sourceModel: "construction.contract", sourceRef: p.contractRef,
            sourceLabel: { ar: "استلام دفعة مقدمة", en: "Advance payment received" }, partner: def.client,
            lines: [
                { account: "1110", debit: advance * 1.15 },
                { account: "2310", credit: advance, partner: def.client },
                { account: "2210", credit: advance * 0.15 },
            ],
        });
        const advBI = addBI({
            kind: "customer_advance", account: "2310", side: "credit", projectId: def.id, stageId: null, partner: def.client, amount: advance,
            date: advDate, dueDate: def.end, originMoveId: advMove.id, eventId: advMove.eventId, responsible: 5,
            source: { model: "construction.contract", ref: p.contractRef, label: { ar: `عقد ${def.name.ar}`, en: `${def.name.en} contract` } },
        });

        // ---- Ledger: certificate invoices, collections, retentions ----------------------
        const retentionItems = [];
        for (const c of certs) {
            if (c.state === "submitted") continue;
            const inv = addMove({
                date: c.date, journal: "INV", projectId: def.id, eventType: "client_invoice", sourceModel: "construction.certificate", sourceRef: c.ref,
                sourceLabel: { ar: `فوترة المستخلص ${c.seq}`, en: `Certificate ${c.seq} invoice` }, partner: def.client, ref: c.invoiceRef,
                lines: [
                    { account: "1210", debit: c.net, partner: def.client },
                    { account: "2310", debit: c.recovery, partner: def.client },
                    { account: "1340", debit: c.retention, partner: def.client },
                    { account: "4100", credit: c.gross },
                    { account: "2210", credit: c.vat },
                ],
            });
            c.moveId = inv.id;
            if (c.recovery > 0) settle(advBI, { date: c.date, moveId: inv.id, type: "advance_recovery", sourceRef: c.ref, amount: c.recovery, label: { ar: `استرداد من المستخلص ${c.seq}`, en: `Recovered in certificate ${c.seq}` } });
            if (c.retention > 0) {
                retentionItems.push(addBI({
                    kind: "customer_retention", account: "1340", side: "debit", projectId: def.id, partner: def.client, amount: c.retention,
                    date: c.date, dueDate: def.warrantyEnd || addDays(def.end, 365), originMoveId: inv.id, eventId: inv.eventId, responsible: 5,
                    source: { model: "construction.certificate", ref: c.ref, label: { ar: `المستخلص ${c.seq}`, en: `Certificate ${c.seq}` } },
                }));
            }
            if (c.collected > 0) {
                addMove({
                    date: addDays(c.date, 28), journal: "BNK", projectId: def.id, eventType: "client_collection", sourceModel: "account.payment",
                    sourceRef: `PAY-${c.ref}`, sourceLabel: { ar: `تحصيل المستخلص ${c.seq}`, en: `Certificate ${c.seq} collection` }, partner: def.client,
                    lines: [{ account: "1110", debit: c.collected }, { account: "1210", credit: c.collected, partner: def.client }],
                });
            }
        }
        // retention release: warranty (50% at provisional handover) / closing (100%)
        if (def.status === "warranty" || def.settledAll) {
            const share = def.settledAll ? 1 : 0.5;
            const relDate = def.settledAll ? "2025-11-15" : addDays(def.end, 30);
            const total = r2(retentionItems.reduce((a, b) => a + r2(b.amount * share), 0));
            const rel = addMove({
                date: relDate, journal: "INV", projectId: def.id, eventType: "retention_release", sourceModel: "construction.retention.release",
                sourceRef: `REL-${def.code.slice(4)}`, sourceLabel: { ar: "الإفراج عن المحتجزات", en: "Retention release" }, partner: def.client,
                lines: [{ account: "1210", debit: total, partner: def.client }, { account: "1340", credit: total, partner: def.client }],
            });
            addMove({
                date: addDays(relDate, 20), journal: "BNK", projectId: def.id, eventType: "client_collection", sourceModel: "account.payment",
                sourceRef: `PAY-REL-${def.code.slice(4)}`, sourceLabel: { ar: "تحصيل المحتجزات المفرج عنها", en: "Released retention collected" }, partner: def.client,
                lines: [{ account: "1110", debit: total }, { account: "1210", credit: total, partner: def.client }],
            });
            for (const it of retentionItems) settle(it, { date: relDate, moveId: rel.id, type: "retention_release", sourceRef: `REL-${def.code.slice(4)}`, amount: it.amount * share, label: { ar: "إفراج عن محتجز", en: "Retention released" } });
        }

        // ---- Subcontractor advance & retention -----------------------------------------
        const subAdv = def.id === 1 ? 30000 : r0(def.contract * 0.03, 1000);
        const sDate = addDays(def.start, 45);
        const sa = addMove({
            date: sDate, journal: "BNK", projectId: def.id, stageId: stageIds[3], eventType: "subcontract_advance", sourceModel: "construction.subcontract",
            sourceRef: `SUB-${def.code.slice(4)}-01`, sourceLabel: { ar: "دفعة مقدمة لمقاول باطن", en: "Subcontractor advance paid" }, partner: "s1",
            lines: [{ account: "1360", debit: subAdv, partner: "s1", stageId: stageIds[3] }, { account: "1110", credit: subAdv }],
        });
        const subBI = addBI({
            kind: "subcontract_advance", account: "1360", side: "debit", projectId: def.id, stageId: stageIds[3], partner: "s1", amount: subAdv,
            date: sDate, dueDate: def.end, originMoveId: sa.id, eventId: sa.eventId, responsible: 4,
            source: { model: "construction.subcontract", ref: `SUB-${def.code.slice(4)}-01`, label: { ar: "عقد مقاول الباطن — الهيكل", en: "Subcontract — structure" } },
        });
        if (def.id === 6) subBI.flags.push("disputed");
        const subRecovered = def.id === 1 ? 6000 : def.progress >= 100 ? subAdv : r0(subAdv * Math.min(1, (def.progress / 100) * 1.1), 100);
        const subCost = def.actual * 0.2;
        const subRet = r0(subCost * 0.05, 10);
        const subBill = addMove({
            date: addDays(AS_OF, -40 - def.id), journal: "BILL", projectId: def.id, stageId: stageIds[3], eventType: "subcontract_certificate",
            sourceModel: "construction.subcontract.certificate", sourceRef: `SC-${def.code.slice(4)}-01`, partner: "s1",
            sourceLabel: { ar: "مستخلص مقاول الباطن", en: "Subcontractor certificate" },
            lines: [
                { account: "2110", debit: subRecovered + subRet, partner: "s1" },
                { account: "1360", credit: subRecovered, partner: "s1", stageId: stageIds[3] },
                { account: "2330", credit: subRet, partner: "s1" },
            ],
        });
        if (subRecovered > 0) settle(subBI, { date: subBill.date, moveId: subBill.id, type: "advance_recovery", sourceRef: `SC-${def.code.slice(4)}-01`, amount: subRecovered, label: { ar: "خصم من مستخلص المقاول", en: "Deducted in subcontract certificate" } });
        const subRetBI = addBI({
            kind: "subcontract_retention", account: "2330", side: "credit", projectId: def.id, stageId: stageIds[3], partner: "s1", amount: subRet,
            date: subBill.date, dueDate: addDays(def.end, 365), originMoveId: subBill.id, eventId: subBill.eventId, responsible: 4,
            source: { model: "construction.subcontract.certificate", ref: `SC-${def.code.slice(4)}-01`, label: { ar: "مستخلص مقاول الباطن", en: "Subcontractor certificate" } },
        });
        if (def.settledAll) {
            const rel = addMove({ date: "2025-12-01", journal: "BILL", projectId: def.id, eventType: "subcontract_retention_release", sourceModel: "construction.retention.release",
                sourceRef: `SREL-${def.code.slice(4)}`, sourceLabel: { ar: "الإفراج عن محتجزات المقاول", en: "Subcontractor retention release" }, partner: "s1",
                lines: [{ account: "2330", debit: subRet, partner: "s1" }, { account: "2110", credit: subRet, partner: "s1" }] });
            settle(subRetBI, { date: rel.date, moveId: rel.id, type: "retention_release", sourceRef: rel.sourceRef, amount: subRet, label: { ar: "إفراج وسداد", en: "Released and paid" } });
        }
        if (def.id === 8) { subRetBI.flags.push("approved_exception"); subRetBI.exceptionNote = { ar: "محتجز بانتظار تسوية مطالبة المقاول — استثناء معتمد من المدير المالي", en: "Held pending subcontractor claim settlement — exception approved by Finance Manager" }; }

        // ---- Special operational balances --------------------------------------------
        let specialCost = 0;
        const special = (o) => {
            const mv = addMove({
                date: o.date, journal: o.journal || "MISC", projectId: o.projectId === undefined ? def.id : o.projectId, stageId: o.stageId, eventType: o.noSource ? undefined : o.event,
                sourceModel: o.noSource ? undefined : o.model, sourceRef: o.noSource ? undefined : o.ref, sourceLabel: o.label, partner: o.partner, manual: !!o.noSource,
                lines: o.lines,
            });
            specialCost += o.lines.filter((l) => l.account.startsWith("5")).reduce((a, l) => a + l.debit - (l.credit || 0), 0);
            if (o.noBI) return mv;
            const bi = addBI({
                kind: o.kind, account: o.account, side: o.side, projectId: o.projectId === undefined ? def.id : o.projectId, stageId: o.stageId || null,
                partner: o.partner, amount: o.amount, date: o.date, dueDate: o.due, originMoveId: mv.id, eventId: mv.eventId, responsible: o.responsible,
                source: o.noSource ? null : { model: o.model, ref: o.ref, label: o.label }, flags: o.flags || [],
            });
            (o.settlements || []).forEach((s) => {
                const sm = addMove({ date: s.date, journal: "MISC", projectId: def.id, eventType: o.event + "_settlement", sourceModel: o.model, sourceRef: s.ref, sourceLabel: s.label, partner: o.partner, lines: s.lines });
                specialCost += s.lines.filter((l) => l.account.startsWith("5")).reduce((a, l) => a + l.debit - (l.credit || 0), 0);
                settle(bi, { date: s.date, moveId: sm.id, type: s.type, sourceRef: s.ref, amount: s.amount, label: s.label });
            });
            return mv;
        };
        if (def.id === 1) {
            special({ kind: "grni", account: "2140", side: "credit", amount: 12400, date: "2026-09-26", due: "2026-10-26", event: "goods_receipt", model: "stock.picking", ref: "WH/IN/00231",
                stageId: 104, partner: "v2", responsible: 8, label: { ar: "استلام حديد تسليح — بانتظار فاتورة المورد", en: "Rebar receipt — awaiting vendor bill" },
                lines: [{ account: "1410", debit: 12400, stageId: 104 }, { account: "2140", credit: 12400, partner: "v2", stageId: 104 }] });
            special({ kind: "accrual", account: "2150", side: "credit", amount: 10000, date: "2026-11-30", due: "2026-12-20", event: "accrual", model: "construction.equipment.log", ref: "EQL-2026-0114",
                stageId: 104, partner: "v3", responsible: 4, label: { ar: "استحقاق إيجار رافعة برجية — نوفمبر", en: "Tower crane rent accrual — November" },
                lines: [{ account: "5300", debit: 10000, stageId: 104 }, { account: "2150", credit: 10000, partner: "v3", stageId: 104 }] });
            special({ kind: "custody", account: "1380", side: "debit", amount: 5000, date: "2026-10-05", due: "2026-11-05", event: "custody_issue", model: "construction.custody", ref: "CUS-2026-0042",
                partner: null, responsible: 7, label: { ar: "عهدة نقدية لمهندس الموقع", en: "Site engineer cash custody" },
                lines: [{ account: "1380", debit: 5000 }, { account: "1110", credit: 5000 }],
                settlements: [] });
        }
        if (def.id === 2) {
            special({ kind: "in_transit", account: "1370", side: "debit", amount: 45000, date: "2026-11-28", due: "2026-12-28", event: "goods_in_transit", model: "purchase.order", ref: "PO/2026/00412",
                partner: "v1", responsible: 8, label: { ar: "مواد عزل مستوردة — ملكية منتقلة قبل الاستلام", en: "Imported insulation — title passed before receipt" },
                lines: [{ account: "1370", debit: 45000 }, { account: "2110", credit: 45000, partner: "v1" }] });
            special({ kind: "grni", account: "2140", side: "credit", amount: 18600, date: "2026-11-20", due: "2027-01-05", event: "goods_receipt", model: "stock.picking", ref: "WH/IN/00248",
                partner: "v1", responsible: 8, label: { ar: "استلام خرسانة جاهزة — فوترة جزئية", en: "Ready-mix receipt — partially billed" },
                lines: [{ account: "1410", debit: 18600 }, { account: "2140", credit: 18600, partner: "v1" }],
                settlements: [{ date: "2026-12-01", ref: "BILL/2026/00877", type: "vendor_bill", amount: 6200, label: { ar: "فاتورة مورد جزئية", en: "Partial vendor bill" },
                    lines: [{ account: "2140", debit: 6200, partner: "v1" }, { account: "2110", credit: 6200, partner: "v1" }] }] });
            // Ledger line on a controlled account with no balance item: produces a reconciliation difference.
            special({ noBI: true, noSource: true, date: "2026-12-03", label: { ar: "قيد يدوي — تسوية استلام", en: "Manual entry — receipt adjustment" },
                lines: [{ account: "5100", debit: 2350 }, { account: "2140", credit: 2350 }] });
        }
        if (def.id === 3) {
            special({ kind: "accrual", account: "2150", side: "credit", amount: 22000, date: "2026-10-31", due: "2026-11-15", event: "accrual", model: "construction.subcontract.certificate", ref: "SC-2025-0014-07",
                stageId: 306, partner: "s2", responsible: 4, label: { ar: "أعمال تشطيبات منفذة — فاتورة المقاول لم تصل", en: "Finishing works done — subcontractor invoice not received" },
                lines: [{ account: "5400", debit: 22000, stageId: 306 }, { account: "2150", credit: 22000, partner: "s2", stageId: 306 }] });
        }
        if (def.id === 4) {
            special({ kind: "custody", account: "1380", side: "debit", amount: 8000, date: "2026-08-30", due: "2026-09-30", event: "custody_issue", model: "construction.custody", ref: "CUS-2026-0031",
                responsible: 7, label: { ar: "عهدة مشتريات نثرية للموقع", en: "Site petty purchases custody" },
                lines: [{ account: "1380", debit: 8000 }, { account: "1110", credit: 8000 }],
                settlements: [{ date: "2026-09-25", ref: "CUS-SET-0031-1", type: "custody_clearance", amount: 2600, label: { ar: "تصفية جزئية بفواتير", en: "Partial clearance with receipts" },
                    lines: [{ account: "5900", debit: 2600 }, { account: "1380", credit: 2600 }] }] });
            special({ kind: "custody", account: "1380", side: "debit", amount: 3500, date: "2026-11-15", due: "2026-12-15", event: "custody_issue", model: "construction.custody", ref: "CUS-2026-0047",
                responsible: 7, label: { ar: "عهدة وقود المعدات", en: "Equipment fuel custody" },
                lines: [{ account: "1380", debit: 3500 }, { account: "1110", credit: 3500 }] });
            special({ kind: "accrual", account: "2150", side: "credit", amount: 7500, date: "2026-11-12", due: null, noSource: true, responsible: null, flags: ["missing_source"],
                label: { ar: "قيد يدوي على حساب مصاريف مستحقة دون مستند", en: "Manual accrual without source document" },
                lines: [{ account: "5900", debit: 7500 }, { account: "2150", credit: 7500 }] });
        }
        if (def.id === 8) {
            special({ kind: "grni", account: "2140", side: "credit", amount: 15000, date: "2025-11-20", due: "2025-12-20", event: "goods_receipt", model: "stock.picking", ref: "WH/IN/00102",
                partner: "v1", responsible: 8, flags: ["unmatched"], label: { ar: "استلام أسفلت — غير مطابق", en: "Asphalt receipt — unmatched" },
                lines: [{ account: "1410", debit: 15000 }, { account: "2140", credit: 15000, partner: "v1" }] });
            special({ kind: "grni", account: "2140", side: "debit", amount: 15000, date: "2025-12-05", due: "2025-12-20", event: "vendor_bill", model: "account.move", ref: "BILL/2025/00611",
                partner: "v1", responsible: 8, flags: ["unmatched"], label: { ar: "فاتورة أسفلت مرحّلة على استلام مختلف", en: "Asphalt bill posted against a different receipt" },
                lines: [{ account: "2140", debit: 15000, partner: "v1" }, { account: "2110", credit: 15000, partner: "v1" }] });
        }

        // ---- Monthly project costs (ledger) -------------------------------------------
        const costEnd = minDate(def.end, addDays(AS_OF, -5));
        const nMonths = Math.max(1, Math.round(days(def.start, costEnd) / 30.4));
        const toBook = def.actual - specialCost;
        const monthW = [...Array(nMonths).keys()].map((i) => sCurve((i + 1) / nMonths) - sCurve(i / nMonths) + 0.004);
        const sw = monthW.reduce((a, b) => a + b, 0);
        let booked = 0;
        monthW.forEach((w, i) => {
            const amount = i === nMonths - 1 ? r2(toBook - booked) : r2((toBook * w) / sw);
            booked += amount;
            const date = addDays(addMonths(def.start, i), 26);
            const lines = [];
            let sumCredit = 0;
            COST_TYPES.forEach((ct, k) => {
                const v = k === COST_TYPES.length - 1 ? r2(amount - sumCredit) : r2(amount * ct.share);
                sumCredit += v;
                lines.push({ account: ct.account, debit: v, costType: ct.id });
            });
            const mat = lines[0].debit;
            lines.push({ account: "1410", credit: mat }, { account: "2110", credit: r2(amount - mat) });
            addMove({ date, journal: "COST", projectId: def.id, eventType: "project_cost", sourceModel: "construction.cost.batch", sourceRef: `CB-${def.code.slice(4)}-${String(i + 1).padStart(2, "0")}`,
                sourceLabel: { ar: "تكاليف المشروع الشهرية (مواد، عمالة، معدات، مقاولون)", en: "Monthly project costs (materials, labor, equipment, subcontract)" }, lines });
        });

        // ---- Revenue recognition (cost-to-cost demo policy) -------------------------------
        const eac = def.forecastToComplete ? def.actual + def.forecastToComplete : Math.max(budgetRevised, def.actual);
        const poc = def.progress >= 100 ? 1 : Math.min(1, def.actual / eac);
        const revenue = r2(contractCurrent * poc);
        const billed = certs.filter((c) => c.state !== "submitted").reduce((a, c) => a + c.gross, 0);
        const diff = r2(revenue - billed);
        Object.assign(p, { eac, pocAccounting: r2(poc * 100) });
        if (Math.abs(diff) >= 1) {
            const asset = diff > 0;
            const mv = addMove({
                date: "2026-11-30", journal: "MISC", projectId: def.id, eventType: "revenue_recognition", sourceModel: "construction.revenue.recognition",
                sourceRef: `REV-${def.code.slice(4)}-2026-11`, sourceLabel: { ar: "الاعتراف بالإيراد — نوفمبر 2026", en: "Revenue recognition — Nov 2026" },
                lines: asset ? [{ account: "1350", debit: diff, partner: def.client }, { account: "4100", credit: diff }]
                    : [{ account: "4100", debit: -diff }, { account: "2320", credit: -diff, partner: def.client }],
            });
            addBI({
                kind: asset ? "contract_asset" : "contract_liability", account: asset ? "1350" : "2320", side: asset ? "debit" : "credit", projectId: def.id,
                partner: def.client, amount: Math.abs(diff), date: "2026-11-30", dueDate: null, originMoveId: mv.id, eventId: mv.eventId, responsible: 5,
                source: { model: "construction.revenue.recognition", ref: `REV-${def.code.slice(4)}-2026-11`, label: { ar: "احتساب الإيراد حسب نسبة التكلفة", en: "Cost-to-cost revenue measurement" } },
            });
        }

        // ---- Closing checklist manual states --------------------------------------------
        if (def.settledAll) p.closingManual = Object.fromEntries(["works_approved", "inventory_reconciled", "materials_handled", "revenue_reviewed", "costs_reviewed", "profit_reviewed", "warranty_reviewed", "accountant_approval", "fm_approval", "pm_approval", "retention_documented", "contract_assets_reviewed", "contract_liabilities_reviewed"].map((k) => [k, "done"]));
        if (def.id === 8) p.closingManual = { works_approved: "done", inventory_reconciled: "done", materials_handled: "done", costs_reviewed: "done", pm_approval: "done", warranty_reviewed: "done" };
        if (def.id === 5) p.closingManual = { works_approved: "done", inventory_reconciled: "done", materials_handled: "done", pm_approval: "done" };

        // ---- Audit seed --------------------------------------------------------------
        audit({ at: `${def.start}T09:00:00`, user: 6, projectId: def.id, action: "project_created", model: "construction.project", ref: def.code, from: null, to: "draft" });
        audit({ at: `${def.start}T13:20:00`, user: 6, projectId: def.id, action: "project_approved", model: "construction.project", ref: def.code, from: "draft", to: "active" });
        for (const c of certs) audit({ at: `${c.date}T11:00:00`, user: c.approvedBy || 9, projectId: def.id, action: c.state === "submitted" ? "certificate_submitted" : "certificate_approved", model: "construction.certificate", ref: c.ref, from: c.state === "submitted" ? "draft" : "submitted", to: c.state === "submitted" ? "submitted" : "approved" });
    }

    // ---- Company-level manual entry without project (controlled account) ----------------
    {
        const mv = addMove({ date: "2026-11-22", journal: "MISC", projectId: null, manual: true, sourceLabel: { ar: "صرف عهدة دون تحديد مشروع", en: "Custody issued without project" },
            lines: [{ account: "1380", debit: 3200, projectId: null }, { account: "1110", credit: 3200, projectId: null }] });
        db.balanceItems.push({ id: biSeq, ref: `BAL-${String(biSeq++).padStart(5, "0")}`, kind: "custody", account: "1380", side: "debit", projectId: null, partner: null,
            amount: 3200, date: "2026-11-22", dueDate: "2026-12-22", originMoveId: mv.id, eventId: null, responsible: null, source: null, settlements: [], flags: ["missing_project"], currency: "SAR" });
    }

    // ---- Failed and pending accounting events (shown in alerts / event log) --------------
    db.events.push({ id: evSeq++, key: "vendor_bill:account.move:BILL/2026/00902", type: "vendor_bill", projectId: 1, stageId: 105, date: "2026-12-06", moveId: null,
        state: "failed", sourceModel: "account.move", sourceRef: "BILL/2026/00902", amount: 4800, createdBy: 4, channel: "web",
        sourceLabel: { ar: "فاتورة مورد بالدولار — كابلات", en: "USD vendor bill — cables" },
        error: { ar: "لم يُنشأ القيد: حساب فروقات العملة غير مهيأ لهذه الشركة.", en: "Entry not created: exchange difference account is not configured for this company." } });
    db.events.push({ id: evSeq++, key: "client_invoice:construction.certificate:CERT-2026-0001-03", type: "client_invoice", projectId: 1, date: "2026-11-30", moveId: null,
        state: "pending_approval", sourceModel: "construction.certificate", sourceRef: "CERT-2026-0001-03", amount: 160000, createdBy: 9, channel: "web",
        sourceLabel: { ar: "فوترة المستخلص 3", en: "Certificate 3 invoice" } });

    buildOperations(db, () => opSeq++);
    buildBoq(db);
    return db;
}

function buildBoq(db) {
    for (const p of db.projects) {
        const stages = db.stages.filter((s) => s.projectId === p.id);
        const lines = p.id === 1 ? NOOR_BOQ : stages.map((s, i) => [s.key, `${i + 1}.1`, { ar: `أعمال ${s.name.ar}`, en: `${s.name.en} works` }, "LS", 1, Math.round((p.contractOriginal * s.weight) / 100)]);
        lines.forEach(([key, code, name, unit, qty, rate], i) => {
            const st = stages.find((s) => s.key === key);
            const executed = r2((qty * st.progress) / 100);
            const approved = r2(executed * (st.progress >= 100 ? 1 : 0.9));
            const billedRatio = db.certificates.filter((c) => c.projectId === p.id && c.state !== "submitted").reduce((a, c) => a + c.gross, 0) / (p.contractCurrent * (p.progress / 100) || 1);
            db.boq.push({
                id: p.id * 1000 + i + 1, projectId: p.id, stageId: st.id, code, name, unit, qty, sellRate: rate, costRate: r2(rate * 0.8),
                sellTotal: r2(qty * rate), costTotal: r2(qty * rate * 0.8), executedQty: executed, approvedQty: approved,
                billedQty: r2(Math.min(approved, executed * Math.min(1, billedRatio))), costCode: st.costCode,
            });
        });
    }
}

const OP_TYPES = ["material_request", "purchase_order", "daily_report", "progress_entry", "timesheet", "equipment_log", "subcontract_cert"];
function buildOperations(db, next) {
    const sample = {
        material_request: [{ ar: "طلب حديد تسليح 16 مم", en: "Rebar 16mm request" }, { ar: "طلب خرسانة جاهزة C35", en: "Ready-mix C35 request" }, { ar: "طلب بلوك معزول", en: "Insulated block request" }],
        purchase_order: [{ ar: "أمر شراء حديد تسليح", en: "Rebar purchase order" }, { ar: "أمر شراء خرسانة", en: "Concrete purchase order" }],
        daily_report: [{ ar: "تقرير يومي — صب أعمدة الدور الثالث", en: "Daily report — 3rd floor columns pour" }, { ar: "تقرير يومي — أعمال الشدات", en: "Daily report — formwork" }],
        progress_entry: [{ ar: "إنجاز أعمدة الدور الثالث", en: "3rd floor columns progress" }, { ar: "إنجاز بلاطة السقف", en: "Roof slab progress" }],
        timesheet: [{ ar: "ساعات عمالة الأسبوع 48", en: "Week 48 labor hours" }, { ar: "ساعات عمالة الأسبوع 49", en: "Week 49 labor hours" }],
        equipment_log: [{ ar: "تشغيل رافعة برجية", en: "Tower crane operation" }, { ar: "تشغيل مضخة خرسانة", en: "Concrete pump operation" }],
        subcontract_cert: [{ ar: "مستخلص مقاول الشدات", en: "Formwork subcontractor certificate" }],
    };
    const states = ["approved", "submitted", "draft", "executed", "under_review"];
    for (const s of db.stages) {
        if (s.progress <= 0 || (s.progress >= 100 && s.projectId !== 1)) continue;
        const proj = db.projects.find((p) => p.id === s.projectId);
        OP_TYPES.forEach((type, ti) => {
            const n = s.projectId === 1 && s.key === "str" ? 3 : s.progress >= 100 ? 1 : 2;
            for (let k = 0; k < n; k++) {
                const id = next();
                const names = sample[type];
                const amount = type === "daily_report" || type === "progress_entry" ? null : Math.round(((s.budget * (0.02 + 0.015 * ((id * 7) % 5))) / 100)) * 100;
                db.operations.push({
                    id, ref: `${type.slice(0, 3).toUpperCase()}-${String(id).padStart(5, "0")}`, type, projectId: s.projectId, stageId: s.id,
                    contractRef: proj.contractRef, analytic: proj.analytic, costCode: s.costCode, name: names[(id + k) % names.length],
                    date: addDays(db.asOf, -((id * 3) % 40) - 1), amount, qty: type === "progress_entry" ? 4 + ((id * 3) % 9) : null,
                    state: s.progress >= 100 ? "executed" : states[(id + ti) % states.length], createdBy: [7, 8, 9][id % 3],
                    approvals: [],
                });
            }
        });
    }
}

export { OP_TYPES };
