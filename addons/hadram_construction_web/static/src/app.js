/** @odoo-module */
// Construction OS root component. Host-agnostic: the preview mounts it with the
// MockApiAdapter, Odoo mounts it from a client action with the OdooApiAdapter.
import { Component, xml, useState, useSubEnv, onWillStart, onMounted, onWillUnmount } from "@odoo/owl";
import { Sidebar, Topbar, BottomNav, ToastHost, ConfirmHost, Modal, Icon, SkeletonLoader, createUI } from "./components/index";
import { t, setLang } from "./core/i18n";
import { createRouter } from "./core/router";
import { PortfolioPage, ProjectsPage } from "./pages/portfolio";
import { ProjectPage } from "./pages/project";
import { StagePage, OperationsPage } from "./pages/stage";
import { FinancePage, ProjectFinancePage, AccountAnalysisPage, BalanceItemPage, AlertsPage } from "./pages/finance";
import { ClosingPage, ClosingListPage } from "./pages/closing";
import { AccountingConfigPage, LifecyclePage, PermissionsPage, SettingsPage } from "./pages/config";
import { ModulePage, ReportsPage, NotFoundPage } from "./pages/misc";

export const PAGES = {
    portfolio: PortfolioPage, projects: ProjectsPage, project: ProjectPage, stage: StagePage, operations: OperationsPage,
    finance: FinancePage, projectFinance: ProjectFinancePage, accountAnalysis: AccountAnalysisPage, balanceItem: BalanceItemPage,
    alerts: AlertsPage, closing: ClosingPage, closingList: ClosingListPage, accountingConfig: AccountingConfigPage, lifecycle: LifecyclePage,
    permissions: PermissionsPage, settings: SettingsPage, reports: ReportsPage, module: ModulePage, notFound: NotFoundPage,
};

const QUICK = [
    { id: "material_request", icon: "package" }, { id: "progress_entry", icon: "trend" }, { id: "daily_report", icon: "file" },
    { id: "purchase_order", icon: "truck" }, { id: "subcontract_cert", icon: "handshake" },
];

export class ConstructionApp extends Component {
    static template = xml`<div t-att-class="'hv-root hv-app' + (state.mobileNav ? ' is-nav-open' : '') + (isTablet and state.tabletExpanded ? ' is-tablet-open' : '') + (collapsed ? ' is-collapsed' : '')"
            t-att-lang="prefs.lang" t-att-dir="prefs.lang === 'ar' ? 'rtl' : 'ltr'" t-att-data-hv-theme="prefs.theme">
        <a class="hv-skip" href="#hv-main" t-esc="t('nav.skip')"/>
        <div t-if="props.demo" class="hv-demo-banner" role="note"><Icon name="'info'" size="14"/><span t-esc="t('demo.banner')"/></div>
        <t t-if="state.session">
            <Sidebar collapsed="collapsed" lang="prefs.lang" path="route.path" permissions="state.session.permissions"
                alertCount="state.notifications.length" onNavigate.bind="closeNav"/>
            <div class="hv-scrim" t-if="state.mobileNav or (isTablet and state.tabletExpanded)" t-on-click="closeNav"/>
            <div class="hv-main">
                <Topbar onMenu.bind="toggleMenu" onLang.bind="toggleLang" onTheme.bind="toggleTheme" onQuick="() => this.state.quick = true"
                    notifications="state.notifications" user="state.session.user" lang="prefs.lang" isMobile="isMobile" menuOpen="state.mobileNav"/>
                <main id="hv-main" class="hv-content" tabindex="-1">
                    <t t-component="page" t-key="pageKey" route="route" t-props="pageProps"/>
                </main>
            </div>
            <BottomNav t-if="isMobile" lang="prefs.lang" path="route.path" onMenu.bind="toggleMenu"/>
            <Modal t-if="state.quick" title="t('quick.title')" onClose="() => this.state.quick = false">
                <p class="hv-muted" t-esc="t('quick.hint')"/>
                <div class="hv-picker">
                    <button t-foreach="quick" t-as="q" t-key="q.id" type="button" class="hv-picker__item" t-on-click="() => this.quickGo(q.id)">
                        <Icon name="q.icon" size="20"/><span><b t-esc="t('op.' + q.id)"/><small t-esc="t('op.' + q.id + '_desc')"/></span>
                    </button>
                </div>
            </Modal>
        </t>
        <div t-else="" class="hv-boot"><SkeletonLoader variant="'page'"/></div>
        <ToastHost/>
        <ConfirmHost/>
    </div>`;
    static components = { Sidebar, Topbar, BottomNav, ToastHost, ConfirmHost, Modal, Icon, SkeletonLoader };
    static props = { api: Object, prefs: Object, routerMode: { type: String, optional: true }, demo: { type: Boolean, optional: true } };

