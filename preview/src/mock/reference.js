// Reference data for the demo company. Bilingual labels; no real customer names.
export const AS_OF = "2026-12-10";

export const COMPANY = { id: 1, name: { ar: "شركة المقاولات التجريبية", en: "Demo Contracting Co." }, currency: "SAR" };

export const BRANCHES = [
    { id: 1, name: { ar: "فرع الرياض", en: "Riyadh Branch" } },
    { id: 2, name: { ar: "فرع جدة", en: "Jeddah Branch" } },
    { id: 3, name: { ar: "فرع الدمام", en: "Dammam Branch" } },
];

export const USERS = [
    { id: 1, name: { ar: "م. خالد العمري", en: "Eng. Khalid Al-Omari" }, role: "project_manager" },
    { id: 2, name: { ar: "م. سارة الحربي", en: "Eng. Sara Al-Harbi" }, role: "project_manager" },
    { id: 3, name: { ar: "م. فهد القحطاني", en: "Eng. Fahad Al-Qahtani" }, role: "project_manager" },
    { id: 4, name: { ar: "أحمد باوزير", en: "Ahmed Bawazir" }, role: "accountant" },
    { id: 5, name: { ar: "نورة السبيعي", en: "Noura Al-Subaie" }, role: "senior_accountant" },
    { id: 6, name: { ar: "عبدالله الكثيري", en: "Abdullah Al-Kathiri" }, role: "finance_manager" },
    { id: 7, name: { ar: "م. ياسر الشهري", en: "Eng. Yasser Al-Shehri" }, role: "site_engineer" },
    { id: 8, name: { ar: "محمد بن طالب", en: "Mohammed Bin Talib" }, role: "procurement_officer" },
    { id: 9, name: { ar: "م. ريم الدوسري", en: "Eng. Reem Al-Dosari" }, role: "quantity_surveyor" },
];

export const PARTNERS = {
    c1: { ar: "شركة النور", en: "Al Noor Company" },
    c2: { ar: "مجموعة الروضة العقارية", en: "Al Rawda Real Estate Group" },
    c3: { ar: "شركة الياسمين للتطوير", en: "Jasmine Development Co." },
    c4: { ar: "شركة الخليج اللوجستية", en: "Gulf Logistics Co." },
    c5: { ar: "مؤسسة المستقبل التعليمية", en: "Future Education Foundation" },
    c6: { ar: "شركة برج الأعمال", en: "Business Tower Co." },
    c7: { ar: "مجموعة الواحة الصحية", en: "Oasis Health Group" },
    c8: { ar: "شركة الطرق المتحدة", en: "United Roads Co." },
    s1: { ar: "مؤسسة البناء الحديث (مقاول باطن)", en: "Modern Build Est. (Subcontractor)" },
    s2: { ar: "شركة الأنظمة الكهروميكانيكية", en: "MEP Systems Co." },
    v1: { ar: "مصنع الخرسانة الجاهزة", en: "Ready-Mix Concrete Factory" },
    v2: { ar: "شركة حديد التسليح", en: "Rebar Steel Co." },
    v3: { ar: "شركة تأجير المعدات الثقيلة", en: "Heavy Equipment Rentals" },
};

