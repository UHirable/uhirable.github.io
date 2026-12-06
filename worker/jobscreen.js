// Checks a job post sent through Post a Job before the owner reviews it, and marks it ok / check / risky with short reasons.
// Two layers: fixed rules (always run, free), then Claude (only when ANTHROPIC_API_KEY is set; see worker/claude.js).
// The owner still decides: this only adds a label and reasons on the review page and in the new-post email.
import { askClaudeJson } from "./claude.js";

// Where companies normally take applications. An apply link here is fine even when it is not on the company's own domain.
const ATS = /(^|\.)(greenhouse\.io|lever\.co|workable\.com|ashbyhq\.com|smartrecruiters\.com|bamboohr\.com|recruitee\.com|teamtailor\.com|breezy\.hr|myworkdayjobs\.com|icims\.com|jazzhr\.com|applytojob\.com|personio\.(de|com)|zohorecruit\.com|linkedin\.com|indeed\.com|jobvite\.com|rippling\.com|wellfound\.com|welcometothejungle\.com|join\.com|pinpointhq\.com|dover\.com|gem\.com|bullhornstaffing\.com|tal\.net|oraclecloud\.com|successfactors\.com|taleo\.net)$/i;
// Free hosting, chat apps and short links: anyone can make one in a minute, so a real employer rarely sends candidates there.
const LOOSE_HOST = /(^|\.)(chatgpt\.site|pages\.dev|github\.io|netlify\.app|vercel\.app|web\.app|firebaseapp\.com|wixsite\.com|blogspot\.com|carrd\.co|glitch\.me|replit\.app|wa\.me|whatsapp\.com|t\.me|telegram\.me|bit\.ly|tinyurl\.com|cutt\.ly|linktr\.ee)$/i;
const CODE_HOST = /(^|\.)(github\.com|gitlab\.com)$/i;
const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|proton|protonmail|gmx|mail|yandex|zoho)\./i;
const MONEY_ASK = /(registration|training|processing|application|visa|onboarding|starter|kit|equipment)\s+fee|pay (a|the) fee|deposit|send money|western union|moneygram|gift card|crypto|usdt|bitcoin|telegram/i;

const host = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; } };
// "careers.acme.co.uk" -> "acme.co.uk", "jobs.acme.com" -> "acme.com"
const base = (h) => {
  const p = String(h || "").split(".").filter(Boolean);
  if (p.length < 2) return h;
  const two = p.slice(-2).join(".");
  return /^(co|com|org|net|ac|gov|edu)\.[a-z]{2}$/.test(two) && p.length >= 3 ? p.slice(-3).join(".") : two;
};

export function ruleFlags(r) {
  const flags = [];
  const site = host(r.website), siteBase = base(site);
  const apply = r.apply_url || r.applyUrl || "", applyHost = host(apply), applyBase = base(applyHost);
  const email = String(r.contact_email || r.contactEmail || "").toLowerCase(), emailBase = base(email.split("@")[1] || "");
  if (LOOSE_HOST.test(site) || CODE_HOST.test(site)) flags.push(["high", "The company website is on free hosting (" + site + "), not a company domain."]);
  if (applyHost && LOOSE_HOST.test(applyHost)) flags.push(["high", "Candidates are sent to " + applyHost + " (free page or chat app), not to the company's own site or a known hiring system."]);
  else if (applyHost && siteBase && applyBase !== siteBase && !ATS.test(applyHost)) flags.push(["mid", "The apply link (" + applyHost + ") is not on the company's website (" + site + ")."]);
  if (FREE_MAIL.test(email)) flags.push(["mid", "The contact email is a free mailbox (" + email.split("@")[1] + "), not a company address."]);
  else if (emailBase && siteBase && emailBase !== siteBase) flags.push(["low", "The contact email domain (" + emailBase + ") is not the website's domain (" + siteBase + ")."]);
  const text = [r.title, r.description, r.salary].join(" ");
  if (MONEY_ASK.test(text)) flags.push(["high", "The text mentions fees, deposits, crypto or Telegram."]);
  return flags;
}

function ruleLevel(flags) {
  const high = flags.filter((f) => f[0] === "high").length, mid = flags.filter((f) => f[0] === "mid").length;
  return high ? "risky" : mid ? "check" : flags.length ? "check" : "ok";
}

const SYSTEM = `You review job posts sent to U Hirable, a free job board, before a human approves them. Many fake posts try to collect candidates' data or money.
Judge only from what is given. Signs of a real post: a company website on its own domain, an apply link on that domain or on a known hiring system, a company email on the same domain, a clear role, place and pay. Signs of a fake: free hosting or chat-app apply links (chatgpt.site, pages.dev, wa.me, Telegram), free email addresses, vague "beginners welcome, work from home" roles with no clear pay, fees of any kind, pressure, or a company that cannot be tied to its website.
Answer with JSON only: {"level":"ok"|"check"|"risky","reasons":["...","..."]}. Give at most 4 reasons, each one short plain English sentence a busy person can read in two seconds. "ok" means nothing worrying; "check" means look at it before approving; "risky" means likely fake.`;

// Returns { level, reasons, by } where by is "claude" or "rules".
export async function screenJob(env, r) {
  const flags = ruleFlags(r);
  const facts = [
    "Title: " + r.title, "Company: " + r.company, "Company website: " + r.website,
    "Contact email: " + (r.contact_email || r.contactEmail), "Apply link: " + (r.apply_url || r.applyUrl || "-"), "Apply email: " + (r.apply_email || r.applyEmail || "-"),
    "Where: " + [r.city, r.country].filter(Boolean).join(", ") + " · " + r.workplace + " · " + r.type, "Salary: " + (r.salary || "-"),
    "Description: " + String(r.description || "").slice(0, 3000),
    "Automatic checks found: " + (flags.length ? flags.map((f) => f[1]).join(" ") : "nothing"),
  ].join("\n");
  const ai = await askClaudeJson(env, { system: SYSTEM, messages: [{ role: "user", content: facts }], maxTokens: 300, use: "jobscreen", temperature: 0 });
  if (ai && ["ok", "check", "risky"].includes(ai.level) && Array.isArray(ai.reasons)) {
    // The fixed rules never get overruled downwards: a free-hosting apply link stays at least "check".
    const floor = ruleLevel(flags), rank = { ok: 0, check: 1, risky: 2 };
    const level = rank[ai.level] >= rank[floor] ? ai.level : floor;
    const reasons = ai.reasons.map((x) => String(x).slice(0, 200)).filter(Boolean).slice(0, 4);
    return { level, reasons: reasons.length ? reasons : flags.map((f) => f[1]), by: "claude" };
  }
  return { level: ruleLevel(flags), reasons: flags.length ? flags.map((f) => f[1]) : ["No warning signs found by the automatic checks."], by: "rules" };
}
