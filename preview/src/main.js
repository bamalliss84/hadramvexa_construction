// Standalone preview entry. Same OWL app as Odoo, backed by the mock adapter.
import { mount } from "@odoo/owl";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "@fontsource/ibm-plex-sans-arabic/latin-400.css";
import "@fontsource/ibm-plex-sans-arabic/latin-600.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@hv/scss/main.scss";
import { ConstructionApp } from "@hv/app";
import { createPrefs } from "@hv/core/prefs";
import { MockApiAdapter } from "./mock/adapter.js";

const prefs = createPrefs();
const api = new MockApiAdapter();
mount(ConstructionApp, document.getElementById("app"), {
    props: { api, prefs, demo: true, routerMode: "hash" },
    dev: import.meta.env.DEV,
});
