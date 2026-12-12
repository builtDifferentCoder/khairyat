import { redirect } from "next/navigation";
import { getAppContext } from "./store";

export async function requireApp() {
  const app = await getAppContext();
  if (!app) redirect("/login");
  return app;
}

export async function requireProfile() {
  const app = await requireApp();
  const profile = await app.store.profile();
  if (!profile) redirect("/setup/time");
  return { ...app, profile };
}
