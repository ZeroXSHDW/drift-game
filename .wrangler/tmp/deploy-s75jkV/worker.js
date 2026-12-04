(() => {
  var __defProp = Object.defineProperty;
  var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

  // src/worker.js
  addEventListener("fetch", (event) => {
    event.respondWith(handleRequest(event.request));
  });
  var UPSTREAM = "https://drift-game.michaelmorangeometricpatterns.workers.dev";
  var SUPPORTED_DOMAINS = ["zerodevllc.com", "zerodevllc.net"];
  var SKIP_HEADERS = /* @__PURE__ */ new Set([
    "host",
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade"
  ]);
  var RESPONSE_SKIP_HEADERS = /* @__PURE__ */ new Set([
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade"
  ]);
  function filterHeaders(headers, skipSet) {
    const out = {};
    headers.forEach((value, key) => {
      if (!skipSet.has(key.toLowerCase())) {
        out[key] = value;
      }
    });
    return out;
  }
  __name(filterHeaders, "filterHeaders");
  async function handleRequest(request) {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ status: "ok", domain: host, route: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
      });
    }
    if (!SUPPORTED_DOMAINS.includes(host)) {
      return new Response("Not found", { status: 404 });
    }
    if (url.pathname === "/" || url.pathname === "") {
      const target = `https://${host}/drift/`;
      return Response.redirect(target, 301);
    }
    if (!url.pathname.startsWith("/drift")) {
      return new Response("Not found", { status: 404 });
    }
    const upstreamPath = url.pathname === "/drift" ? "/" : url.pathname.replace(/^\/drift/, "");
    const upstreamUrl = new URL(
      upstreamPath + (url.search ? "?" + url.search : ""),
      UPSTREAM
    );
    const headers = filterHeaders(request.headers, SKIP_HEADERS);
    headers["host"] = new URL(UPSTREAM).hostname;
    const upstreamRequest = new Request(upstreamUrl.toString(), {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? null : request.body,
      redirect: "follow"
    });
    let response;
    try {
      response = await fetch(upstreamRequest);
    } catch (err) {
      return new Response(JSON.stringify({ error: "upstream_unavailable", detail: String(err) }), {
        status: 502,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
      });
    }
    const responseHeaders = filterHeaders(response.headers, RESPONSE_SKIP_HEADERS);
    responseHeaders["access-control-allow-origin"] = "*";
    responseHeaders["access-control-allow-methods"] = "GET, POST, OPTIONS";
    responseHeaders["access-control-allow-headers"] = "content-type";
    responseHeaders["x-proxied-by"] = "drift-game-proxy";
    responseHeaders["x-upstream-domain"] = host;
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders
    });
  }
  __name(handleRequest, "handleRequest");
})();
//# sourceMappingURL=worker.js.map
