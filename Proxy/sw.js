// Nebula Proxy service worker (Scramjet 2): routes proxied requests through the controller.
importScripts("controller/controller.sw.js");

// Where this proxy lives, e.g. /gh/lego61109/Nebula-OS@<commit>/Proxy/ on jsDelivr.
const HOME = new URL("./", self.location.href);

self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	// jsDelivr serves .html as plain text, so serve the proxy's own page as real HTML.
	if (event.request.mode === "navigate" && url.origin === HOME.origin && url.pathname === HOME.pathname + "index.html") {
		event.respondWith(fetch(HOME.href + "index.html", { cache: "no-cache" })
			.then((r) => r.text())
			.then((html) => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
		return;
	}
	if ($scramjetController.shouldRoute(event)) {
		event.respondWith($scramjetController.route(event).then(dropClientHints));
		return;
	}
	// Chrome stops this worker when it's idle, and the proxy page only reconnects to it a
	// moment after it starts again. A proxied request that arrives in between (for example
	// the next page of a sign-in) would otherwise go straight to jsDelivr and fail, so hold
	// it until the page has reconnected.
	if (url.origin === HOME.origin && url.pathname.startsWith(HOME.pathname + "~/")) {
		event.respondWith(waitForController(event).then((ok) => ok
			? $scramjetController.route(event).then(dropClientHints)
			: new Response("Nebula Proxy lost its connection. Reload the page and try again.", { status: 503, headers: { "Content-Type": "text/plain" } })));
	}
});

// Sites like play.xbox.com send "Critical-CH": it makes the browser throw the page away
// and request it again with extra client hints. Through the proxy that restart leaves an
// empty page, so drop the client-hint headers from proxied responses.
function dropClientHints(res) {
	if (!res || !res.headers || !(res.headers.has("critical-ch") || res.headers.has("accept-ch"))) return res;
	const headers = new Headers(res.headers);
	headers.delete("critical-ch");
	headers.delete("accept-ch");
	return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function waitForController(event) {
	for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ $controller$swrevive: {} });
	for (let i = 0; i < 100; i++) {
		if ($scramjetController.shouldRoute(event)) return true;
		await new Promise((r) => setTimeout(r, 50));
	}
	return false;
}
