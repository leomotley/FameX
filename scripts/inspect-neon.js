const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
(async () => {
  console.log({
    users: await p.user.count(),
    orders: await p.order.count(),
    services: await p.service.count(),
    topups: await p.topUp.count(),
    methods: await p.paymentMethod.count(),
    maxOrder: await p.order.aggregate({ _max: { number: true } }),
  });
  console.log(
    "users",
    await p.user.findMany({ select: { email: true, role: true, balancePence: true } }),
  );
  console.log("methods", await p.paymentMethod.findMany({ select: { id: true, name: true } }));
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
  process.exit(1);
});
