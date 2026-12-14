import { defineConfig } from "oxlint";

export default defineConfig({
  ignorePatterns: ["**/routeTree.gen.ts", "dist", ".tanstack", "node_modules", "pnpm-lock.yaml"],
  env: {
    browser: true,
    node: true,
    builtin: true,
  },
  options: {
    reportUnusedDisableDirectives: "warn",
    typeAware: true,
    typeCheck: true,
  },
  plugins: [
    "eslint",
    "import",
    "jsdoc",
    "jsx-a11y",
    "node",
    "oxc",
    "promise",
    "react",
    "react-perf",
    "typescript",
    "unicorn",
    "vitest",
  ],
  jsPlugins: ["@tanstack/eslint-plugin-router"],
  rules: {
    "@tanstack/router/create-route-property-order": "error",
    "import/no-duplicates": "warn",
    "typescript/array-type": ["warn", { default: "generic" }],
  },
});
