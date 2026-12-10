import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// Shared OWL library lives inside the Odoo web module so the preview and the
// Odoo client action render exactly the same components.
const shared = fileURLToPath(new URL("../addons/hadram_construction_web/static/src", import.meta.url));

const owl = fileURLToPath(new URL("./node_modules/@odoo/owl/dist/owl.es.js", import.meta.url));

export default defineConfig({
    resolve: { alias: { "@hv": shared, "@odoo/owl": owl }, dedupe: ["@odoo/owl"] },
    server: { fs: { allow: [".."] } },
    css: { preprocessorOptions: { scss: { api: "modern-compiler", silenceDeprecations: ["import"] } } },
    build: { target: "es2020", sourcemap: false, chunkSizeWarningLimit: 900 },
    test: { environment: "happy-dom", include: ["tests/**/*.test.js"], setupFiles: ["tests/setup.js"] },
});
