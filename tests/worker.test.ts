import worker from '../worker/index.js';

const html = () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
const js = () => new Response('export {}', { headers: { 'content-type': 'text/javascript' } });
const run = (path: string, asset: () => Response) =>
  worker.fetch(new Request('https://example.com' + path), { ASSETS: { fetch: async () => asset() } });

describe('assets worker', () => {
  it('404s a missing build file instead of serving the SPA page', async () => {
    const res = await run('/assets/index-gone.js', html);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('passes real build files through', async () => {
    const res = await run('/assets/index-abc.js', js);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('export {}');
  });

  it('leaves the SPA fallback alone outside /assets/', async () => {
    expect((await run('/song/abc', html)).status).toBe(200);
  });
});
