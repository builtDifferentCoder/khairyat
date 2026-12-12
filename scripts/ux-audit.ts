import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const routes = process.argv.slice(2).filter((arg) => arg !== "--");
if (routes.some((route) => !route.startsWith("/") || route.startsWith("//"))) {
  throw new Error("UX audit routes must start with a single slash.");
}
const result = spawnSync(process.execPath, [require.resolve("@playwright/test/cli"), "test", "ux-audit.spec.ts", "--project=ux"], {
  stdio: "inherit",
  env: { ...process.env, UX_AUDIT: "1", UX_ROUTES: routes.length ? routes.join(",") : process.env.UX_ROUTES },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
