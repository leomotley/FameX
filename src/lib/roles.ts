export function isStaff(role: string) {
  return role === "owner" || role === "admin";
}

export function roleLabel(role: string) {
  if (role === "owner") return "Owner";
  if (role === "admin") return "Admin";
  return "Customer";
}