    setup() {
        this.t = t;
        this.quick = QUICK;
        this.prefs = useState(this.props.prefs);
        setLang(this.prefs.lang);
        const router = createRouter({ mode: this.props.routerMode || "hash" });
        const session = { asOf: null, roles: [], role: null };
        useSubEnv({ api: this.props.api, prefs: this.props.prefs, router, ui: createUI(), session });
        this.routerState = useState(router.state);
        this.state = useState({ session: null, notifications: [], mobileNav: false, tabletExpanded: false, quick: false, width: window.innerWidth, langKey: 0 });
        const onResize = () => { this.state.width = window.innerWidth; if (!this.isMobile) this.state.mobileNav = false; };
        onWillStart(async () => { await this.loadSession(); });
        onMounted(() => { window.addEventListener("resize", onResize); this.applyRoot(); });
        onWillUnmount(() => window.removeEventListener("resize", onResize));
    }
    async loadSession() {
        const s = await this.env.api.session();
        Object.assign(this.env.session, s);
        this.state.session = s;
        this.refreshNotifications();
    }
    async refreshNotifications() { this.state.notifications = await this.env.api.notifications(); }
    get isMobile() { return this.state.width < 768; }
    get isTablet() { return this.state.width >= 768 && this.state.width < 1024; }
    get collapsed() { return this.isMobile ? false : this.isTablet ? !this.state.tabletExpanded : this.prefs.sidebarCollapsed; }
    get route() { return this.routerState; }
    get page() { return PAGES[this.route.name] || NotFoundPage; }
    get pageKey() {
        const p = this.route.params;
        return `${this.state.langKey}:${this.state.session?.role}:${this.route.name}:${p.id || p.module || ""}:${p.type || ""}:${p.account || ""}`;
    }
    get pageProps() {
        return this.route.name === "settings" ? { onLang: (l) => this.setLang(l), onRole: (r) => this.setRole(r) } : {};
    }
    applyRoot() {
        document.documentElement.lang = this.prefs.lang;
        document.documentElement.dir = this.prefs.lang === "ar" ? "rtl" : "ltr";
        document.documentElement.dataset.hvTheme = this.prefs.theme;
        document.title = `${t("app.title")} — HadramVexa`;
    }
    toggleMenu() {
        if (this.isMobile) this.state.mobileNav = !this.state.mobileNav;
        else if (this.isTablet) this.state.tabletExpanded = !this.state.tabletExpanded;
        else this.prefs.sidebarCollapsed = !this.prefs.sidebarCollapsed;
    }
    closeNav() { this.state.mobileNav = false; this.state.tabletExpanded = false; }
    setLang(l) {
        this.prefs.lang = l;
        setLang(l);
        this.state.langKey++;
        this.applyRoot();
    }
    toggleLang() { this.setLang(this.prefs.lang === "ar" ? "en" : "ar"); }
    toggleTheme() { this.prefs.theme = this.prefs.theme === "dark" ? "light" : "dark"; this.applyRoot(); }
    async setRole(r) {
        const s = await this.env.api.setRole(r);
        Object.assign(this.env.session, s);
        this.state.session = s;
        this.env.ui.toast(t("prefs.role_switched", { role: t(`role.${r}`) }), "info");
        this.refreshNotifications();
    }
    quickGo(type) {
        this.state.quick = false;
        this.env.ui.toast(t("quick.pick_stage"), "info");
        this.env.router.navigate("/projects");
    }
}
