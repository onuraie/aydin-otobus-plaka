// ATOSİS v2 — AYBAN Banliyö Sistemi İstasyon ve Sefer Saatleri
// Kaynak: Aykart resmi sefer saatleri / TCDD Taşımacılık
window.AYBAN_DATA = {
  code: 'AYBAN',
  name: 'AYBAN • İncirliova – Aydın Gar – Köşk Banliyö Hattı',
  shortName: 'İncirliova – Köşk Banliyö',
  color: '#e11d48',
  fareSummary: 'Gittiğin Kadar Öde (AYKART): Tam 40–85 ₺ • İndirimli 25–55 ₺',
  stations: [
    {
      id: 'ayban-incirliova',
      name: 'İncirliova Gar',
      shortName: 'İncirliova',
      district: 'İncirliova',
      lat: 37.85389,
      lng: 27.72500,
      note: 'TCDD İncirliova İstasyonu',
      timesForward: ['06:03', '08:00', '09:52', '13:23', '17:35', '19:08'],
      timesReturn:  ['07:57*', '09:29*', '13:03*', '17:23*', '19:07*', '20:51*']
    },
    {
      id: 'ayban-sehir-hastanesi',
      name: 'Şehir Hastanesi',
      shortName: 'Şehir Hastanesi',
      district: 'Efeler',
      lat: 37.84889,
      lng: 27.78694,
      note: 'Aydın Şehir Hastanesi Kavşağı',
      timesForward: ['06:09', '08:06', '09:58', '13:29', '17:41', '19:14'],
      timesReturn:  ['07:51', '09:23', '12:57', '17:17', '19:01', '20:45']
    },
    {
      id: 'ayban-aydin-gar',
      name: 'Aydın Merkez Gar',
      shortName: 'Aydın Gar',
      district: 'Efeler',
      lat: 37.84806,
      lng: 27.84194,
      note: 'Atatürk Kent Meydanı • TCDD Aydın Garı',
      timesForward: ['06:17', '08:15', '10:06', '13:37', '17:49', '19:22'],
      timesReturn:  ['07:44', '09:16', '12:50', '17:10', '18:54', '20:38']
    },
    {
      id: 'ayban-tekstil-park',
      name: 'Tekstil Park',
      shortName: 'Tekstil Park',
      district: 'Efeler',
      lat: 37.84639,
      lng: 27.85750,
      note: 'Tekstil Park • Forum Aydın • Arkeoloji Müzesi',
      timesForward: ['06:21', '08:19', '10:10', '13:41', '17:53', '19:26'],
      timesReturn:  ['07:39', '09:11', '12:45', '17:05', '18:49', '20:32']
    },
    {
      id: 'ayban-astim',
      name: 'ASTİM OSB',
      shortName: 'ASTİM OSB',
      district: 'Efeler',
      lat: 37.84444,
      lng: 27.88694,
      note: 'ASTİM Organize Sanayi Bölgesi',
      timesForward: ['06:25', '08:23', '10:14', '13:45', '17:57', '19:30'],
      timesReturn:  ['07:35', '09:07', '12:41', '17:01', '18:45', '20:28']
    },
    {
      id: 'ayban-umurlu',
      name: 'Umurlu Gar',
      shortName: 'Umurlu',
      district: 'Efeler',
      lat: 37.85278,
      lng: 27.95528,
      note: 'TCDD Umurlu İstasyonu',
      timesForward: ['06:34', '08:32', '10:25', '13:53', '18:06', '19:38'],
      timesReturn:  ['07:25', '08:59', '12:30', '16:53', '18:37', '20:20']
    },
    {
      id: 'ayban-aydin-osb',
      name: 'Aydın OSB',
      shortName: 'Aydın OSB',
      district: 'Efeler',
      lat: 37.85583,
      lng: 27.98472,
      note: 'Aydın Organize Sanayi Bölgesi (Umurlu)',
      timesForward: ['06:38', '08:36', '10:29', '13:57', '18:10', '19:42'],
      timesReturn:  ['07:20', '08:55', '12:26', '16:49', '18:33', '20:16']
    },
    {
      id: 'ayban-kosk',
      name: 'Köşk Gar',
      shortName: 'Köşk',
      district: 'Köşk',
      lat: 37.85167,
      lng: 28.05111,
      note: 'TCDD Köşk İstasyonu',
      timesForward: ['06:43*', '08:41*', '10:34*', '14:02*', '18:15*', '19:47*'],
      timesReturn:  ['07:13', '08:49', '12:20', '16:43', '18:27', '20:10']
    }
  ],

  getNextDeparture(times) {
    if (!Array.isArray(times) || times.length === 0) return null;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const raw of times) {
      const clean = raw.replace('*', '');
      const [h, m] = clean.split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
      const tMin = h * 60 + m;
      if (tMin >= nowMin) {
        return { time: raw, diffMin: tMin - nowMin, tomorrow: false };
      }
    }
    return { time: times[0], diffMin: null, tomorrow: true };
  }
};
