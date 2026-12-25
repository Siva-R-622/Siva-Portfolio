export const config = {
    runtime: 'edge',
};

const json = (body, status) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

// Run daily by the cron job in vercel.json. Supabase pauses free projects that
// see little activity, so this makes one small read that reaches the database.
export default async function handler() {
    const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.VITE_SUPABASE_ANON_KEY
        || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

    if (!url || !key) {
        return json({ ok: false, error: 'Missing Supabase configuration.' }, 500);
    }

    try {
        const response = await fetch(new URL('/rest/v1/skills?select=id&limit=1', url), {
            headers: { apikey: key },
            cache: 'no-store',
            signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
        await response.json();
        return json({ ok: true }, 200);
    } catch (err) {
        console.error('Keep-alive failed:', err);
        return json({ ok: false, error: 'Supabase did not respond as expected.' }, 502);
    }
}
