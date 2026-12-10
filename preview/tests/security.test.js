// Server-side style rules of the API contract: permissions, redaction, SoD, idempotency, validation.
import { describe, it, expect, beforeEach } from "vitest";
import { MockApiAdapter } from "../src/mock/adapter.js";

let api;
beforeEach(() => { api = new MockApiAdapter({ storage: null, latency: [0, 0] }); });

describe("permissions", () => {
    it("financial fields are removed for roles without financial visibility", async () => {
        await api.setRole("site_engineer");
        const rows = await api.listProjects();
        expect(rows[0].restricted).toBe(true);
        expect(rows[0].contractCurrent).toBeNull();
        expect(rows[0].actual).toBeNull();
    });
    it("finance manager sees financials", async () => {
        const rows = await api.listProjects();
        expect(rows[0].contractCurrent).toBeGreaterThan(0);
    });
    it("protected endpoints reject missing permissions", async () => {
        await api.setRole("site_engineer");
        await expect(api.financePortfolio()).rejects.toMatchObject({ status: 403 });
        await expect(api.permissionsMatrix().then(() => api.savePermissions({}))).rejects.toMatchObject({ status: 403 });
    });
});

describe("operations workflow", () => {
    const stageId = () => api.db.stages.find((s) => s.projectId === 1).id;
    it("context is derived from the stage, not trusted from the client", async () => {
        const op = await api.createOperation({ type: "material_request", stageId: stageId(), name: "Rebar", amount: 1000 });
        expect(op.projectId).toBe(1);
        expect(op.analytic).toBe(api.db.projects[0].analytic);
        await expect(api.createOperation({ type: "material_request", stageId: stageId(), projectId: 2, name: "x" })).rejects.toMatchObject({ code: "validation" });
    });
    it("idempotency key returns the same operation", async () => {
        const a = await api.createOperation({ type: "daily_report", stageId: stageId(), name: "Day 1" }, "k1");
        const b = await api.createOperation({ type: "daily_report", stageId: stageId(), name: "Day 1" }, "k1");
        expect(b.id).toBe(a.id);
        expect(api.db.operations.filter((o) => o.id === a.id)).toHaveLength(1);
    });
    it("rejects negative amounts and empty names", async () => {
        await expect(api.createOperation({ type: "material_request", stageId: stageId(), name: "x", amount: -1 })).rejects.toMatchObject({ code: "validation" });
        await expect(api.createOperation({ type: "material_request", stageId: stageId(), name: " " })).rejects.toMatchObject({ code: "validation" });
    });
    it("segregation of duties: creator cannot approve", async () => {
        const op = await api.createOperation({ type: "material_request", stageId: stageId(), name: "Cement" });
        await api.transition(op.id, "submit");
        await expect(api.transition(op.id, "approve")).rejects.toMatchObject({ code: "sod" });
    });
    it("invalid transitions and missing reasons are refused", async () => {
        const op = await api.createOperation({ type: "material_request", stageId: stageId(), name: "Sand" });
        await expect(api.transition(op.id, "execute")).rejects.toMatchObject({ status: 409 });
        await api.transition(op.id, "submit");
        await expect(api.transition(op.id, "reject")).rejects.toMatchObject({ code: "validation" });
        const r = await api.transition(op.id, "reject", "Wrong quantities");
        expect(r.state).toBe("rejected");
        expect(api.db.audit.at(-1)).toMatchObject({ action: "operation_reject", reason: "Wrong quantities" });
    });
    it("closing projects block new operations", async () => {
        const p = api.db.projects.find((x) => x.status === "closing");
        const s = api.db.stages.find((x) => x.projectId === p.id);
        await expect(api.createOperation({ type: "daily_report", stageId: s.id, name: "x" })).rejects.toMatchObject({ code: "validation" });
    });
});
