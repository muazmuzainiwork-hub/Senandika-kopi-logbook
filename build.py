from base64 import b64encode
from pathlib import Path
import json

src=Path('src')
client=(src/'client.js').read_text()+'\n'+(src/'dashboard.js').read_text()+'\n'+(src/'recovery.js').read_text()+'\n'+(src/'brew.js').read_text()+'\n'+(src/'owner.js').read_text()
payment_qr=src/'duitnow-payment.jpeg'
client=f'const paymentQrEnabled={json.dumps(payment_qr.is_file())};\n'+client
client=f'const rhbQrEnabled={json.dumps((src/"rhb-payment.jpeg").is_file())};\n'+client
page=(src/'page.html').read_text().replace('/*CLIENT*/',client)
out=Path('dist/server')
out.mkdir(parents=True,exist_ok=True)

assets={
    '/pwa/icon.svg': ('image/svg+xml', src/'pwa/icon.svg'),
    '/manifest.webmanifest': ('application/manifest+json', src/'pwa/manifest.webmanifest'),
    '/service-worker.js': ('text/javascript;charset=utf-8', src/'pwa/service-worker.js'),
}
if payment_qr.is_file():
    assets['/duitnow-payment.jpeg']=('image/jpeg', payment_qr)
if (src/'rhb-payment.jpeg').is_file():
    assets['/rhb-payment.jpeg']=('image/jpeg', src/'rhb-payment.jpeg')
for size in (180,192,512):
    icon=f'icon-{size}.png'
    assets[f'/pwa/{icon}']=('image/png', src/'pwa'/icon)

encoded_assets={
    url: [content_type,b64encode(path.read_bytes()).decode('ascii')]
    for url,(content_type,path) in assets.items()
}
(out/'index.js').write_text(
    'const ASSETS='+json.dumps(encoded_assets)+';\n'
    +'const PAGE='+json.dumps(page)+';\n'
    +(src/'seed.mjs').read_text()
    +(src/'server.mjs').read_text()
)

