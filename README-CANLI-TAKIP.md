# ATOSİS v2 — Aydın Otobüs Sorgulama ve Canlı Takip Sistemi

Canlı takip köprüsü (`config.js` içinde varsayılan olarak tanımlı):
- **https://atosis-v2-vercel-proxy.vercel.app**
- Sağlık / token testi: `https://atosis-v2-vercel-proxy.vercel.app/health?test=1`
- Aydın geneli canlı araçlar: `https://atosis-v2-vercel-proxy.vercel.app/vehicles?hat=all`

## GitHub Pages'e Yükleme
1. Bu arşivin içindeki tüm dosyaları (`index.html`, `style.css`, `config.js`, `routes.js`, `app.js`, `live.js`, `data.js`, `sw.js`, `manifest.webmanifest`, `LICENSE`, `icons/`) GitHub Pages deponuzun ana dizinine yükleyin.
2. Siteyi açan herkes hiçbir ayar yapmadan doğrudan canlı otobüsleri ve güzergâhları görebilir.
3. Kendi tarayıcınızda daha önce yerel adres (`127.0.0.1:8787`) veya eski Worker adresi kaydettiyseniz, **Canlı Takip → Ayarlar** kutusundaki adresi temizleyip sıfırlayın; sistem otomatik olarak `config.js` içindeki Vercel adresini kullanır.
