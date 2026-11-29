import { prisma } from "./db";

export async function audit(actorId: string | null, action: string, target: string, detail = "") {
  await prisma.auditLog.create({
    data: { actorId, action, target, detail: detail.slice(0, 500) },
  });
}
