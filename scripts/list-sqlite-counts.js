const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

(async () => {
  const tables = await prisma.$queryRawUnsafe(
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%' ORDER BY name`,
  );
  for (const t of tables) {
    const c = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as c FROM "${t.name}"`);
    console.log(`${t.name}: ${c[0].c}`);
  }
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
