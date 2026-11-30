import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./db";
import { isStaff } from "./roles";
import { touchPresence } from "./session-log";

const VIEW_COOKIE = "fx_view";

export const getRealUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || user.banned || user.disabled) return null;
  void touchPresence(user);
  return user;
});

const viewedUser = cache(async (real: { id: string; role: string }) => {
  if (!isStaff(real.role)) return null;
  const id = (await cookies()).get(VIEW_COOKIE)?.value;
  if (!id || id === real.id) return null;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.banned) return null;
  if (target.role !== "customer" && target.role !== "helper" && target.role !== "reseller" && real.role !== "owner") return null;
  return target;
});

export async function impersonation() {
  const real = await getRealUser();
  if (!real) return null;
  const target = await viewedUser(real);
  if (!target) return null;
  return { real, target };
}

export async function getOptionalUser() {
  const real = await getRealUser();
  if (!real) return null;
  return (await viewedUser(real)) ?? real;
}

export async function requireUser() {
  const user = await getOptionalUser();
  if (!user) {
    const real = await getRealUser();
    if (!real) redirect("/sign-in");
    await auth.api.signOut({ headers: await headers() });
    redirect("/sign-in");
  }
  return user;
}

export async function requireStaff() {
  const real = await getRealUser();
  if (!real) redirect("/sign-in");
  if (!isStaff(real.role) || (await viewedUser(real))) redirect("/dashboard");
  if (!real.twoFactorEnabled) redirect("/account#security");
  return real;
}

export async function requireOwner() {
  const real = await requireStaff();
  if (real.role !== "owner") redirect("/admin");
  return real;
}
