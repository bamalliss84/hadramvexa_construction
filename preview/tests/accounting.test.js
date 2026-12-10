// Accounting acceptance tests over the demo ledger (same rules the Odoo engine must satisfy).
import { describe, it, expect } from "vitest";
import { buildDatabase } from "../src/mock/seed.js";
import { projectFinancials, openBalances, projectAccounts, closingChecklist, agingBucket, enrichBalance } from "../src/mock/domain.js";

const db = buildDatabase();
const byCode = (c) => db.projects.find((p) => p.code === c);
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

describe("ledger integrity", () => {
    it("every posted move is balanced", () => {
        for (const m of db.moves) {
            expect(Math.abs(sum(m.lines, (l) => l.debit) - sum(m.lines, (l) => l.credit))).toBeLessThan(0.01);
        }
    });
    it("event idempotency keys are unique", () => {
        const keys = db.events.map((e) => e.key);
        expect(new Set(keys).size).toBe(keys.length);
    });
    it("seed is deterministic", () => {
        const again = buildDatabase();
        expect(again.moves.length).toBe(db.moves.length);
        expect(sum(again.moves.flatMap((m) => m.lines), (l) => l.debit)).toBeCloseTo(sum(db.moves.flatMap((m) => m.lines), (l) => l.debit), 2);
    });
});

describe("Al Noor demo project matches the specification", () => {
    const p = byCode("PRJ-2026-0001");
    const f = projectFinancials(db, p);
    it("contract = original + approved variations only", () => expect(f.contractCurrent).toBe(1100000));
    it("budget, actual and progress", () => {
        expect(f.budgetRevised).toBe(870000);
        expect(f.actual).toBeCloseTo(450000, 0);
        expect(f.progress).toBeCloseTo(52, 0);
        expect(f.planned).toBeCloseTo(60, 0);
    });
    it("advance of 100,000 recovered 17,000 + 17,000 leaves 66,000", () => {
        const adv = openBalances(db, (b) => b.projectId === p.id && b.kind === "customer_advance")[0];
        expect(adv.amount).toBeCloseTo(100000, 2);
        expect(adv.settlements.map((s) => s.amount)).toEqual([17000, 17000]);
        expect(adv.remaining).toBeCloseTo(66000, 2);
        expect(adv.status).toBe("partially_settled");
    });
});

describe("portfolio demo targets", () => {
    it.each([
        ["PRJ-2025-0018", 4500000, 3600000, 1620000, 45],
        ["PRJ-2025-0014", 2400000, 1900000, 1740000, 91],
    ])("%s", (code, contract, budget, actual, progress) => {
        const f = projectFinancials(db, byCode(code));
        expect(f.contractCurrent).toBe(contract);
        expect(f.budgetRevised).toBe(budget);
        expect(f.actual).toBeCloseTo(actual, 0);
        expect(f.progress).toBeCloseTo(progress, 0);
    });
});

describe("financial control", () => {
    it("controlled-account ledger equals open items except the intentional manual entry", () => {
        const diffs = db.projects.flatMap((p) => projectAccounts(db, p.id).filter((a) => Math.abs(a.reconDiff || 0) > 0.01).map((a) => `${p.code}:${a.account}`));
        expect(diffs).toEqual(["PRJ-2025-0018:2140"]);
    });
    it("net-zero accounts with unmatched items are flagged, not treated as closed", () => {
        const accs = projectAccounts(db, byCode("PRJ-2024-0003").id);
        expect(accs.some((a) => a.netZeroUnmatched)).toBe(true);
    });
    it("aging buckets", () => {
        expect([0, 30, 31, 60, 61, 90, 91, 180, 181].map(agingBucket)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
    });
    it("status priority: flags override due-date status", () => {
        const bi = { ...db.balanceItems[0], flags: ["disputed"], dueDate: "2020-01-01" };
        expect(enrichBalance(db, bi).status).toBe("disputed");
    });
    it("fully settled project can close; active project cannot", () => {
        expect(closingChecklist(db, byCode("PRJ-2023-0012")).canClose).toBe(true);
        expect(closingChecklist(db, byCode("PRJ-2026-0001")).canClose).toBe(false);
    });
});
