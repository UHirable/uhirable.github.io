// U Hirable: a full copy of the database (Cloudflare D1) for the owner's backup page (/backup).
//
//   POST /api/backup {password}                         -> every table: its CREATE statement and how many rows it has
//   POST /api/backup {password, table, offset, limit}   -> up to `limit` rows of one table, starting at `offset`
//
// The page asks for one table at a time in small pieces, so each request stays small, and builds the .sql file
// in the browser. Nothing is stored or sent anywhere else. Needs the review password (the same as the stats pages).

import { passwordOk } from "./statskey.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function backupApi(request, env) {
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  if (!env.DB) return json({ error: "No database." }, 503);
  if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
  const b = await request.json().catch(() => ({}));
  if (!(await passwordOk(env, b))) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "Wrong password." }, 401);
  }

  const { results: tables } = await env.DB.prepare(
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"
  ).all();

  if (!b.table) {
    const out = [];
    for (const t of tables) {
      const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM "${t.name}"`).first();
      out.push({ name: t.name, sql: t.sql, rows: (n && n.n) || 0 });
    }
    const { results: indexes } = await env.DB.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'"
    ).all();
    return json({ tables: out, indexes: indexes.map((i) => i.sql), at: new Date().toISOString() });
  }

  // Only a table that really exists, so the name can go into the query safely.
  const t = tables.find((x) => x.name === b.table);
  if (!t) return json({ error: "No such table." }, 400);
  const limit = Math.min(Math.max(parseInt(b.limit, 10) || 200, 1), 500);
  const offset = Math.max(parseInt(b.offset, 10) || 0, 0);
  const { results } = await env.DB.prepare(`SELECT * FROM "${t.name}" LIMIT ? OFFSET ?`).bind(limit, offset).all();
  return json({ table: t.name, offset, rows: results });
}
