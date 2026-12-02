// Runs only for /assets/* (see run_worker_first in wrangler.jsonc).
//
// The SPA fallback answers every missing path with index.html and a 200. For
// a build file that is wrong: right after a deploy, an edge can serve the new
// index.html before the new chunks arrive, and the service worker would then
// precache that HTML under a .js URL and stay broken until its next update.
// A 404 makes the precache install fail and retry instead.
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const isHtml = (response.headers.get('content-type') || '').includes('text/html');
    if (isHtml && new URL(request.url).pathname.startsWith('/assets/')) {
      return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    }
    return response;
  },
};