/** Demo chart of accounts. Codes are examples; real companies map their own accounts. */
export const ACCOUNTS = [
    { id: "1110", type: "asset_cash", name: { ar: "البنك — الحساب الجاري", en: "Bank — Current Account" } },
    { id: "1210", type: "asset_receivable", name: { ar: "ذمم العملاء", en: "Accounts Receivable" } },
    { id: "1340", type: "asset_current", controlled: true, name: { ar: "محتجزات العملاء", en: "Customer Retentions" } },
    { id: "1350", type: "asset_current", controlled: true, name: { ar: "أصول العقود", en: "Contract Assets" } },
    { id: "1360", type: "asset_current", controlled: true, name: { ar: "دفعات مقدمة لمقاولي الباطن", en: "Subcontractor Advances" } },
    { id: "1370", type: "asset_current", controlled: true, name: { ar: "مواد بالطريق", en: "Materials in Transit" } },
    { id: "1380", type: "asset_current", controlled: true, name: { ar: "عهد الموظفين", en: "Employee Custody" } },
    { id: "1410", type: "asset_current", name: { ar: "المخزون — مواد البناء", en: "Inventory — Construction Materials" } },
    { id: "2110", type: "liability_payable", name: { ar: "ذمم الموردين", en: "Accounts Payable" } },
    { id: "2140", type: "liability_current", controlled: true, name: { ar: "بضاعة مستلمة غير مفوترة", en: "Goods Received Not Invoiced" } },
    { id: "2150", type: "liability_current", controlled: true, name: { ar: "مصاريف مستحقة", en: "Accrued Expenses" } },
    { id: "2210", type: "liability_current", name: { ar: "ضريبة القيمة المضافة المستحقة", en: "VAT Payable" } },
    { id: "2310", type: "liability_current", controlled: true, name: { ar: "دفعات العملاء المقدمة", en: "Customer Advances" } },
    { id: "2320", type: "liability_current", controlled: true, name: { ar: "التزامات العقود", en: "Contract Liabilities" } },
    { id: "2330", type: "liability_current", controlled: true, name: { ar: "محتجزات مقاولي الباطن", en: "Subcontractor Retentions" } },
    { id: "4100", type: "income", name: { ar: "إيرادات عقود المقاولات", en: "Construction Contract Revenue" } },
    { id: "5100", type: "expense_direct_cost", name: { ar: "تكلفة المواد", en: "Materials Cost" } },
    { id: "5200", type: "expense_direct_cost", name: { ar: "تكلفة العمالة", en: "Labor Cost" } },
    { id: "5300", type: "expense_direct_cost", name: { ar: "تكلفة المعدات", en: "Equipment Cost" } },
    { id: "5400", type: "expense_direct_cost", name: { ar: "تكلفة مقاولي الباطن", en: "Subcontractor Cost" } },
    { id: "5900", type: "expense_direct_cost", name: { ar: "تكاليف مشاريع أخرى", en: "Other Project Costs" } },
    { id: "7100", type: "expense", name: { ar: "فروقات العملة", en: "Exchange Differences" } },
];

export const ACCOUNT_GROUP = (a) =>
    a.type === "income" ? "revenue" : a.type.startsWith("expense") ? "cost" : a.type.startsWith("asset") ? "asset" : "liability";

export const COST_TYPES = [
    { id: "material", account: "5100", share: 0.45, name: { ar: "مواد", en: "Materials" } },
    { id: "labor", account: "5200", share: 0.2, name: { ar: "عمالة", en: "Labor" } },
    { id: "equipment", account: "5300", share: 0.1, name: { ar: "معدات", en: "Equipment" } },
    { id: "subcontract", account: "5400", share: 0.2, name: { ar: "مقاولو الباطن", en: "Subcontractors" } },
    { id: "other", account: "5900", share: 0.05, name: { ar: "أخرى", en: "Other" } },
];

export const STAGE_TEMPLATES = {
    building: {
        name: { ar: "مبنى سكني/تجاري", en: "Residential / Commercial Building" },
        stages: [
            ["mob", 5, { ar: "التجهيز", en: "Mobilization" }, "CC-01"],
            ["exc", 8, { ar: "الحفر", en: "Excavation" }, "CC-02"],
            ["fnd", 12, { ar: "الأساسات", en: "Foundations" }, "CC-03"],
            ["str", 30, { ar: "الهيكل الإنشائي", en: "Structure" }, "CC-04"],
            ["mep", 20, { ar: "الأعمال الكهروميكانيكية", en: "MEP Works" }, "CC-05"],
            ["fin", 17, { ar: "التشطيبات", en: "Finishes" }, "CC-06"],
            ["tst", 5, { ar: "الاختبارات والجودة", en: "Testing & Quality" }, "CC-07"],
            ["hnd", 3, { ar: "التسليم الابتدائي", en: "Provisional Handover" }, "CC-08"],
        ],
    },
    infrastructure: {
        name: { ar: "بنية تحتية وطرق", en: "Infrastructure & Roads" },
        stages: [
            ["mob", 5, { ar: "التجهيز", en: "Mobilization" }, "CC-01"],
            ["earth", 25, { ar: "الأعمال الترابية", en: "Earthworks" }, "CC-11"],
            ["util", 20, { ar: "شبكات المرافق", en: "Utility Networks" }, "CC-12"],
            ["base", 20, { ar: "طبقات الأساس", en: "Base Layers" }, "CC-13"],
            ["asph", 20, { ar: "الأسفلت", en: "Asphalt" }, "CC-14"],
            ["sign", 5, { ar: "اللوحات والسلامة", en: "Signage & Safety" }, "CC-15"],
            ["hnd", 5, { ar: "التسليم", en: "Handover" }, "CC-08"],
        ],
    },
};

