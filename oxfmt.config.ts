import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: [
    ".agents",
    "skills-lock.json",
    "src/datasets/*.json",
    "**/routeTree.gen.ts",
    "dist",
    ".tanstack",
    "node_modules",
    "pnpm-lock.yaml",
  ],
  semi: true,
  tabWidth: 2,
  printWidth: 120,
  singleQuote: false,
  trailingComma: "es5",
  bracketSameLine: true,
});
