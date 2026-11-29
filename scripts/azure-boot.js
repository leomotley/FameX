const { createHash, randomUUID } = require("node:crypto");
const { mkdirSync, readdirSync, readFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");

mkdirSync("/home/data", { recursive: true });
if (!process.env.DATABASE_URL) process.env.DATABASE_URL = "file:/home/data/prod.db";
if (!process.env.PORT) process.env.PORT = "8080";
if (!process.env.HOSTNAME) process.env.HOSTNAME = "0.0.0.0";

function splitSql(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((part) =>
      part
        .split(/\r?\n/)
        .filter((line) => !/^\s*--/.test(line))
        .join("\n")
        .trim(),
    )
    .filter(Boolean);
}

async function migrateDeploy() {
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();
  const migrationsDir = join(__dirname, "prisma", "migrations");

  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "checksum" TEXT NOT NULL,
        "finished_at" DATETIME,
        "migration_name" TEXT NOT NULL,
        "logs" TEXT,
        "rolled_back_at" DATETIME,
        "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )
    `);

    const appliedRows = await prisma.$queryRawUnsafe(
      `SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL`,
    );
    const applied = new Set(appliedRows.map((row) => row.migration_name));

    const dirs = existsSync(migrationsDir)
      ? readdirSync(migrationsDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
          .sort()
      : [];

    for (const name of dirs) {
      if (applied.has(name)) continue;

      const sqlPath = join(migrationsDir, name, "migration.sql");
      const sql = readFileSync(sqlPath, "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const statements = splitSql(sql);
      const id = randomUUID();
      const startedAt = new Date().toISOString();

      for (const statement of statements) {
        await prisma.$executeRawUnsafe(statement);
      }

      await prisma.$executeRawUnsafe(
        `INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count") VALUES ('${id}', '${checksum}', '${new Date().toISOString()}', '${name}', NULL, NULL, '${startedAt}', ${statements.length})`,
      );
      console.log(`Applied migration ${name}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

migrateDeploy()
  .then(() => {
    require("./server.js");
  })
  .catch((error) => {
    console.error("Database migrate failed:", error);
    process.exit(1);
  });
