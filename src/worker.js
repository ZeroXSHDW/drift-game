// Drift Game Proxy Worker
// Proxies /drift/* to the drift-game Workers deployment
export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);

        // Only proxy /drift/* paths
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
            // Skip hop-by-hop headers
            const lower = key.toLowerCase();
            if (['host', 'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailers', 'transfer-encoding', 'upgrade'].includes(lower)) {
                return;
            }
            headers[key] = value;
        });

        // Set the correct host for upstream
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
};
