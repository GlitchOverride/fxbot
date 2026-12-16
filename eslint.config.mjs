import js from "@eslint/js";
import tseslint from "typescript-eslint";

// TS7 supplies the `tsc` executable; TypeScript 6's compatibility API is the `typescript` package the parser imports.
// Mixed server and browser JavaScript share this config, so no-undef is left to TypeScript and build checks.
const roots = ["packages", "deploy/app", "scripts", "plugins"];
const javascriptFiles = roots.map((root) => `${root}/**/*.{js,mjs,cjs,jsx}`);
const typescriptFiles = roots.map((root) => `${root}/**/*.{ts,tsx,mts,cts}`);

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/out/**",
      "**/coverage/**",
      "plugins/**/fxbot/page.js",
      "plugins/**/fxbot/server.js",
      "plugins/computer/fxbot/novnc.js",
      "plugins/computer/fxbot/xterm.js",
      "plugins/herdr/fxbot/xterm.js",
      "packages/ui/src/blob-data.ts",
      "packages/ui/src/provider-logos.ts",
      "packages/website/src/blob-data.ts",
      "packages/website/src/blob-draw.ts",
    ],
  },
  {
    ...js.configs.recommended,
    files: [...javascriptFiles, "*.config.{js,mjs,cjs}"],
    languageOptions: {
      ...js.configs.recommended.languageOptions,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: { ...js.configs.recommended.rules, "no-undef": "off" },
  },
  {
    files: typescriptFiles,
    extends: [tseslint.configs.recommended],
  },
);
