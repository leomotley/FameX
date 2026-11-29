import { prisma } from "./db";

export const AVATARS = [
  "/avatars/svg/famex-avatar-01-steps.svg",
  "/avatars/svg/famex-avatar-02-blade.svg",
  "/avatars/svg/famex-avatar-03-grid.svg",
  "/avatars/svg/famex-avatar-04-rings.svg",
  "/avatars/svg/famex-avatar-05-split.svg",
  "/avatars/svg/famex-avatar-06-pinwheel.svg",
  "/avatars/svg/famex-avatar-07-stripes.svg",
  "/avatars/svg/famex-avatar-08-pills.svg",
  "/avatars/svg/famex-avatar-09-climb.svg",
  "/avatars/svg/famex-avatar-10-orbit.svg",
  "/avatars/svg/famex-avatar-11-plus.svg",
  "/avatars/svg/famex-avatar-12-rise.svg",
];

export function randomAvatar() {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)] ?? AVATARS[0];
}

export function avatarFor(userId: string) {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATARS[hash % AVATARS.length] ?? AVATARS[0];
}

export function isAvatar(value: string) {
  return AVATARS.includes(value);
}

export async function ensureAvatar(userId: string, image: string | null) {
  if (image) return image;
  const next = avatarFor(userId);
  await prisma.user.update({ where: { id: userId }, data: { image: next } });
  return next;
}
