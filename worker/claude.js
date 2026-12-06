// Claude API, paid for by the monthly API credits that come with the Claude plan.
//
// Settings (Cloudflare > Workers > uhirable > Settings > Variables and Secrets):
//   ANTHROPIC_API_KEY   (secret)   the key from platform.claude.com. Without it, nothing here runs and the site works as before.
//   CLAUDE_DAILY_CALLS  (optional) the most calls a day, all uses together. Default 300.
//
// To stay free: keep the Console organization with no card and no auto-reload. When the monthly credits run out,
// the API refuses the call, askClaude returns null, and every caller falls back to what it did before.
//
// Every call is counted per day and per use in the claude_usage table (counts and token totals only, never the text).

export const CLAUDE_MODEL = "claude-haiku-5-5";
const API = "https://api.anthropic.com/v1/messages";
const USAGE = `CREATE TABLE IF NOT EXISTS claude_usage (day TEXT NOT NULL, use TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0,
  fails INTEGER NOT NULL DEFAULT 0, in_tok INTEGER NOT NULL DEFAULT 0, out_tok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, use))`;
const cairoDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export const hasClaude = (env) => !!(env && env.ANTHROPIC_API_KEY);

async function underCap(env) {
  if (!env.DB) return true;
  try {
    await env.DB.prepare(USAGE).run();
    const r = await env.DB.prepare("SELECT COALESCE(SUM(calls), 0) AS n FROM claude_usage WHERE day = ?").bind(cairoDay()).first();
    return !r || r.n < Number(env.CLAUDE_DAILY_CALLS || 300);
  } catch (e) { return true; }
}

async function count(env, use, ok, usage) {
  if (!env.DB) return;
  try {
    await env.DB.prepare(USAGE).run();
    await env.DB.prepare(`INSERT INTO claude_usage (day, use, calls, fails, in_tok, out_tok) VALUES (?, ?, 1, ?, ?, ?)
      ON CONFLICT (day, use) DO UPDATE SET calls = calls + 1, fails = fails + excluded.fails, in_tok = in_tok + excluded.in_tok, out_tok = out_tok + excluded.out_tok`)
      .bind(cairoDay(), use, ok ? 0 : 1, (usage && usage.input_tokens) || 0, (usage && usage.output_tokens) || 0).run();
  } catch (e) {}
}

// Returns Claude's text answer, or null (no key, daily cap reached, credits used up, timeout or any error).
export async function askClaude(env, { system = "", messages, maxTokens = 400, use = "misc", timeoutMs = 8000 }) {
  if (!hasClaude(env) || !Array.isArray(messages) || !messages.length) return null;
  if (!(await underCap(env))) return null;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(API, {
      method: "POST", signal: ctl.signal,
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: maxTokens, system: system || undefined, messages }), // this model takes no temperature setting
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      await count(env, use, false, null);
      // The API's own error message (never the prompt), so a wrong key or model name can be seen in the claude_errors table.
      if (env.DB) { try {
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS claude_errors (at TEXT, use TEXT, status INTEGER, msg TEXT)").run();
        await env.DB.prepare("INSERT INTO claude_errors (at, use, status, msg) VALUES (?, ?, ?, ?)").bind(new Date().toISOString(), use, r.status, String((d.error && (d.error.type + ": " + d.error.message)) || "").slice(0, 300)).run();
      } catch (e) {} }
      return null;
    }
    const text = (d.content || []).filter((c) => c && c.type === "text").map((c) => c.text).join("").trim();
    await count(env, use, !!text, d.usage);
    return text || null;
  } catch (e) {
    await count(env, use, false, null);
    return null;
  } finally { clearTimeout(timer); }
}

// Asks for a JSON answer and reads the first {...} in it. Returns the object, or null.
export async function askClaudeJson(env, opts) {
  const text = await askClaude(env, opts);
  if (!text) return null;
  const m = text.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch (e) { return null; }
}

// For the stats: this month's calls and tokens per use.
export async function claudeUsage(env) {
  if (!env.DB) return [];
  try {
    await env.DB.prepare(USAGE).run();
    const month = cairoDay().slice(0, 7);
    const { results } = await env.DB.prepare("SELECT use, SUM(calls) AS calls, SUM(fails) AS fails, SUM(in_tok) AS in_tok, SUM(out_tok) AS out_tok FROM claude_usage WHERE day LIKE ? GROUP BY use").bind(month + "%").all();
    return results;
  } catch (e) { return []; }
}
