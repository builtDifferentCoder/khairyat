import { FEATURES, type PlanId } from "@/lib/pricing";

type Limits = { parents: number; contacts: number };

function featureCount(key: "parents" | "contacts", plan: PlanId): number {
  const value = FEATURES.find((f) => f.key === key)?.values[plan];
  if (typeof value !== "number") throw new Error(`No ${key} limit for ${plan}`);
  return value;
}

/** Basic: 1 parent, 2 contacts per parent. Family: 2 parents, 5 contacts per parent (from lib/pricing). */
export function planLimits(plan: PlanId | null): Limits {
  const p = plan ?? "basic";
  return { parents: featureCount("parents", p), contacts: featureCount("contacts", p) };
}

export function canAddParent(plan: PlanId | null, currentParents: number): boolean {
  return currentParents < planLimits(plan).parents;
}

export function canAddContact(plan: PlanId | null, currentContacts: number): boolean {
  return currentContacts < planLimits(plan).contacts;
}
