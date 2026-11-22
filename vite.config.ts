import { defineConfig } from "vite-plus";

// Generated contract code, the Python apps (ruff owns them), static data, the legacy prototype and research
// stay out of fmt, lint and hooks.
const ignore = [
  "packages/api-client/src/gen/**",
  "packages/api-client/openapi.json",
  "apps/sim/**",
  "apps/api/**",
  "apps/web/public/data/**",
  "closure-simulator/**",
  "route-optimizer*/**",
  "idea-research/**",
  "modernization-research/**",
  "mvp-research/**",
  "design-assets/**",
  "design.pen",
  "/*.md",
  // agent-owned specs and contracts (SPEC.md, CONTRACT.md, …) are prose; don't reformat other agents' docs
  "apps/**/*.md",
  "packages/**/*.md",
  "*.txt",
];

export default defineConfig({
  staged: {
    "{apps,packages,scripts}/**/*.{ts,tsx,js,json,css,md}": "vp check --fix",
    "apps/api/**/*.py": [
      "uv run --project apps/api ruff check --fix",
      "uv run --project apps/api ruff format",
    ],
  },
  fmt: { ignorePatterns: ignore },
  lint: {
    ignorePatterns: ignore,
    plugins: ["eslint", "typescript", "unicorn", "oxc", "react", "jsx-a11y"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "react/rules-of-hooks": "error",
      "react/only-export-components": ["warn", { allowConstantExport: true }],
    },
    options: { typeAware: true, typeCheck: true },
  },
});
