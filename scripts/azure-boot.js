const { spawnSync } = require("node:child_process");
const { mkdirSync } = require("node:fs");

mkdirSync("/home/data", { recursive: true });
if (!process.env.DATABASE_URL) process.env.DATABASE_URL = "file:/home/data/prod.db";
if (!process.env.PORT) process.env.PORT = "8080";
if (!process.env.HOSTNAME) process.env.HOSTNAME = "0.0.0.0";

const migrate = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
  stdio: "inherit",
  env: process.env,
});
if (migrate.status) process.exit(migrate.status || 1);

require("./server.js");
