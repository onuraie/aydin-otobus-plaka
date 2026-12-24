// ATOSİS v2 Canlı Takip Yapılandırması
// Varsayılan canlı takip köprüsü (Vercel) tanımlıdır.
// İsterseniz uygulama içindeki "Ayarlar" kısmından farklı bir adres girebilirsiniz.
window.ATOSIS_CONFIG = {
  WORKER_URL: "https://atosis-v2-vercel-proxy.vercel.app",
  // Günlük Kayıt arşivi GitHub Pages üzerinden otomatik algılanır.
  // Özel alan adı kullanıyorsanız "kullanici/depo-adi" şeklinde yazabilirsiniz:
  LOGS_REPO: "",
  REFRESH_INTERVAL_MS: 12000,
  MAP_CENTER: [37.8444, 27.8458], // Aydın / Efeler merkez
  MAP_ZOOM: 13
};
