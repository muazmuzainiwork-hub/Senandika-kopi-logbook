self.addEventListener('fetch', event => {
 if(event.request.mode!=='navigate' || new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(fetch(event.request).catch(()=>new Response(
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Senandika Kopi</title><style>:root{color-scheme:light dark}body{font:1rem system-ui;margin:2rem auto;padding:0 1rem;max-width:30rem}</style><h1>Senandika Kopi</h1><p>Reconnect to the internet to open the ledger.</p><a href="/">Try again</a></html>',
  {status:503, headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}}
 )));
});
