// The private link to the stats pages (site-stats, job-stats, ask-stats, experts-stats).
// The owner opens a stats page once with the review password and gets a link that ends in #k=<key>.
// The key only reads stats: it cannot approve, reject or change anything, and it cannot be turned back into the password.
// It changes when the review password changes (or the other secrets mixed into it), which is also how to cancel an old link.

async function sha(t) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return new Uint8Array(h);
}
const hex = (u) => [...u].map((x) => x.toString(16).padStart(2, "0")).join("");
async function same(a, b) {
  const [p, q] = await Promise.all([sha(a), sha(b)]);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

export async function statsKey(env) {
  if (!env.TALENT_ADMIN_PASSWORD) return "";
  const mix = [env.TALENT_ADMIN_PASSWORD, env.PAYPAL_SECRET || "", String(env.GOOGLE_SA_JSON || "").slice(-300)].join("|");
  return hex(await sha("uhirable stats link v1|" + mix)).slice(0, 48);
}

export async function passwordOk(env, b) {
  return !!env.TALENT_ADMIN_PASSWORD && (await same(String((b && b.password) || ""), env.TALENT_ADMIN_PASSWORD));
}

// True for the review password or for the key of the private link.
export async function statsAllowed(env, b) {
  if (!env.TALENT_ADMIN_PASSWORD) return false;
  if (b && b.password && (await passwordOk(env, b))) return true;
  const k = String((b && b.key) || "");
  return /^[a-f0-9]{48}$/.test(k) && (await same(k, await statsKey(env)));
}
