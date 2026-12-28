// Cloudflare Worker: the latest aircraft positions near New York City, for The (not so) big city.
// The free flight feeds can't be read by a web page and refuse Cloudflare's network, so planes/loop.mjs, a long job on GitHub,
// reads adsb.fi every 10 seconds and posts the positions here. No password is stored anywhere: each post carries a token that
// GitHub signed for this repository's planes.yml on its main branch. Adapted from Rotor Motion.
//   GET /        {at: time of this answer, t: time of the positions, source, ac: [...]}
//   GET /past    {at, past: [the last few batches, oldest first]}, so a page can start with planes already moving
//   POST /ingest a new batch
// Deploy: cd planes/worker && npx wrangler deploy
const REPO = "joshgreenman1973/not-so-big-city";
const WORKFLOW = `${REPO}/.github/workflows/planes.yml@refs/heads/main`;
const AUDIENCE = "not-so-big-city-planes";
const ISSUER = "https://token.actions.githubusercontent.com";
const JWKS_URL = `${ISSUER}/.well-known/jwks`;
const MAX_BODY = 256 * 1024;
const CACHE_SECONDS = 5;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
};

function json(body, status, maxAge) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    },
  });
}

// ---- GitHub OIDC verification --------------------------------------------
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64json = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));
let jwks = null, jwksAt = 0;

async function signingKey(kid) {
  for (let pass = 0; pass < 2; pass++) {
    // Refetch the key set hourly, or at once if GitHub has rotated to a kid we lack.
    if (!jwks || Date.now() - jwksAt > 3600e3 || pass === 1) {
      const r = await fetch(JWKS_URL);
      if (!r.ok) throw new Error(`JWKS HTTP ${r.status}`);
      jwks = (await r.json()).keys || [];
      jwksAt = Date.now();
    }
    const k = jwks.find((x) => x.kid === kid);
    if (k) return crypto.subtle.importKey("jwk", k, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  }
  throw new Error("unknown signing key");
}

async function verifyActionsToken(header) {
  const m = /^Bearer (.+)$/.exec(header || "");
  if (!m) throw new Error("no bearer token");
  const parts = m[1].split(".");
  if (parts.length !== 3) throw new Error("malformed token");
  const head = b64json(parts[0]);
  if (head.alg !== "RS256") throw new Error("unexpected alg");
  const key = await signingKey(head.kid);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error("bad signature");
  const c = b64json(parts[1]);
  const now = Date.now() / 1000;
  if (c.iss !== ISSUER) throw new Error("wrong issuer");
  if (c.aud !== AUDIENCE) throw new Error("wrong audience");
  if (!(c.exp > now) || (c.nbf && c.nbf > now + 60)) throw new Error("expired");
  if (c.repository !== REPO || c.ref !== "refs/heads/main" || c.workflow_ref !== WORKFLOW) throw new Error("wrong repository, branch or workflow");
  return c;
}

// ---- Worker ----------------------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const store = env.LATEST.get(env.LATEST.idFromName("nyc"));

    if (url.pathname === "/ingest" && request.method === "POST") {
      try {
        await verifyActionsToken(request.headers.get("authorization"));
      } catch (e) {
        return json({ error: `unauthorized: ${e.message}` }, 401, 0);
      }
      const text = await request.text();
      if (text.length > MAX_BODY) return json({ error: "too large" }, 413, 0);
      let b;
      try { b = JSON.parse(text); } catch { return json({ error: "not JSON" }, 400, 0); }
      if (typeof b.t !== "number" || !Array.isArray(b.ac) || typeof b.source !== "string") {
        return json({ error: "expected {t, source, ac:[]}" }, 400, 0);
      }
      await store.fetch("https://store/", { method: "PUT", body: JSON.stringify({ t: b.t, source: b.source, ac: b.ac }) });
      return json({ ok: true, n: b.ac.length }, 200, 0);
    }

    if (request.method !== "GET") return json({ error: "not found" }, 404, 0);

    // Edge-cache reads for a few seconds so a crowd of viewers costs the
    // Durable Object one read per Cloudflare location per CACHE_SECONDS.
    const past = url.pathname === "/past", cache = caches.default;
    const key = new Request(new URL(past ? "/past" : "/latest", request.url).toString());
    const hit = await cache.match(key);
    if (hit) return hit;
    const r = await store.fetch(past ? "https://store/past" : "https://store/");
    if (r.status !== 200) return json({ error: "no positions received yet" }, 503, 0);
    const out = json(`{"at":${(Date.now() / 1000).toFixed(1)},` + (await r.text()).slice(1), 200, CACHE_SECONDS);
    ctx.waitUntil(cache.put(key, out.clone()));
    return out;
  },
};

// One instance holds the latest batch, in memory and in storage (so it
// survives the object being evicted between posts).
export class Latest {
  constructor(state) {
    this.state = state;
    this.val = null;
  }
  async fetch(request) {
    if (request.method === "PUT") {
      const next = await request.text(); // two jobs overlap for a couple of minutes at each handover: keep the newer batch
      if (this.val == null) this.val = (await this.state.storage.get("latest")) ?? null;
      if (this.val != null && JSON.parse(this.val).t > JSON.parse(next).t) return new Response("older");
      this.val = next;
      this.past = [...(this.past || []), next].slice(-6);
      await this.state.storage.put("latest", this.val);
      return new Response("ok");
    }
    if (this.val == null) this.val = (await this.state.storage.get("latest")) ?? null;
    if (this.val != null && request.url.endsWith("/past")) return new Response(`{"past":[${(this.past || [this.val]).join(",")}]}`);
    return this.val == null ? new Response("", { status: 404 }) : new Response(this.val);
  }
}
