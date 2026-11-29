const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

(async () => {
  const [users, services, orders, owner] = await Promise.all([
    prisma.user.count(),
    prisma.service.count(),
    prisma.order.count(),
    prisma.user.findUnique({
      where: { email: "theadmin@famex.media" },
      select: { role: true, balancePence: true, referralCode: true },
    }),
  ]);

  console.log(
    JSON.stringify(
      {
        ok: users === 5 && services === 531 && orders === 7 && owner?.role === "owner",
        users,
        services,
        orders,
        owner,
      },
      null,
      2,
    ),
  );

  if (users !== 5 || services !== 531 || orders !== 7 || owner?.role !== "owner") {
    process.exit(1);
  }
})()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
