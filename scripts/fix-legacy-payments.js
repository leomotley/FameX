const { PrismaClient } = require("@prisma/client");
const panel = require(process.env.TEMP + "/famex-old-panel/panel.json");
const p = new PrismaClient();

// Perfect Panel: 1 waiting, 2 paid, 3 expired, 4 cancelled/error
function mapStatus(code) {
  switch (Number(code)) {
    case 2:
      return "approved";
    case 1:
      return "pending";
    default:
      return "rejected";
  }
}

(async () => {
  let updated = 0;
  for (const pay of panel.payments) {
    const id = `legacy_t_${pay.id}`;
    const status = mapStatus(pay.status);
    const result = await p.topUp.updateMany({ where: { id }, data: { status } });
    updated += result.count;
  }
  // Any leftover legacy rows still marked completed
  const leftover = await p.topUp.updateMany({
    where: { id: { startsWith: "legacy_t_" }, status: "completed" },
    data: { status: "approved" },
  });
  const groups = await p.topUp.groupBy({
    by: ["status"],
    where: { id: { startsWith: "legacy_t_" } },
    _count: true,
  });
  console.log({ updated, leftoverCompleted: leftover.count, groups });
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
  process.exit(1);
});
