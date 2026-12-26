// Uso sem internet: guarda no aparelho o site e as partituras que a pessoa já abriu.
const CACHE = 'violao-1';
const PARTITURAS = 'violao-partituras';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), pagina = await fetch('./', { cache: 'reload' });
  const html = await pagina.clone().text();
  await c.put('./', pagina);
  // os arquivos que a própria página pede
  const arquivos = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^":]+)"/g)].map(m => m[1]);
  await c.addAll([...new Set(arquivos)]);
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('violao-') && k !== CACHE && k !== PARTITURAS) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.origin === location.origin) e.respondWith(redePrimeiro(request));
  else if (url.hostname === 'raw.githubusercontent.com') e.respondWith(guardadoPrimeiro(request, PARTITURAS));
  else if (/^fonts\./.test(url.hostname)) e.respondWith(guardadoPrimeiro(request, CACHE));
});

// o site: sempre a versão nova; sem internet (ou com a rede travada por 4 s), a guardada
async function redePrimeiro(req) {
  const c = await caches.open(CACHE), chave = req.mode === 'navigate' ? './' : req;
  const rede = fetch(req).then(r => { if (r.ok) c.put(chave, r.clone()); return r; });
  const guardado = await c.match(chave, { ignoreSearch: true });
  if (!guardado) return rede;
  return Promise.race([rede.catch(() => guardado), new Promise(ok => setTimeout(() => ok(guardado), 4000))]);
}
async function guardadoPrimeiro(req, nome) {
  const c = await caches.open(nome), g = await c.match(req);
  if (g) return g;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}
