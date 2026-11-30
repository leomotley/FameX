export function isStaff(role: string) {
  return role === "owner" || role === "admin";
}

export function isAssignableRole(role: string) {
  return role === "customer" || role === "helper" || role === "reseller" || role === "admin";
}

export function roleLabel(role: string) {
  if (role === "owner") return "Owner";
  if (role === "admin") return "Admin";
  if (role === "helper") return "Helper";
  if (role === "reseller") return "Reseller";
  return "Customer";
}
