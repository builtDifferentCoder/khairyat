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
  if (!profile && app.session.user.google) redirect("/setup/account");
  if (!profile || profile.setup_pending) redirect("/setup/time");
  return { ...app, profile };
}
