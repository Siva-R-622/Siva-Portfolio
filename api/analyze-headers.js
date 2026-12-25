export const config = {
    runtime: 'edge',
};

const MAX_REDIRECTS = 5;

const json = (body, status) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
});

// Loopback, private, link-local, carrier-grade NAT, benchmarking, multicast and reserved ranges
const isPrivateIPv4 = (host) => {
    const [a, b] = host.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224
        || (a === 100 && b >= 64 && b <= 127)
        || (a === 169 && b === 254)
        || (a === 172 && b >= 16 && b <= 31)
        || (a === 192 && b === 168)
        || (a === 198 && (b === 18 || b === 19));
};

// Throws unless the URL is a public HTTP(S) address. `new URL` has already
// normalised forms such as 2130706433 or 0x7f.1 to dotted IPv4.
// This checks the address as written; it does not resolve DNS names.
const assertPublicUrl = (url) => {
    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Only HTTP/HTTPS URLs are supported.');
    }
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    const isIPv4 = /^\d+\.\d+\.\d+\.\d+$/.test(host);
    const blocked = isIPv4
        ? isPrivateIPv4(host)
        : host.startsWith('[') // IPv6 literals are not needed for this tool
            || !host.includes('.')
            || /\.(localhost|local|internal)$/.test(host);
    if (blocked) {
        throw new Error('Private or internal addresses are not allowed.');
    }
};

export default async function handler(req) {
    const target = new URL(req.url).searchParams.get('url');

    if (!target) {
        return json({ ok: false, error: 'Missing required ?url= query parameter.' }, 400);
    }

    let current;
    try {
        current = new URL(target);
        assertPublicUrl(current);
    } catch (e) {
        return json({ ok: false, error: `Invalid URL: ${e.message}` }, 400);
    }

    try {
        const signal = AbortSignal.timeout(8000);
        let response;

        // Follow redirects by hand so that each hop is checked
        for (let hop = 0; ; hop++) {
            response = await fetch(current.href, { method: 'HEAD', redirect: 'manual', signal });
            const location = response.headers.get('location');
            if (![301, 302, 303, 307, 308].includes(response.status) || !location) break;
            if (hop === MAX_REDIRECTS) throw new Error('Too many redirects.');
            current = new URL(location, current);
            assertPublicUrl(current);
        }

        const headers = {};
        response.headers.forEach((value, key) => {
            headers[key.toLowerCase()] = value;
        });

        return json({
            ok: true,
            url: current.href,
            status: response.status,
            statusText: response.statusText,
            headers,
            raw: JSON.stringify(headers, null, 2),
        }, 200);
    } catch (err) {
        const msg = err.name === 'TimeoutError'
            ? 'Request timed out. The target server may be unreachable.'
            : err.message || 'An unexpected error occurred while fetching the target URL.';
        return json({ ok: false, error: msg }, 502);
    }
}
