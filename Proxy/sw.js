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
