// Nebula Relay: a Cloudflare Worker that hands out short-lived logins for
// Cloudflare's TURN relay (turn.cloudflare.com). The Fortnite app asks it for a
// login, and Nebula Proxy then sends Xbox Cloud Gaming's video through the relay.
//
// Setup (Cloudflare dashboard):
//   1. Realtime > TURN Server > Create: copy the key ID and the secret.
//   2. Workers & Pages > Create > Worker named "nebula-relay", paste this file, Deploy.
//   3. In the Worker's Settings > Variables and Secrets add:
//        TURN_KEY_ID         = the key ID          (type: Text)
//        TURN_KEY_API_TOKEN  = the key secret      (type: Secret)
// The secret stays in Cloudflare; the site only ever sees logins that expire.

// Only pages served from these origins get a login.
const ALLOWED_ORIGINS = [
	"https://cdn.jsdelivr.net",
	"http://127.0.0.1:8799",
	"http://localhost:8799",
];
const TTL_SECONDS = 4 * 60 * 60; // a login lasts 4 hours

export default {
	async fetch(request, env) {
		const origin = request.headers.get("Origin") || "";
		const allowed = ALLOWED_ORIGINS.includes(origin);
		const headers = {
			"Access-Control-Allow-Origin": allowed ? origin : "null",
			"Access-Control-Allow-Methods": "GET, OPTIONS",
			"Cache-Control": "no-store",
			"Content-Type": "application/json",
			"Vary": "Origin",
		};
		if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
		if (!allowed) return new Response(JSON.stringify({ error: "origin not allowed" }), { status: 403, headers });
		if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
			return new Response(JSON.stringify({ error: "relay not configured" }), { status: 500, headers });
		}
		const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
			method: "POST",
			headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
			body: JSON.stringify({ ttl: TTL_SECONDS, customIdentifier: "nebula-fortnite" }),
		});
		if (!r.ok) return new Response(JSON.stringify({ error: "cloudflare " + r.status }), { status: 502, headers });
		const data = await r.json();
		// Keep only TURN servers: the point is to force the video through the relay.
		const iceServers = [].concat(data.iceServers || [])
			.filter((s) => s && s.username && s.credential)
			.map((s) => ({ urls: [].concat(s.urls).filter((u) => /^turns?:/.test(u) && !/:53\b/.test(u)), username: s.username, credential: s.credential }))
			.filter((s) => s.urls.length);
		return new Response(JSON.stringify({ iceServers, ttl: TTL_SECONDS }), { status: 200, headers });
	},
};