/**
 * Project definitions. Headline figures are inputs; every other figure
 * (stages, certificates, balances, entries) is generated from them.
 */
export const PROJECT_DEFS = [
    { id: 1, code: "PRJ-2026-0001", name: { ar: "عمارة النور", en: "Al Noor Building" }, client: "c1", pm: 1, branch: 1, template: "building",
      location: { ar: "الرياض — حي النرجس", en: "Riyadh — Al Narjis" }, status: "active",
      start: "2026-04-01", end: "2027-03-31", contract: 1000000, variations: [{ amount: 100000, budget: 70000, state: "approved", date: "2026-10-12" }, { amount: 35000, budget: 26000, state: "submitted", date: "2026-12-02" }],
      budget: 800000, actual: 450000, committed: 95000, progress: 52, planned: 60, advancePct: 10, retentionPct: 5, certLag: 0.86, nCerts: 3 },
    { id: 2, code: "PRJ-2025-0018", name: { ar: "مجمع الروضة", en: "Al Rawda Complex" }, client: "c2", pm: 2, branch: 2, template: "building",
      location: { ar: "جدة — حي الروضة", en: "Jeddah — Al Rawda" }, status: "active",
      start: "2025-11-01", end: "2027-10-31", contract: 4500000, variations: [], budget: 3600000, actual: 1620000, committed: 540000,
      progress: 45, planned: 47, advancePct: 10, retentionPct: 5, certLag: 0.9, nCerts: 5 },
    { id: 3, code: "PRJ-2025-0014", name: { ar: "فلل الياسمين", en: "Jasmine Villas" }, client: "c3", pm: 3, branch: 1, template: "building",
      location: { ar: "الرياض — حي الياسمين", en: "Riyadh — Al Yasmin" }, status: "active",
      start: "2025-06-01", end: "2027-01-31", contract: 2400000, variations: [], budget: 1900000, actual: 1740000, committed: 110000, forecastToComplete: 260000,
      progress: 91, planned: 94, advancePct: 10, retentionPct: 5, certLag: 0.95, nCerts: 8 },
    { id: 4, code: "PRJ-2025-0021", name: { ar: "مستودعات الخليج", en: "Gulf Warehouses" }, client: "c4", pm: 2, branch: 3, template: "building",
      location: { ar: "الدمام — المنطقة الصناعية الثانية", en: "Dammam — 2nd Industrial City" }, status: "delayed",
      start: "2025-12-15", end: "2026-12-31", contract: 3200000, variations: [], budget: 2600000, actual: 980000, committed: 310000,
      progress: 34, planned: 58, advancePct: 15, retentionPct: 10, certLag: 0.85, nCerts: 3 },
    { id: 5, code: "PRJ-2024-0009", name: { ar: "مدرسة المستقبل", en: "Future School" }, client: "c5", pm: 3, branch: 1, template: "building",
      location: { ar: "الرياض — حي الملقا", en: "Riyadh — Al Malqa" }, status: "warranty", warrantyEnd: "2027-08-31",
      start: "2024-03-01", end: "2025-08-31", contract: 5800000, variations: [], budget: 4700000, actual: 4620000, committed: 0,
      progress: 100, planned: 100, advancePct: 10, retentionPct: 5, certLag: 1, nCerts: 12 },
    { id: 6, code: "PRJ-2025-0004", name: { ar: "برج الأعمال", en: "Business Tower" }, client: "c6", pm: 1, branch: 2, template: "building",
      location: { ar: "جدة — طريق الملك", en: "Jeddah — King Road" }, status: "on_hold",
      start: "2025-03-01", end: "2027-08-31", contract: 12000000, variations: [], budget: 9800000, actual: 3100000, committed: 900000,
      progress: 28, planned: 41, advancePct: 10, retentionPct: 5, certLag: 0.9, nCerts: 4 },
    { id: 7, code: "PRJ-2023-0012", name: { ar: "مركز الواحة الطبي", en: "Oasis Medical Center" }, client: "c7", pm: 2, branch: 3, template: "building",
      location: { ar: "الخبر — حي العقربية", en: "Khobar — Al Aqrabiyah" }, status: "closing",
      start: "2023-05-01", end: "2024-10-31", contract: 3900000, variations: [], budget: 3150000, actual: 3080000, committed: 0,
      progress: 100, planned: 100, advancePct: 10, retentionPct: 5, certLag: 1, nCerts: 10, settledAll: true },
    { id: 8, code: "PRJ-2024-0003", name: { ar: "طريق الخدمة الشمالي", en: "North Service Road" }, client: "c8", pm: 3, branch: 1, template: "infrastructure",
      location: { ar: "الرياض — الطريق الدائري الشمالي", en: "Riyadh — Northern Ring Road" }, status: "completed",
      start: "2024-01-15", end: "2025-12-31", contract: 6400000, variations: [], budget: 5300000, actual: 5360000, committed: 0,
      progress: 100, planned: 100, advancePct: 10, retentionPct: 5, certLag: 1, nCerts: 11 },
];

