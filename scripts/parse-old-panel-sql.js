const fs = require("node:fs");

const sqlPath = process.argv[2];
if (!sqlPath) {
  console.error("Usage: node parse-old-panel-sql.js <dump.sql>");
  process.exit(1);
}

const sql = fs.readFileSync(sqlPath, "utf8");

function extractInserts(table) {
  const needleA = `INSERT  IGNORE INTO \`${table}\``;
  const needleB = `INSERT IGNORE INTO \`${table}\``;
  const tuples = [];
  let idx = 0;
  while (true) {
    const a = sql.indexOf(needleA, idx);
    const b = sql.indexOf(needleB, idx);
    let s = -1;
    if (a >= 0 && (b < 0 || a < b)) s = a;
    else if (b >= 0) s = b;
    if (s < 0) break;

    const valuesAt = sql.indexOf("VALUES", s);
    let i = valuesAt + 6;
    while (i < sql.length && /\s/.test(sql[i])) i++;

    let depth = 0;
    let inStr = false;
    let esc = false;
    let quote = "";
    let buf = "";

    for (; i < sql.length; i++) {
      const c = sql[i];
      if (inStr) {
        buf += c;
        if (esc) {
          esc = false;
          continue;
        }
        if (c === "\\") {
          esc = true;
          continue;
        }
        if (c === quote) inStr = false;
        continue;
      }
      if (c === "'" || c === '"') {
        inStr = true;
        quote = c;
        buf += c;
        continue;
      }
      if (c === "(") {
        if (depth === 0) buf = "";
        depth++;
        if (depth === 1) continue;
      }
      if (c === ")") {
        depth--;
        if (depth === 0) {
          tuples.push(buf);
          buf = "";
          continue;
        }
      }
      if (depth === 0 && c === ";") {
        idx = i + 1;
        break;
      }
      if (depth > 0) buf += c;
    }
  }
  return tuples;
}

function parseTuple(tuple) {
  const vals = [];
  let cur = "";
  let inStr = false;
  let esc = false;
  let quote = "";
  for (let i = 0; i < tuple.length; i++) {
    const c = tuple[i];
    if (inStr) {
      if (esc) {
        if (c === "n") cur += "\n";
        else if (c === "r") cur += "\r";
        else if (c === "t") cur += "\t";
        else if (c === "0") cur += "\0";
        else cur += c;
        esc = false;
        continue;
      }
      if (c === "\\") {
        esc = true;
        continue;
      }
      if (c === quote) {
        inStr = false;
        continue;
      }
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') {
      inStr = true;
      quote = c;
      continue;
    }
    if (c === ",") {
      vals.push(cur === "NULL" ? null : cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  vals.push(cur.trim() === "NULL" ? null : cur.trim());
  return vals.map((v) => {
    if (v === null) return null;
    if (typeof v === "string" && v !== "" && /^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  });
}

const schemas = {
  users: [
    "id",
    "username",
    "email",
    "referrer_id",
    "password",
    "hash_method",
    "password_salt",
    "balance",
    "spent",
    "created",
    "last_auth",
    "lastip",
    "status",
    "timezone",
    "lang",
  ],
  user_details: ["id", "user_id", "field", "data", "created", "updated"],
  orders: [
    "id",
    "user_id",
    "link",
    "charge",
    "cost",
    "charge_currency",
    "cost_currency",
    "start_count",
    "quantity",
    "service",
    "remains",
    "status",
    "created",
    "date_update",
    "external_id",
    "api",
    "mode",
    "balance",
    "rate",
  ],
  payments: ["id", "method_id", "user_id", "balance", "amount", "comment", "created", "updated", "completed", "status", "ip"],
  services: ["id", "mode", "price", "act", "min", "max", "position", "category_id"],
  ticket: ["id", "user_id", "subject", "created", "status", "view_at", "last_update"],
  ticket_message: ["id", "ticket_id", "admin_id", "updated_at", "deleted", "text", "date", "user"],
  translations: ["id", "language_code", "item_id", "item", "content", "is_deleted", "updated_at", "ts_updated_at"],
  category: ["id", "position", "act"],
};

const out = {};
for (const [table, cols] of Object.entries(schemas)) {
  const tuples = extractInserts(table);
  out[table] = tuples.map((t) => {
    const vals = parseTuple(t);
    const row = {};
    cols.forEach((c, i) => {
      row[c] = vals[i] ?? null;
    });
    return row;
  });
  console.log(`${table}: ${out[table].length}`);
}

const outPath = process.argv[3] || sqlPath.replace(/\.sql$/i, ".json");
fs.writeFileSync(outPath, JSON.stringify(out));
console.log("wrote", outPath, fs.statSync(outPath).size);
