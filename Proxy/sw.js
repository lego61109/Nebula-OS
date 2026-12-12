// Nebula Proxy service worker (Scramjet 2): routes proxied requests through the controller.
importScripts("controller/controller.sw.js");

self.addEventListener("fetch", (event) => {
	if ($scramjetController.shouldRoute(event)) {
		event.respondWith($scramjetController.route(event));
	}
});
