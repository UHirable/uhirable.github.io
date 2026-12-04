// The stats pages (site-stats, job-stats, ask-stats, experts-stats) open with the review password only.

async function sha(t) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return new Uint8Array(h);
}
async function same(a, b) {
  const [p, q] = await Promise.all([sha(a), sha(b)]);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

export async function passwordOk(env, b) {
  return !!env.TALENT_ADMIN_PASSWORD && (await same(String((b && b.password) || ""), env.TALENT_ADMIN_PASSWORD));
}

export const statsAllowed = passwordOk;
