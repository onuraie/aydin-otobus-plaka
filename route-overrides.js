// ATOSİS v2 — Yeni Dörtyol Kavşağı Yerel Güzergâh Düzeltmeleri (10 Kasım 2026 sonrası)
// ASİS (AbysCoreApiv2) eski kapalı kavşak çizgisini döndürdüğü sürece, yalnızca
// Yeni Dörtyol çevresindeki sapma bölümünü gerçek cadde geometrisiyle (OSRM + önbellek) yamalar.
// ASİS kendi çizgisini güncellediğinde yama otomatik olarak devre dışı kalır.
(() => {
  const ENABLED_KEY = 'atosis_route_override_enabled_v1';
  const OSRM_CACHE_PREFIX = 'atosis_osrm_patch_v1_';

  // Doğrulanmış Efeler / Yeni Dörtyol Kavşağı düğüm koordinatları
  const PT = {
    YENI_DORTYOL: [37.83825, 27.84445],  // Adnan Menderes Blv. × İzmir–Denizli Blv. × Muğla Blv.
    BULVAR_KUZEY: [37.84680, 27.84420],  // Gençlik Cad. / Gar Park – Adnan Menderes Blv.
    BULVAR_ORTA:  [37.84250, 27.84440],  // Adnan Menderes Bulvarı orta kesim
    DENIZLI_BATI: [37.83840, 27.84850],  // Denizli Bulvarı (Eski Emniyet / Kırmızı Minareli Cami)
    TEKSTIL_PARK: [37.84260, 27.85480],  // Denizli Bulvarı / Tekstil Park batı girişi
    IZMIR_DOGU:   [37.83850, 27.84080],  // İzmir Bulvarı (Yeni Dörtyol batı çıkışı / Shell)
    IZMIR_BATI:   [37.83960, 27.83450],  // İzmir Bulvarı (Karayolu / Atatürk Devlet Hast. batısı)
    KADIN_DOGUM:  [37.84080, 27.83820],  // Eski Kadın Doğum / Atatürk Devlet Hast. kavşağı
    MUGLA_GUNEY:  [37.83010, 27.84440]   // Muğla Bulvarı / Çevre Bulvarı (Migros) kavşağı
  };

  // Ortak Yeni Dörtyol geçiş şablonları (Gidiş ve Dönüş yönleri otomatik algılanır)
  const CORRIDOR = {
    // Adnan Menderes Bulvarı <-> Yeni Dörtyol <-> Denizli Bulvarı (Tekstil Park)
    NORTH_EAST: {
      anchorA: PT.BULVAR_KUZEY,
      anchorB: PT.TEKSTIL_PARK,
      via: [PT.BULVAR_ORTA, PT.YENI_DORTYOL, PT.DENIZLI_BATI],
      summary: 'Bulvar – Yeni Dörtyol Kavşağı – Denizli Bulvarı'
    },
    // Adnan Menderes Bulvarı <-> Yeni Dörtyol <-> İzmir Bulvarı (Karayolu)
    NORTH_WEST: {
      anchorA: PT.BULVAR_KUZEY,
      anchorB: PT.IZMIR_BATI,
      via: [PT.BULVAR_ORTA, PT.YENI_DORTYOL, PT.IZMIR_DOGU],
      summary: 'Bulvar – Yeni Dörtyol Kavşağı – İzmir Bulvarı'
    },
    // Adnan Menderes Bulvarı <-> Yeni Dörtyol <-> Muğla Bulvarı (Otogar / Çine Yolu)
    NORTH_SOUTH: {
      anchorA: PT.BULVAR_KUZEY,
      anchorB: PT.MUGLA_GUNEY,
      via: [PT.BULVAR_ORTA, PT.YENI_DORTYOL],
      summary: 'Bulvar – Yeni Dörtyol Kavşağı – Muğla Bulvarı'
    },
    // Denizli Bulvarı (Tekstil Park) <-> Yeni Dörtyol <-> İzmir Bulvarı (Karayolu)
    EAST_WEST: {
      anchorA: PT.TEKSTIL_PARK,
      anchorB: PT.IZMIR_BATI,
      via: [PT.DENIZLI_BATI, PT.YENI_DORTYOL, PT.IZMIR_DOGU],
      summary: 'Denizli Bulvarı – Yeni Dörtyol Kavşağı – İzmir Bulvarı'
    },
    // Denizli Bulvarı (Tekstil Park) <-> Yeni Dörtyol <-> Muğla Bulvarı (Otogar)
    EAST_SOUTH: {
      anchorA: PT.TEKSTIL_PARK,
      anchorB: PT.MUGLA_GUNEY,
      via: [PT.DENIZLI_BATI, PT.YENI_DORTYOL],
      summary: 'Denizli Bulvarı – Yeni Dörtyol Kavşağı – Muğla Bulvarı / Otogar'
    },
    // Eski Kadın Doğum / Batı Gazi <-> Yeni Dörtyol <-> Muğla Bulvarı (Çeştepe / Tepecik)
    WEST_SOUTH: {
      anchorA: PT.KADIN_DOGUM,
      anchorB: PT.MUGLA_GUNEY,
      via: [PT.IZMIR_DOGU, PT.YENI_DORTYOL],
      summary: 'Eski Kadın Doğum – Yeni Dörtyol Kavşağı – Muğla Bulvarı'
    }
  };

  // Yeni Dörtyol Kavşağı açılışıyla (10.11.2026) güncellenen 19 hat
  const PATCHES = {
    '101': CORRIDOR.NORTH_EAST,
    '102': CORRIDOR.NORTH_SOUTH,
    '103': CORRIDOR.NORTH_WEST,
    '105': CORRIDOR.NORTH_WEST,
    '106': CORRIDOR.NORTH_SOUTH,
    '107': CORRIDOR.WEST_SOUTH,
    '109': CORRIDOR.EAST_WEST,
    '301': CORRIDOR.NORTH_EAST,
    '302': CORRIDOR.NORTH_EAST,
    '401': CORRIDOR.NORTH_WEST,
    '402': CORRIDOR.NORTH_WEST,
    '403': CORRIDOR.NORTH_WEST,
    '404': CORRIDOR.NORTH_WEST,
    '405': CORRIDOR.NORTH_WEST,
    '501': CORRIDOR.NORTH_SOUTH,
    '504': CORRIDOR.NORTH_SOUTH,
    '505': CORRIDOR.EAST_SOUTH,
    '602': CORRIDOR.EAST_SOUTH,
    '607': CORRIDOR.NORTH_WEST
  };

  const memoryCache = new Map();

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function isEnabled() {
    try {
      const val = localStorage.getItem(ENABLED_KEY);
      if (val === '0' || val === 'false') return false;
    } catch (_) {}
    return true;
  }

  function setEnabled(enabled) {
    try {
      localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
    } catch (_) {}
  }

  function getPatchInfo(code) {
    const key = String(code || '').trim();
    const p = PATCHES[key];
    return p ? { code: key, summary: p.summary } : null;
  }

  function findClosestVertex(pts, target) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = haversineMeters(pts[i][0], pts[i][1], target[0], target[1]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return { idx: bestIdx, dist: bestDist };
  }

  function segmentAlreadyPassesDortyol(pts, lo, hi) {
    let minD = Infinity;
    let segLen = 0;
    for (let i = lo; i <= hi; i++) {
      const d = haversineMeters(pts[i][0], pts[i][1], PT.YENI_DORTYOL[0], PT.YENI_DORTYOL[1]);
      if (d < minD) minD = d;
      if (i > lo) segLen += haversineMeters(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    }
    const direct = haversineMeters(pts[lo][0], pts[lo][1], pts[hi][0], pts[hi][1]);
    // ASİS çizgisi zaten Yeni Dörtyol merkezinin 110 m içinden geçiyorsa ve aşırı dolaşmıyorsa yama gerekmez
    return minD <= 110 && segLen <= Math.max(2600, direct * 2.2);
  }

  function cacheKeyForWaypoints(waypoints) {
    return waypoints.map(p => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|');
  }

  async function snapWaypointsViaOsrm(waypoints) {
    const key = cacheKeyForWaypoints(waypoints);
    if (memoryCache.has(key)) return { pts: memoryCache.get(key), snapped: true };

    try {
      const saved = localStorage.getItem(OSRM_CACHE_PREFIX + key);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          memoryCache.set(key, parsed);
          return { pts: parsed, snapped: true };
        }
      }
    } catch (_) {}

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { pts: waypoints, snapped: false };
    }

    const coordStr = waypoints.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;

    try {
      const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (timer) clearTimeout(timer);
      if (!resp.ok) return { pts: waypoints, snapped: false };
      const json = await resp.json();
      const route = json?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      // Güvenlik kontrolü: OSRM sapma üretip 6 km'den uzun dolambaç çizmesin
      if (!Array.isArray(coords) || coords.length < 2 || (route.distance && route.distance > 6500)) {
        return { pts: waypoints, snapped: false };
      }
      const latLngs = coords.map(c => [Number(c[1].toFixed(6)), Number(c[0].toFixed(6))]);
      memoryCache.set(key, latLngs);
      try {
        localStorage.setItem(OSRM_CACHE_PREFIX + key, JSON.stringify(latLngs));
      } catch (_) {}
      return { pts: latLngs, snapped: true };
    } catch (_) {
      if (timer) clearTimeout(timer);
      return { pts: waypoints, snapped: false };
    }
  }

  async function patchSingleLine(pts, patch) {
    if (!Array.isArray(pts) || pts.length < 4) return { pts, patched: false, snapped: false };

    const a = findClosestVertex(pts, patch.anchorA);
    const b = findClosestVertex(pts, patch.anchorB);

    // Her iki uç noktası da bu güzergâh çizgisine yeterince yakın olmalı (1.15 km)
    if (a.idx < 0 || b.idx < 0 || a.idx === b.idx || a.dist > 1150 || b.dist > 1150) {
      return { pts, patched: false, snapped: false };
    }

    const lo = Math.min(a.idx, b.idx);
    const hi = Math.max(a.idx, b.idx);
    if (hi - lo < 2) return { pts, patched: false, snapped: false };

    // ASİS ileride çizgiyi kendisi güncellerse yamayı otomatik atla
    if (segmentAlreadyPassesDortyol(pts, lo, hi)) {
      return { pts, patched: false, snapped: false, alreadyCurrent: true };
    }

    const isForward = a.idx < b.idx;
    const orderedVia = isForward ? patch.via : [...patch.via].reverse();
    const waypoints = [pts[lo], ...orderedVia, pts[hi]];

    const { pts: replacement, snapped } = await snapWaypointsViaOsrm(waypoints);
    const merged = [
      ...pts.slice(0, lo),
      ...replacement,
      ...pts.slice(hi + 1)
    ];
    return { pts: merged, patched: true, snapped };
  }

  async function patchLines(code, lines, forceApply = null) {
    const patch = PATCHES[String(code || '').trim()];
    const active = forceApply === null ? isEnabled() : Boolean(forceApply);

    if (!patch || !active || !Array.isArray(lines) || lines.length === 0) {
      return { lines, patched: false, snapped: false, hasPatch: Boolean(patch), summary: patch ? patch.summary : '' };
    }

    let anyPatched = false;
    let anySnapped = false;
    let alreadyCurrent = false;

    const outLines = await Promise.all(
      lines.map(async line => {
        const res = await patchSingleLine(line, patch);
        if (res.patched) anyPatched = true;
        if (res.snapped) anySnapped = true;
        if (res.alreadyCurrent) alreadyCurrent = true;
        return res.pts;
      })
    );

    return {
      lines: outLines,
      patched: anyPatched,
      snapped: anySnapped,
      alreadyCurrent,
      hasPatch: true,
      summary: patch.summary
    };
  }

  window.ATOSIS_ROUTE_OVERRIDES = {
    isEnabled,
    setEnabled,
    getPatchInfo,
    patchLines,
    PATCHED_CODES: Object.keys(PATCHES)
  };
})();
