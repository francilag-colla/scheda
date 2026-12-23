// Fa funzionare la scheda senza internet.
// Ogni volta che cambia un file della pagina (index.html, dati.js, font, icone) aumenta VERSIONE.
// MEDIA va cambiato solo se cambia un video o un'immagine, qui e in index.html: fa riscaricare tutto.
const VERSIONE = 1;
const APP = 'scheda-app-' + VERSIONE, MEDIA = 'scheda-media-1';
const PAGINA = ['./', 'dati.js', 'manifest.webmanifest',
  'font/barlow-condensed-latin-700-normal.woff2', 'font/barlow-condensed-latin-600-normal.woff2',
  'font/barlow-latin-400-normal.woff2', 'font/barlow-latin-600-normal.woff2',
  'icone/icona-180.png', 'icone/icona-192.png', 'icone/icona-512.png'];
const BASE = new URL('./', self.location).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(APP)).addAll(PAGINA.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^scheda-(app|media)-/.test(k) && k !== APP && k !== MEDIA) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(BASE)) e.respondWith(rispondi(e.request));
});

async function rispondi(r) {
  let f = r.url.slice(BASE.length).split(/[?#]/)[0];
  if (f === 'index.html') f = '';
  const c = await caches.open(f.startsWith('video/') ? MEDIA : APP);
  const salvato = await c.match(BASE + f, { ignoreVary: true });
  if (!salvato) return fetch(r);
  const pezzo = r.headers.get('range');
  return pezzo ? parte(salvato, pezzo) : salvato;
}

// iPhone chiede i video a pezzi ("bytes=0-1"): bisogna rispondere 206 con il pezzo esatto.
async function parte(risposta, range) {
  const b = await risposta.blob(), n = b.size, m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (!m[1] && !m[2])) return new Response(b, { headers: { 'Content-Type': risposta.headers.get('Content-Type') || b.type, 'Content-Length': n, 'Accept-Ranges': 'bytes' } });
  const da = m[1] ? +m[1] : Math.max(0, n - +m[2]), a = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (da > a || da >= n) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(da, a + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': risposta.headers.get('Content-Type') || b.type, 'Content-Range': `bytes ${da}-${a}/${n}`,
    'Content-Length': a - da + 1, 'Accept-Ranges': 'bytes' } });
}
