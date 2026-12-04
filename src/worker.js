// Drift Game Proxy Worker - supports zerodevllc.com and zerodevllc.net
// Routes /drift/* on either domain to the Workers deployment
addEventListener('fetch', event => {
    event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    // Only proxy /drift/* paths on supported domains
    const supportedDomains = ['zerodevllc.com', 'zerodevllc.net'];
    if (!supportedDomains.includes(host)) {
        return new Response('Not found', { status: 404 });
    }
    if (!url.pathname.startsWith('/drift')) {
        return new Response('Not found', { status: 404 });
    }

    // Strip /drift prefix for the upstream
    const upstreamPath = url.pathname === '/drift' ? '/' : url.pathname.replace(/^\/drift/, '');
    const upstreamUrl = new URL(
        upstreamPath + (url.search ? '?' + url.search : ''),
        'https://drift-game.michaelmorangeometricpatterns.workers.dev'
    );

    // Build headers for upstream request
    const headers = {};
    request.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (['host', 'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailers', 'transfer-encoding', 'upgrade'].includes(lower)) {
            return;
        }
        headers[key] = value;
    });
    headers['host'] = 'drift-game.michaelmorangeometricpatterns.workers.dev';

    const upstreamRequest = new Request(upstreamUrl.toString(), {
        method: request.method,
        headers: headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? null : request.body,
        redirect: 'follow'
    });

    const response = await fetch(upstreamRequest);

    // Build response headers
    const responseHeaders = {};
    response.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailers', 'transfer-encoding', 'upgrade'].includes(lower)) {
            return;
        }
        responseHeaders[key] = value;
    });
    responseHeaders['access-control-allow-origin'] = '*';
    responseHeaders['access-control-allow-methods'] = 'GET, POST, OPTIONS';
    responseHeaders['access-control-allow-headers'] = 'content-type';

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
    });
}
