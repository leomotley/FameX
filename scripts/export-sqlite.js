const Database = require("better-sqlite3");
const { writeFileSync, statSync } = require("node:fs");

const db = new Database("prisma/dev.db", { readonly: true });
const tables = db
  .prepare(
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
  )
  .all();

const out = {};
for (const t of tables) {
  out[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all();
  console.log(t.name, out[t.name].length);
}

writeFileSync("prisma/sqlite-export.json", JSON.stringify(out));
console.log("wrote", statSync("prisma/sqlite-export.json").size);
db.close();