/** Al Noor BOQ: sell amounts sum to the original contract (1,000,000); cost = 80%. */
export const NOOR_BOQ = [
    ["mob", "1.1", { ar: "تجهيز الموقع والسور المؤقت", en: "Site setup and temporary fence" }, "LS", 1, 40000],
    ["exc", "2.1", { ar: "حفر عام", en: "General excavation" }, "m3", 2400, 25],
    ["exc", "2.2", { ar: "ردم ودمك وتسوية", en: "Backfill, compaction and leveling" }, "m3", 1000, 20],
    ["fnd", "3.1", { ar: "خرسانة نظافة", en: "Blinding concrete" }, "m3", 60, 400],
    ["fnd", "3.2", { ar: "خرسانة مسلحة للقواعد", en: "Reinforced concrete footings" }, "m3", 96, 1000],
    ["str", "4.1", { ar: "أعمدة خرسانية مسلحة", en: "Reinforced concrete columns" }, "m3", 110, 1200],
    ["str", "4.2", { ar: "بلاطات وأسقف خرسانية", en: "Concrete slabs" }, "m3", 140, 1100],
    ["str", "4.3", { ar: "مباني بلوك", en: "Block masonry" }, "m2", 1400, 10],
    ["mep", "5.1", { ar: "الأعمال الكهربائية", en: "Electrical works" }, "LS", 1, 110000],
    ["mep", "5.2", { ar: "الأعمال الصحية والتكييف", en: "Plumbing and HVAC" }, "LS", 1, 90000],
    ["fin", "6.1", { ar: "لياسة داخلية وخارجية", en: "Internal and external plaster" }, "m2", 6000, 15],
    ["fin", "6.2", { ar: "دهانات", en: "Painting" }, "m2", 6000, 10],
    ["fin", "6.3", { ar: "بلاط أرضيات", en: "Floor tiling" }, "m2", 400, 50],
    ["tst", "7.1", { ar: "الاختبارات والتشغيل", en: "Testing and commissioning" }, "LS", 1, 60000],
    ["hnd", "8.1", { ar: "التسليم والمخططات النهائية", en: "Handover and as-built drawings" }, "LS", 1, 30000],
];
