import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // No hardcoded user-facing text: every string comes from messages/<locale>.json via next-intl.
    files: ["src/components/**/*.tsx", "src/app/**/*.tsx"],
    // /dev/ui is a developer-only review page, hidden in production.
    ignores: ["src/app/**/dev/**"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: false,
          ignoreProps: true,
          // Brand name and symbols only.
          allowedStrings: ["Khairiyat", "khairiyat", "·", "—", "–", "/", "+", "-", ":", "|"],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    ".lighthouseci/**",
  ]),
]);

export default eslintConfig;
