export const ASSIGNABLE_ROLES = ["helper", "reseller", "admin"] as const;

export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

const ORDER = ["admin", "helper", "reseller"] as const;

export function parseRoles(role: string): string[] {
  const raw = String(role ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (raw.includes("owner")) return ["owner"];
  const specials = ORDER.filter((item) => raw.includes(item));
  return specials.length > 0 ? [...specials] : ["customer"];
}

export function encodeRoles(roles: Iterable<string>) {
  const set = new Set([...roles].map((item) => item.trim().toLowerCase()).filter(Boolean));
  if (set.has("owner")) return "owner";
  const specials = ORDER.filter((item) => set.has(item));
  return specials.length > 0 ? specials.join(",") : "customer";
}

export function hasRole(role: string, needle: string) {
  return parseRoles(role).includes(needle);
}

export function isStaff(role: string) {
  return hasRole(role, "owner") || hasRole(role, "admin");
}

export function isAssignableRole(role: string) {
  return role === "customer" || ASSIGNABLE_ROLES.includes(role as AssignableRole);
}

export function roleLabel(role: string) {
  const roles = parseRoles(role);
  if (roles.includes("owner")) return "Owner";
  if (roles.length === 1 && roles[0] === "customer") return "Customer";
  return roles
    .map((item) => {
      if (item === "admin") return "Admin";
      if (item === "helper") return "Helper";
      if (item === "reseller") return "Reseller";
      return "Customer";
    })
    .join(" · ");
}

export function canImpersonateRole(role: string) {
  return !isStaff(role) && !hasRole(role, "owner");
}

export function canStaffManageTarget(staffRole: string, targetRole: string) {
  if (hasRole(targetRole, "owner")) return false;
  if (hasRole(targetRole, "admin")) return hasRole(staffRole, "owner");
  return true;
}
