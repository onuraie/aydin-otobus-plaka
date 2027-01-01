(() => {
  const STORAGE_KEY = 'atosis_worker_url';
  const cfg = window.ATOSIS_CONFIG || {
    WORKER_URL: '',
    REFRESH_INTERVAL_MS: 12000,
    MAP_CENTER: [37.8444, 27.8458],
    MAP_ZOOM: 13
  };

  const TYPE_DEFS = [
    { key: 'rail', label: '🚆 AYBAN Banliyö', dotClass: 'dot-rail', color: '#e11d48' },
    { key: '18', label: '18 m Körüklü', dotClass: 'dot-18', color: '#dc2626' },
    { key: '12', label: '12 m Solo', dotClass: 'dot-12', color: '#2563eb' },
    { key: '10', label: '10 m Otobüs', dotClass: 'dot-10', color: '#7c3aed' },
    { key: '8', label: '8.15 m Midibüs', dotClass: 'dot-8', color: '#0d9488' },
    { key: '5', label: 'Minibüs (5.85–6.6 m)', dotClass: 'dot-5', color: '#d97706' },
    { key: 'unknown', label: 'Kayıtsız', dotClass: 'dot-unknown', color: '#475569' }
  ];

  const appShell = document.querySelector('.app');
  const mapWrap = document.getElementById('mapWrap');
  const liveBanner = document.getElementById('liveBanner');
  const liveModeTitle = document.getElementById('liveModeTitle');
  const liveModeDesc = document.getElementById('liveModeDesc');
  const settingsToggleBtn = document.getElementById('settingsToggleBtn');
  const lineSelect = document.getElementById('lineSelect');
  const liveLineChips = document.getElementById('liveLineChips');
  const refreshLiveBtn = document.getElementById('refreshLiveBtn');
  const mapOfflineNotice = document.getElementById('mapOfflineNotice');
  const liveCountInfo = document.getElementById('liveCountInfo');
  const liveUpdatedInfo = document.getElementById('liveUpdatedInfo');
  const liveBusList = document.getElementById('liveBusList');

  // Filtreleme elemanları (normal görünüm)
  const liveTypeFilters = document.getElementById('liveTypeFilters');
  const liveBusSearch = document.getElementById('liveBusSearch');
  const liveModelFilter = document.getElementById('liveModelFilter');
  const liveYearFilter = document.getElementById('liveYearFilter');
  const liveFilterResetBtn = document.getElementById('liveFilterResetBtn');

  // Tam ekran harita & panel elemanları
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const fullscreenBtnIcon = document.getElementById('fullscreenBtnIcon');
  const fullscreenBtnText = document.getElementById('fullscreenBtnText');
  const trafficToggleBtn = document.getElementById('trafficToggleBtn');
  const fsRouteToggleBtn = document.getElementById('fsRouteToggleBtn');
  const fsActiveHatLabel = document.getElementById('fsActiveHatLabel');
  const fsFilterDot = document.getElementById('fsFilterDot');
  const fsRefreshBtn = document.getElementById('fsRefreshBtn');
  const fsRoutePanel = document.getElementById('fsRoutePanel');
  const fsRouteCloseBtn = document.getElementById('fsRouteCloseBtn');
  const fsRouteSearch = document.getElementById('fsRouteSearch');
  const fsRouteList = document.getElementById('fsRouteList');
  const fsCountBadge = document.getElementById('fsCountBadge');

  // Tam ekran filtre sekmesi elemanları
  const fsTabRoutes = document.getElementById('fsTabRoutes');
  const fsTabFilter = document.getElementById('fsTabFilter');
  const fsFilterCountBadge = document.getElementById('fsFilterCountBadge');
  const fsRoutesView = document.getElementById('fsRoutesView');
  const fsFilterView = document.getElementById('fsFilterView');
  const fsBusSearch = document.getElementById('fsBusSearch');
  const fsTypeFilters = document.getElementById('fsTypeFilters');
  const fsModelFilter = document.getElementById('fsModelFilter');
  const fsYearFilter = document.getElementById('fsYearFilter');
  const fsFilterResetBtn = document.getElementById('fsFilterResetBtn');

  let map = null;
  let markerLayer = null;
  let routeLayer = null;
  let trafficLayer = null;
  let baseLayerMap = null;
  let activeBaseLayer = null;
  let isTrafficOn = false;
  let trafficRefreshTimer = null;
  let isFullscreen = false;
  let pollTimer = null;
  let isLiveTabActive = false;
  let demoStep = 0;
  let drawnRouteKey = '';

  // Son alınan canlı araç verisi (client-side anlık filtreleme için)
  let lastRawVehicles = [];
  let lastIsDemo = false;
  let hasLoadedOnce = false;

  // Araç yön (heading) ve hat istikamet (Gidiş / Dönüş) takibi
  const vehicleMotion = new Map();
  const routeGeoCache = new Map(); // hatKodu -> from->to yönünde sıralı [lat, lng] dizisi

  function findRouteMeta(code) {
    if (typeof AYDIN_HATLARI === 'undefined' || !code) return null;
    const raw = String(code).trim();
    return AYDIN_HATLARI.find(r => r.code === raw) || null;
  }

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

  function calcBearing(lat1, lng1, lat2, lng2) {
    const toRad = d => (d * Math.PI) / 180;
    const toDeg = r => (r * 180) / Math.PI;
    const phi1 = toRad(lat1);
    const phi2 = toRad(lat2);
    const dLon = toRad(lng2 - lng1);
    const y = Math.sin(dLon) * Math.cos(phi2);
    const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function projectOntoPolyline(lat, lng, pts) {
    if (!Array.isArray(pts) || pts.length < 2) return null;
    const cosLat = Math.cos((lat * Math.PI) / 180);
    let best = null;
    let cum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segLen = haversineMeters(a[0], a[1], b[0], b[1]);
      if (segLen < 1) continue;
      const ax = a[1] * cosLat;
      const ay = a[0];
      const bx = b[1] * cosLat;
      const by = b[0];
      const px = lng * cosLat;
      const py = lat;
      const dx = bx - ax;
      const dy = by - ay;
      const denom = dx * dx + dy * dy;
      const t = denom === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / denom));
      const projLat = a[0] + t * (b[0] - a[0]);
      const projLng = a[1] + t * (b[1] - a[1]);
      const dist = haversineMeters(lat, lng, projLat, projLng);
      const s = cum + t * segLen;
      if (!best || dist < best.dist) {
        best = { dist, s, segBearing: calcBearing(a[0], a[1], b[0], b[1]) };
      }
      cum += segLen;
    }
    return best;
  }

  function cacheAlignedRoutePolyline(hatCode, lines) {
    if (!hatCode || !Array.isArray(lines) || lines.length === 0) return;
    const meta = findRouteMeta(hatCode);
    if (!meta || meta.ring || !Array.isArray(meta.corridor) || meta.corridor.length < 2) return;

    // En uzun kesintisiz polyline parçasını seç ve corridor (from -> to) yönüyle hizala
    let longest = lines[0];
    for (const part of lines) {
      if (Array.isArray(part) && part.length > longest.length) longest = part;
    }
    if (!Array.isArray(longest) || longest.length < 2) return;

    // Performans için çok yoğun çizgileri hafif seyrelt (~300 noktaya kadar)
    const step = Math.max(1, Math.floor(longest.length / 300));
    const sampled = [];
    for (let i = 0; i < longest.length; i += step) sampled.push(longest[i]);
    const lastPt = longest[longest.length - 1];
    if (sampled[sampled.length - 1] !== lastPt) sampled.push(lastPt);

    const corStart = meta.corridor[0];
    const corEnd = meta.corridor[meta.corridor.length - 1];
    const first = sampled[0];
    const last = sampled[sampled.length - 1];
    const scoreDirect = haversineMeters(first[0], first[1], corStart[0], corStart[1]) +
                        haversineMeters(last[0], last[1], corEnd[0], corEnd[1]);
    const scoreRev    = haversineMeters(first[0], first[1], corEnd[0], corEnd[1]) +
                        haversineMeters(last[0], last[1], corStart[0], corStart[1]);

    const aligned = scoreRev < scoreDirect ? [...sampled].reverse() : sampled;
    routeGeoCache.set(hatCode, aligned);

    // Bu hattaki araçların eski corridor mesafesini sıfırla (ölçek sıçraması olmasın)
    for (const rec of vehicleMotion.values()) {
      if (rec.hat === hatCode) {
        rec.routeS = null;
        rec.geoMode = 'asis';
      }
    }
  }

  function getRoutePolyline(hatCode) {
    if (routeGeoCache.has(hatCode)) return { pts: routeGeoCache.get(hatCode), mode: 'asis' };
    const meta = findRouteMeta(hatCode);
    if (meta && Array.isArray(meta.corridor) && meta.corridor.length >= 2) {
      return { pts: meta.corridor, mode: 'corridor' };
    }
    return null;
  }

  function getCompassInfo(deg) {
    if (!Number.isFinite(deg)) return null;
    const dirs = [
      { short: 'K', label: 'Kuzey' },
      { short: 'KD', label: 'Kuzeydoğu' },
      { short: 'D', label: 'Doğu' },
      { short: 'GD', label: 'Güneydoğu' },
      { short: 'G', label: 'Güney' },
      { short: 'GB', label: 'Güneybatı' },
      { short: 'B', label: 'Batı' },
      { short: 'KB', label: 'Kuzeybatı' }
    ];
    const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
    return dirs[idx];
  }

  function renderDirArrowSvg(deg, size = 11) {
    const angle = Math.round(((deg % 360) + 360) % 360);
    return `<svg class="bus-dir-arrow" viewBox="0 0 16 16" width="${size}" height="${size}" style="transform:rotate(${angle}deg)" aria-hidden="true"><path d="M8 1.5L13.2 13.5L8 10.6L2.8 13.5L8 1.5Z" fill="currentColor"/></svg>`;
  }

  function trackVehicleHeadings(vehicles) {
    const now = Date.now();
    vehicles.forEach(v => {
      const key = normText(v.plaka) || `${v.hat}-${v.lat.toFixed(4)}-${v.lng.toFixed(4)}`;
      const prev = vehicleMotion.get(key);
      const apiHeading = Number.isFinite(v.yonAci) ? ((v.yonAci % 360) + 360) % 360 : null;
      const routeMeta = findRouteMeta(v.hat);
      const polyInfo = routeMeta && !routeMeta.ring ? getRoutePolyline(routeMeta.code) : null;
      const proj = polyInfo ? projectOntoPolyline(v.lat, v.lng, polyInfo.pts) : null;

      let heading = null;
      let destDir = null;

      if (!prev) {
        heading = apiHeading;
        if (routeMeta?.ring) {
          destDir = 'ring';
        } else if (heading !== null && proj) {
          const dot = Math.cos(((heading - proj.segBearing) * Math.PI) / 180);
          if (dot >= 0.45) destDir = 'to';
          else if (dot <= -0.45) destDir = 'from';
        }
        vehicleMotion.set(key, {
          hat: v.hat,
          lat: v.lat,
          lng: v.lng,
          heading,
          destDir,
          routeS: proj ? proj.s : null,
          geoMode: polyInfo ? polyInfo.mode : '',
          oppCount: 0,
          updatedAt: now
        });
      } else {
        // Hat değiştiyse eski hattın istikametini sıfırla
        if (prev.hat !== v.hat) {
          prev.hat = v.hat;
          prev.destDir = routeMeta?.ring ? 'ring' : null;
          prev.routeS = proj ? proj.s : null;
          prev.geoMode = polyInfo ? polyInfo.mode : '';
          prev.oppCount = 0;
        }

        const dist = haversineMeters(prev.lat, prev.lng, v.lat, v.lng);
        if (dist >= 12 && dist < 5000) {
          heading = calcBearing(prev.lat, prev.lng, v.lat, v.lng);
          prev.lat = v.lat;
          prev.lng = v.lng;
          prev.heading = heading;
        } else if (dist >= 5000) {
          heading = apiHeading !== null ? apiHeading : prev.heading;
          prev.lat = v.lat;
          prev.lng = v.lng;
          prev.heading = heading;
          prev.routeS = proj ? proj.s : null;
        } else {
          heading = (apiHeading !== null && apiHeading !== 0) ? apiHeading : (prev.heading !== null ? prev.heading : apiHeading);
          prev.heading = heading;
        }

        if (routeMeta?.ring) {
          prev.destDir = 'ring';
        } else if (proj) {
          const sameGeoMode = prev.geoMode === (polyInfo ? polyInfo.mode : '');
          let candidate = null;

          // 1. Öncelik: Hat koridoru boyunca ilerleme (en güvenilir yöntem)
          if (sameGeoMode && prev.routeS !== null) {
            const ds = proj.s - prev.routeS;
            if (Math.abs(ds) >= 22 && Math.abs(ds) < 6000) {
              candidate = ds > 0 ? 'to' : 'from';
              if (!prev.destDir || prev.destDir === candidate) {
                prev.destDir = candidate;
                prev.oppCount = 0;
              } else {
                // Mevcut yönün tersine dönmek için net hareket (>= 45 m veya 2 ardışık okuma) iste
                prev.oppCount = (prev.oppCount || 0) + 1;
                if (Math.abs(ds) >= 45 || prev.oppCount >= 2) {
                  prev.destDir = candidate;
                  prev.oppCount = 0;
                }
              }
              prev.routeS = proj.s;
            }
          } else {
            prev.routeS = proj.s;
            prev.geoMode = polyInfo ? polyInfo.mode : '';
          }

          // 2. Öncelik: İlk harekette henüz istikamet yoksa pusula açısını yerel koridor açısıyla eşle
          if (!prev.destDir && heading !== null) {
            const dot = Math.cos(((heading - proj.segBearing) * Math.PI) / 180);
            if (dot >= 0.45) prev.destDir = 'to';
            else if (dot <= -0.45) prev.destDir = 'from';
          }
        }

        destDir = prev.destDir;
        prev.updatedAt = now;
      }

      v.heading = heading;
      v.destDir = destDir;
    });

    if (vehicleMotion.size > 350) {
      for (const [k, rec] of vehicleMotion.entries()) {
        if (now - rec.updatedAt > 1800000) vehicleMotion.delete(k);
      }
    }
  }

  // Aktif araç filtre durumu (normal & tam ekran senkronize)
  const filterState = {
    query: '',
    types: new Set(), // boş = tümü
    model: '',        // '' = tüm modeller
    year: ''          // '' = tüm yıllar, 'new' = 2024+, 'legacy' = 2017 ve öncesi, veya yıl sayısı
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normText(str) {
    if (window.ATOSIS && typeof window.ATOSIS.normalize === 'function') {
      return window.ATOSIS.normalize(str);
    }
    return String(str || '')
      .toLocaleUpperCase('tr-TR')
      .replace(/İ/g, 'I')
      .replace(/Ş/g, 'S')
      .replace(/Ğ/g, 'G')
      .replace(/Ü/g, 'U')
      .replace(/Ö/g, 'O')
      .replace(/Ç/g, 'C')
      .replace(/[^A-Z0-9]/g, '');
  }

  function getTypeKey(tip) {
    const t = String(tip || '').toLocaleLowerCase('tr-TR');
    if (t.includes('banliyö') || t.includes('ayban') || t.includes('tren')) return 'rail';
    if (t.includes('18 m') || t.includes('körüklü')) return '18';
    if (t.includes('12 m') || t.includes('solo')) return '12';
    if (t.includes('10 m')) return '10';
    if (t.includes('8.15') || t.includes('midibüs')) return '8';
    if (t.includes('5.85') || t.includes('6.6') || t.includes('minibüs')) return '5';
    return 'unknown';
  }

  function getActiveFilterCount() {
    let count = 0;
    if (filterState.query.trim()) count += 1;
    if (filterState.types.size > 0) count += 1;
    if (filterState.model) count += 1;
    if (filterState.year) count += 1;
    return count;
  }

  function hasActiveFilters() {
    return getActiveFilterCount() > 0;
  }

  function resetAllFilters() {
    filterState.query = '';
    filterState.types.clear();
    filterState.model = '';
    filterState.year = '';
    syncFilterInputs();
    applyFiltersAndRender(false);
  }

  function syncFilterInputs() {
    if (liveBusSearch && liveBusSearch.value !== filterState.query) liveBusSearch.value = filterState.query;
    if (fsBusSearch && fsBusSearch.value !== filterState.query) fsBusSearch.value = filterState.query;
    if (liveModelFilter && liveModelFilter.value !== filterState.model) liveModelFilter.value = filterState.model;
    if (fsModelFilter && fsModelFilter.value !== filterState.model) fsModelFilter.value = filterState.model;
    if (liveYearFilter && liveYearFilter.value !== filterState.year) liveYearFilter.value = filterState.year;
    if (fsYearFilter && fsYearFilter.value !== filterState.year) fsYearFilter.value = filterState.year;

    const activeCount = getActiveFilterCount();
    const active = activeCount > 0;
    if (liveFilterResetBtn) liveFilterResetBtn.hidden = !active;
    if (fsFilterResetBtn) fsFilterResetBtn.hidden = !active;
    if (fsFilterDot) fsFilterDot.hidden = !active;
    if (fsFilterCountBadge) {
      fsFilterCountBadge.hidden = !active;
      fsFilterCountBadge.textContent = String(activeCount);
    }
  }

  function populateRouteSelect() {
    if (!lineSelect || typeof AYDIN_HATLARI === 'undefined') return;
    const groups = new Map();
    AYDIN_HATLARI.forEach(r => {
      if (!groups.has(r.group)) groups.set(r.group, []);
      groups.get(r.group).push(r);
    });

    groups.forEach((items, groupName) => {
      const og = document.createElement('optgroup');
      og.label = groupName;
      items.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.code;
        opt.textContent = r.name;
        og.appendChild(opt);
      });
      lineSelect.appendChild(og);
    });
  }
  populateRouteSelect();
  if (window.ATOSIS_PREFS && lineSelect) {
    const defHat = window.ATOSIS_PREFS.get().defaultLiveHat;
    if (defHat && Array.from(lineSelect.options).some(o => o.value === defHat)) {
      lineSelect.value = defHat;
    }
  }

  function getHatDisplayLabel(code) {
    if (code === 'efeler') return 'Efeler (12 Hat)';
    if (code === 'all') return 'Tüm Aydın';
    if (code === 'AYBAN') return '🚆 AYBAN';
    if (typeof AYDIN_HATLARI !== 'undefined') {
      const found = AYDIN_HATLARI.find(r => r.code === code);
      if (found) return `Hat ${found.code}`;
    }
    return `Hat ${code}`;
  }

  function renderFsRouteList(filterQuery = '') {
    if (!fsRouteList) return;
    const q = filterQuery.trim().toLocaleLowerCase('tr-TR');
    const current = getSelectedHat();

    const parts = [];

    if (!q || 'tüm aydın 39 hat hepsi'.includes(q)) {
      parts.push(`
        <button type="button" class="fs-route-item${current === 'all' ? ' active' : ''}" data-fs-hat="all">
          <span class="fs-route-code">TÜM</span>
          <span class="fs-route-name">Tüm Aydın (39 Otobüs + AYBAN)</span>
        </button>
      `);
    }
    if (!q || 'efeler şehir içi 12 hat'.includes(q)) {
      parts.push(`
        <button type="button" class="fs-route-item${current === 'efeler' ? ' active' : ''}" data-fs-hat="efeler">
          <span class="fs-route-code">EFL</span>
          <span class="fs-route-name">Efeler Şehir İçi (101–112)</span>
        </button>
      `);
    }

    if (typeof AYDIN_HATLARI !== 'undefined') {
      const groups = new Map();
      AYDIN_HATLARI.forEach(r => {
        const hay = `${r.code} ${r.name} ${r.group}`.toLocaleLowerCase('tr-TR');
        if (q && !hay.includes(q)) return;
        if (!groups.has(r.group)) groups.set(r.group, []);
        groups.get(r.group).push(r);
      });

      groups.forEach((items, groupName) => {
        parts.push(`<div class="fs-route-group-label">${escapeHtml(groupName)}</div>`);
        items.forEach(r => {
          const shortName = r.name.replace(new RegExp(`^${r.code}[\\s-]*`), '');
          parts.push(`
            <button type="button" class="fs-route-item${current === r.code ? ' active' : ''}" data-fs-hat="${escapeHtml(r.code)}" title="${escapeHtml(r.name)}">
              <span class="fs-route-code">${escapeHtml(r.code)}</span>
              <span class="fs-route-name">${escapeHtml(shortName || r.name)}</span>
            </button>
          `);
        });
      });
    }

    if (parts.length === 0) {
      fsRouteList.innerHTML = `<div class="fs-route-group-label">Eşleşen hat bulunamadı</div>`;
      return;
    }

    fsRouteList.innerHTML = parts.join('');
    fsRouteList.querySelectorAll('[data-fs-hat]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectHat(btn.dataset.fsHat);
        if (window.innerWidth < 640 && fsRoutePanel) {
          fsRoutePanel.classList.remove('open');
          if (fsRouteToggleBtn) fsRouteToggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  function switchFsSubtab(tabName) {
    const isFilter = tabName === 'filter';
    if (fsTabRoutes) {
      fsTabRoutes.classList.toggle('active', !isFilter);
      fsTabRoutes.setAttribute('aria-selected', String(!isFilter));
    }
    if (fsTabFilter) {
      fsTabFilter.classList.toggle('active', isFilter);
      fsTabFilter.setAttribute('aria-selected', String(isFilter));
    }
    if (fsRoutesView) fsRoutesView.hidden = isFilter;
    if (fsFilterView) fsFilterView.hidden = !isFilter;
  }

  function selectHat(hatCode) {
    if (lineSelect) lineSelect.value = hatCode;
    syncActiveChip();
    if (fsActiveHatLabel) fsActiveHatLabel.textContent = getHatDisplayLabel(hatCode);
    renderFsRouteList(fsRouteSearch ? fsRouteSearch.value : '');
    drawnRouteKey = '';
    fetchAndRender(true);
  }

  const DEMO_FLEET = [
    {
      plaka: '09 DJ 638',
      hat: '101',
      hatAdi: '101 ŞEHİR HASTANESİ – MİMAR SİNAN – ASTİM – UMURLU',
      hiz: 34,
      path: [
        [37.8448, 27.8455], [37.8475, 27.8492], [37.8512, 27.8528],
        [37.8548, 27.8565], [37.8520, 27.8535], [37.8472, 27.8485]
      ]
    },
    {
      plaka: '09 DJ 639',
      hat: '104',
      hatAdi: '104 ADÜ – MİMAR SİNAN MAHALLESİ – ŞEHİR HASTANESİ',
      hiz: 28,
      path: [
        [37.8382, 27.8325], [37.8405, 27.8390], [37.8430, 27.8445],
        [37.8442, 27.8515], [37.8412, 27.8430], [37.8392, 27.8365]
      ]
    },
    {
      plaka: '09 DB 700',
      hat: '402',
      hatAdi: '402 ADÜ – GERMENCİK – ORTAKLAR',
      hiz: 41,
      path: [
        [37.8345, 27.8495], [37.8388, 27.8480], [37.8435, 27.8462],
        [37.8485, 27.8435], [37.8440, 27.8458], [37.8380, 27.8482]
      ]
    },
    {
      plaka: '09 DJ 485',
      hat: '103',
      hatAdi: '103 ADÜ – VETERİNER FAKÜLTESİ – ŞEHİR HASTANESİ',
      hiz: 26,
      path: [
        [37.8505, 27.8340], [37.8482, 27.8395], [37.8458, 27.8442],
        [37.8428, 27.8488], [37.8460, 27.8438], [37.8490, 27.8375]
      ]
    },
    {
      plaka: '09 DB 756',
      hat: '109',
      hatAdi: '109 ŞEHİR HASTANESİ – ILICABAŞI',
      hiz: 22,
      path: [
        [37.8415, 27.8565], [37.8432, 27.8520], [37.8448, 27.8475],
        [37.8462, 27.8425], [37.8445, 27.8480], [37.8425, 27.8535]
      ]
    },
    {
      plaka: '09 ABB 250',
      hat: '102',
      hatAdi: '102 MİMAR SİNAN – OTOGAR (ŞEHİR HASTANESİ / ATA MAH.)',
      hiz: 19,
      path: [
        [37.8490, 27.8480], [37.8465, 27.8468], [37.8438, 27.8455],
        [37.8410, 27.8440], [37.8440, 27.8456], [37.8470, 27.8472]
      ]
    },
    {
      plaka: 'DM 15401',
      hat: 'AYBAN',
      hatAdi: 'AYBAN İNCİRLİOVA – AYDIN GAR – KÖŞK BANLİYÖ HATTI',
      isRail: true,
      hiz: 68,
      path: [
        [37.85389, 27.72500], [37.84889, 27.78694], [37.84806, 27.84194],
        [37.84639, 27.85750], [37.84444, 27.88694], [37.85278, 27.95528],
        [37.85583, 27.98472], [37.85167, 28.05111], [37.85278, 27.95528],
        [37.84639, 27.85750], [37.84806, 27.84194], [37.84889, 27.78694]
      ]
    }
  ];

  function getWorkerUrl() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
    } catch (_) {}
    return (cfg.WORKER_URL || '').trim().replace(/\/+$/, '');
  }

  function getSelectedHat() {
    return lineSelect ? lineSelect.value : 'all';
  }

  function setBanner(type, title, desc) {
    liveBanner.className = `live-banner ${type}`;
    liveModeTitle.textContent = title;
    liveModeDesc.textContent = desc;
  }

  function buildTrafficLayer() {
    const ts = Math.floor(Date.now() / 120000);
    return L.tileLayer(
      `https://{s}.google.com/vt/lyrs=h,traffic&x={x}&y={y}&z={z}&hl=tr&_t=${ts}`,
      {
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        maxZoom: 20,
        opacity: 0.92,
        pane: 'trafficPane',
        attribution: 'Trafik &copy; Google'
      }
    );
  }

  function syncTrafficUi() {
    if (!trafficToggleBtn) return;
    trafficToggleBtn.classList.toggle('active-traffic', isTrafficOn);
    trafficToggleBtn.setAttribute('aria-pressed', String(isTrafficOn));
  }

  function setTrafficEnabled(enabled) {
    if (!map || !trafficLayer) return;
    isTrafficOn = Boolean(enabled);
    if (isTrafficOn) {
      if (!map.hasLayer(trafficLayer)) trafficLayer.addTo(map);
      if (!trafficRefreshTimer) {
        trafficRefreshTimer = setInterval(() => {
          if (isTrafficOn && trafficLayer && map.hasLayer(trafficLayer)) {
            const ts = Math.floor(Date.now() / 120000);
            trafficLayer.setUrl(`https://{s}.google.com/vt/lyrs=h,traffic&x={x}&y={y}&z={z}&hl=tr&_t=${ts}`);
          }
        }, 120000);
      }
    } else {
      if (map.hasLayer(trafficLayer)) map.removeLayer(trafficLayer);
      if (trafficRefreshTimer) {
        clearInterval(trafficRefreshTimer);
        trafficRefreshTimer = null;
      }
    }
    syncTrafficUi();
  }

  function initMap() {
    if (map) {
      setTimeout(() => map.invalidateSize(), 60);
      return true;
    }
    if (typeof window.L === 'undefined' || !navigator.onLine) {
      mapOfflineNotice.hidden = false;
      return false;
    }
    mapOfflineNotice.hidden = true;
    map = L.map('liveMap', {
      zoomControl: false,
      attributionControl: true
    }).setView(cfg.MAP_CENTER, cfg.MAP_ZOOM);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const trafficPane = map.createPane('trafficPane');
    trafficPane.style.zIndex = '250';
    trafficPane.style.pointerEvents = 'none';

    const googleStreet = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=tr',
      {
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        maxZoom: 20,
        attribution: 'Harita &copy; Google'
      }
    );

    const googleHybrid = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=tr',
      {
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        maxZoom: 20,
        attribution: 'Uydu &copy; Google'
      }
    );

    const osmLayer = L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap katkıcıları'
      }
    );

    const esriStreet = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri'
      }
    );

    trafficLayer = buildTrafficLayer();

    baseLayerMap = {
      google: googleStreet,
      hybrid: googleHybrid,
      osm: osmLayer,
      esri: esriStreet
    };
    const prefLayerKey = (window.ATOSIS_PREFS && window.ATOSIS_PREFS.get().defaultMapLayer) || 'google';
    activeBaseLayer = baseLayerMap[prefLayerKey] || googleStreet;
    activeBaseLayer.addTo(map);

    const mapEl = document.getElementById('liveMap');
    if (mapEl) mapEl.classList.toggle('is-satellite', prefLayerKey === 'hybrid');
    map.on('baselayerchange', (e) => {
      activeBaseLayer = e.layer;
      if (mapEl) mapEl.classList.toggle('is-satellite', e.name === 'Uydu (Hibrit)');
    });

    map.on('overlayadd', (e) => {
      if (e.layer === trafficLayer) {
        isTrafficOn = true;
        syncTrafficUi();
      }
    });

    map.on('overlayremove', (e) => {
      if (e.layer === trafficLayer) {
        isTrafficOn = false;
        syncTrafficUi();
      }
    });

    L.control.layers(
      {
        'Güncel Sokak (Google)': googleStreet,
        'Uydu (Hibrit)': googleHybrid,
        'OpenStreetMap (Güncel)': osmLayer,
        'Esri Sokak': esriStreet
      },
      {
        'Canlı Trafik': trafficLayer
      },
      { position: 'topright', collapsed: true }
    ).addTo(map);

    routeLayer = L.layerGroup().addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    if (window.ATOSIS_PREFS && window.ATOSIS_PREFS.get().defaultTrafficOn) {
      setTrafficEnabled(true);
    }
    setTimeout(() => map.invalidateSize(), 100);
    return true;
  }

  function applyFullscreenState(active) {
    isFullscreen = Boolean(active);
    if (mapWrap) mapWrap.classList.toggle('is-fullscreen', isFullscreen);
    document.body.classList.toggle('map-fs-lock', isFullscreen);

    if (fullscreenBtn) fullscreenBtn.setAttribute('aria-pressed', String(isFullscreen));
    if (fullscreenBtnIcon) fullscreenBtnIcon.textContent = isFullscreen ? '✕' : '⛶';
    if (fullscreenBtnText) fullscreenBtnText.textContent = isFullscreen ? 'Çıkış' : 'Tam Ekran';

    if (isFullscreen) {
      if (fsActiveHatLabel) fsActiveHatLabel.textContent = getHatDisplayLabel(getSelectedHat());
      renderFsRouteList(fsRouteSearch ? fsRouteSearch.value : '');
      if (fsRoutePanel) {
        fsRoutePanel.classList.add('open');
        if (fsRouteToggleBtn) fsRouteToggleBtn.setAttribute('aria-expanded', 'true');
      }
      syncFilterInputs();
    }

    if (map) {
      setTimeout(() => map.invalidateSize(), 80);
      setTimeout(() => map.invalidateSize(), 260);
    }
  }

  function enterFullscreen() {
    applyFullscreenState(true);
    if (mapWrap && mapWrap.requestFullscreen && !document.fullscreenElement) {
      mapWrap.requestFullscreen().catch(() => {});
    }
  }

  function exitFullscreen() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    applyFullscreenState(false);
  }

  function toggleFullscreen() {
    if (isFullscreen) exitFullscreen();
    else enterFullscreen();
  }

  function drawAybanStationsOnLiveMap(group) {
    if (!window.AYBAN_DATA || !Array.isArray(window.AYBAN_DATA.stations)) return;
    window.AYBAN_DATA.stations.forEach(st => {
      L.circleMarker([st.lat, st.lng], {
        radius: 5.5,
        color: '#ffffff',
        weight: 2,
        fillColor: '#e11d48',
        fillOpacity: 1
      })
        .bindTooltip(`🚆 ${st.shortName}`, { direction: 'top', offset: [0, -6] })
        .addTo(group);
    });
  }

  async function drawSelectedRoutePolyline(workerUrl, hat, shouldFit) {
    if (!routeLayer) return;
    const isSingleRoute = hat && hat !== 'efeler' && hat !== 'all';
    const isAyban = hat === 'AYBAN';
    const key = isSingleRoute && (workerUrl || isAyban) ? `${workerUrl || 'local'}|${hat}` : '';

    if (!key) {
      routeLayer.clearLayers();
      drawnRouteKey = '';
      return;
    }
    if (key === drawnRouteKey) return;

    routeLayer.clearLayers();
    drawnRouteKey = key;

    const lineColor = isAyban ? '#e11d48' : '#2563eb';
    const group = L.featureGroup();
    let hasLines = false;

    if (workerUrl) {
      try {
        const resp = await fetch(`${workerUrl}/route?hat=${encodeURIComponent(hat)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data.ok && Array.isArray(data.lines) && data.lines.length > 0) {
            cacheAlignedRoutePolyline(hat, data.lines);
            data.lines.forEach(pts => {
              L.polyline(pts, {
                color: lineColor,
                weight: isAyban ? 5 : 4,
                opacity: 0.85
              }).addTo(group);
            });
            hasLines = true;
          }
        }
      } catch (_) {}
    }

    if (isAyban && window.AYBAN_DATA) {
      if (!hasLines) {
        const fallbackPts = window.AYBAN_DATA.stations.map(s => [s.lat, s.lng]);
        L.polyline(fallbackPts, {
          color: '#e11d48',
          weight: 4.5,
          opacity: 0.8,
          dashArray: '8 5'
        }).addTo(group);
        hasLines = true;
      }
      drawAybanStationsOnLiveMap(group);
    }

    if (hasLines) {
      group.addTo(routeLayer);
      if (shouldFit && map) {
        const bounds = group.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: isAyban ? 13 : 15 });
        }
      }
    }
  }

  function normalizeLivePayload(payload) {
    let rawList = [];
    if (Array.isArray(payload)) {
      rawList = payload;
    } else if (payload && typeof payload === 'object') {
      rawList = payload.vehicles || payload.araclar || payload.data || payload.items || payload.result || [];
      if (!Array.isArray(rawList) && rawList && typeof rawList === 'object') {
        rawList = Object.values(rawList);
      }
    }

    return rawList.map(item => {
      const lat = Number(item.lat ?? item.latitude ?? item.enlem ?? item.Enlem ?? item.y);
      const lng = Number(item.lng ?? item.lon ?? item.longitude ?? item.boylam ?? item.Boylam ?? item.x);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;

      const plaka = String(
        item.plaka ?? item.plate ?? item.aracPlaka ?? item.licensePlate ?? item.Plaka ?? item.vehicleId ?? 'Bilinmiyor'
      ).trim();

      const hat = String(
        item.hat ?? item.line ?? item.hatKodu ?? item.route ?? item.Hatkodu ?? '-'
      ).trim();

      const hatAdi = String(item.hatAdi ?? '').trim();
      const editDate = String(item.editDate ?? item.EditDate ?? '').trim();
      const hizVal = item.hiz ?? item.speed ?? item.Hiz;
      const hiz = hizVal !== undefined && hizVal !== null && hizVal !== '' ? Math.round(Number(hizVal)) : null;

      const angleRaw = item.yonAci ?? item.heading ?? item.aci ?? item.Aci ?? item.angle ?? item.bearing ?? item.course;
      const angleNum = (angleRaw !== undefined && angleRaw !== null && angleRaw !== '')
        ? Number(String(angleRaw).replace(',', '.'))
        : NaN;
      const yonAci = Number.isFinite(angleNum) && angleNum >= 0 && angleNum <= 360 ? Math.round(angleNum) % 360 : null;
      const yon = String(item.yon ?? item.yonAdi ?? item.direction ?? '').trim();

      const isRail = Boolean(item.isRail) || hat.toUpperCase() === 'AYBAN';
      return { plaka, hat, hatAdi, lat, lng, hiz, editDate, yonAci, yon, isRail };
    }).filter(Boolean);
  }

  function enrichVehicle(liveItem) {
    const isRail = Boolean(liveItem.isRail) || String(liveItem.hat || '').toUpperCase() === 'AYBAN';
    const matched = !isRail && window.ATOSIS ? window.ATOSIS.findByPlate(liveItem.plaka) : null;
    const tip = isRail ? 'Banliyö Treni (AYBAN)' : (matched ? (matched.tip || matched.sinif) : 'Kayıtsız Araç');
    const color = isRail ? '#e11d48' : (window.ATOSIS ? window.ATOSIS.getTypeColor(tip) : '#475569');
    const modelKey = isRail ? 'AYBAN Banliyö Treni' : (matched ? `${matched.marka} ${matched.model}` : 'Kayıtsız Araç');
    const heading = Number.isFinite(liveItem.heading)
      ? liveItem.heading
      : (Number.isFinite(liveItem.yonAci) ? liveItem.yonAci : null);
    const compass = heading !== null ? getCompassInfo(heading) : null;

    const routeMeta = findRouteMeta(liveItem.hat);
    let destLabel = '';
    let destShort = '';
    if (liveItem.yon) {
      destLabel = liveItem.yon;
      destShort = liveItem.yon.length > 14 ? liveItem.yon.slice(0, 13) + '…' : liveItem.yon;
    } else if (routeMeta) {
      if (liveItem.destDir === 'ring' || routeMeta.ring) {
        destLabel = 'Şehir Hastanesi Ring';
        destShort = 'Ring';
      } else if (liveItem.destDir === 'to') {
        destLabel = `${routeMeta.to} yönü`;
        destShort = routeMeta.shortTo || routeMeta.to;
      } else if (liveItem.destDir === 'from') {
        destLabel = `${routeMeta.from} yönü`;
        destShort = routeMeta.shortFrom || routeMeta.from;
      }
    }

    return {
      ...liveItem,
      isRail,
      plaka: isRail ? (liveItem.plaka && liveItem.plaka !== 'Bilinmiyor' ? liveItem.plaka : 'AYBAN Treni') : (matched ? matched.plaka : liveItem.plaka),
      marka: isRail ? 'TCDD Taşımacılık' : (matched ? matched.marka : 'ATOSİS Kaydı Yok'),
      model: isRail ? 'AYBAN Banliyö Treni' : (matched ? matched.model : 'Plaka listede bulunamadı'),
      modelKey,
      yil: matched ? matched.yil : null,
      tip,
      typeKey: isRail ? 'rail' : getTypeKey(tip),
      color,
      heading,
      compass,
      destLabel,
      destShort,
      matched: Boolean(matched)
    };
  }

  function matchesBusFilters(v) {
    if (filterState.types.size > 0 && !filterState.types.has(v.typeKey)) {
      return false;
    }
    if (filterState.model && v.modelKey !== filterState.model) {
      return false;
    }
    if (filterState.year) {
      const y = Number(v.yil);
      if (filterState.year === 'new') {
        if (!y || y < 2024) return false;
      } else if (filterState.year === 'legacy') {
        if (!y || y > 2017) return false;
      } else if (filterState.year === 'unknown') {
        if (y) return false;
      } else if (String(v.yil || '') !== filterState.year) {
        return false;
      }
    }
    const q = normText(filterState.query.trim());
    if (q) {
      const hay = normText(`${v.plaka} ${v.marka} ${v.model} ${v.tip} ${v.hat} ${v.hatAdi} ${v.destLabel || ''} ${v.yil || ''}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function renderTypeFilterChipsInto(container, counts, totalCount) {
    if (!container) return;
    const isAllActive = filterState.types.size === 0;
    const parts = [
      `<button type="button" class="legend-chip${isAllActive ? ' active' : ''}" data-type-filter="all" aria-pressed="${isAllActive}">
         <span>Tümü</span>
         <span class="chip-count">${totalCount}</span>
       </button>`
    ];

    TYPE_DEFS.forEach(def => {
      const count = counts[def.key] || 0;
      const isSelected = filterState.types.has(def.key);
      if (def.key === 'unknown' && count === 0 && !isSelected) return;
      parts.push(
        `<button type="button" class="legend-chip${isSelected ? ' active' : ''}${count === 0 && !isSelected ? ' is-zero' : ''}" data-type-filter="${def.key}" aria-pressed="${isSelected}" style="--chip-color:${def.color}">
           <i class="dot ${def.dotClass}"></i>
           <span>${def.label}</span>
           <span class="chip-count">${count}</span>
         </button>`
      );
    });

    container.innerHTML = parts.join('');
    container.querySelectorAll('[data-type-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.typeFilter;
        if (key === 'all') {
          filterState.types.clear();
        } else if (filterState.types.has(key)) {
          filterState.types.delete(key);
        } else {
          filterState.types.add(key);
        }
        syncFilterInputs();
        applyFiltersAndRender(false);
      });
    });
  }

  function updateFilterControls(routeList) {
    const typeCounts = { rail: 0, '18': 0, '12': 0, '10': 0, '8': 0, '5': 0, unknown: 0 };
    const modelCounts = new Map();
    const yearCounts = new Map();
    let newCount = 0;
    let legacyCount = 0;
    let unknownYearCount = 0;

    routeList.forEach(v => {
      typeCounts[v.typeKey] = (typeCounts[v.typeKey] || 0) + 1;
      modelCounts.set(v.modelKey, (modelCounts.get(v.modelKey) || 0) + 1);
      if (v.yil) {
        const y = Number(v.yil);
        yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
        if (y >= 2024) newCount += 1;
        else if (y <= 2017) legacyCount += 1;
      } else {
        unknownYearCount += 1;
      }
    });

    renderTypeFilterChipsInto(liveTypeFilters, typeCounts, routeList.length);
    renderTypeFilterChipsInto(fsTypeFilters, typeCounts, routeList.length);

    // Model dropdown'larını güncelle (filoda bilinen tüm modeller + varsa kayıtsız)
    const fleetModels = (typeof ARACLAR !== 'undefined' && Array.isArray(ARACLAR))
      ? Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort((a, b) => a.localeCompare(b, 'tr'))
      : [];
    const allModels = ['AYBAN Banliyö Treni', ...fleetModels];
    if ((modelCounts.get('Kayıtsız Araç') || 0) > 0 || filterState.model === 'Kayıtsız Araç') {
      allModels.push('Kayıtsız Araç');
    }

    const modelOptionsHtml = [
      `<option value="">Tüm Modeller (${routeList.length})</option>`,
      ...allModels.map(m => {
        const c = modelCounts.get(m) || 0;
        const sel = filterState.model === m ? ' selected' : '';
        return `<option value="${escapeHtml(m)}"${sel}>${escapeHtml(m)} (${c})</option>`;
      })
    ].join('');

    [liveModelFilter, fsModelFilter].forEach(sel => {
      if (!sel) return;
      sel.innerHTML = modelOptionsHtml;
      sel.value = filterState.model;
    });

    // Yıl dropdown'larını güncelle
    const fleetYears = (typeof ARACLAR !== 'undefined' && Array.isArray(ARACLAR))
      ? Array.from(new Set(ARACLAR.map(v => v.yil).filter(Boolean).map(Number)))
      : [];
    const activeYears = Array.from(yearCounts.keys());
    const allYears = Array.from(new Set([...fleetYears, ...activeYears])).sort((a, b) => b - a);

    const yearOptionsHtml = [
      `<option value="">Tüm Yıllar (${routeList.length})</option>`,
      `<option value="new"${filterState.year === 'new' ? ' selected' : ''}>2024+ Yeni Alımlar (${newCount})</option>`,
      `<option value="legacy"${filterState.year === 'legacy' ? ' selected' : ''}>2017 ve Öncesi (${legacyCount})</option>`,
      ...(unknownYearCount > 0 || filterState.year === 'unknown'
        ? [`<option value="unknown"${filterState.year === 'unknown' ? ' selected' : ''}>Yıl Belirsiz / Kayıtsız (${unknownYearCount})</option>`]
        : []),
      ...allYears.map(y => {
        const c = yearCounts.get(y) || 0;
        const sel = filterState.year === String(y) ? ' selected' : '';
        return `<option value="${y}"${sel}>${y} (${c})</option>`;
      })
    ].join('');

    [liveYearFilter, fsYearFilter].forEach(sel => {
      if (!sel) return;
      sel.innerHTML = yearOptionsHtml;
      sel.value = filterState.year;
    });

    syncFilterInputs();
  }

  function applyFiltersAndRender(shouldFitMarkers = false) {
    renderVehicles(lastRawVehicles, lastIsDemo, shouldFitMarkers);
  }

  function renderVehicles(rawVehicles, isDemo, shouldFitMarkers = false) {
    const selectedHat = getSelectedHat();
    let routeList = rawVehicles.map(enrichVehicle);

    if (isDemo && selectedHat && selectedHat !== 'efeler' && selectedHat !== 'all') {
      routeList = routeList.filter(v => v.hat === selectedHat);
    }

    updateFilterControls(routeList);

    const filtered = hasActiveFilters();
    const list = filtered ? routeList.filter(matchesBusFilters) : routeList;

    if (markerLayer) {
      markerLayer.clearLayers();
      const bounds = [];

      list.forEach(v => {
        bounds.push([v.lat, v.lng]);
        const dirBadgeHtml = v.heading !== null
          ? `<span class="bus-dir-badge" title="Pusula: ${escapeHtml(v.compass.label)} (${Math.round(v.heading)}°)">${renderDirArrowSvg(v.heading, 11)}</span>`
          : '';
        const showDestTagsPref = !window.ATOSIS_PREFS || window.ATOSIS_PREFS.get().showDestTags !== false;
        const destTagHtml = (showDestTagsPref && v.destShort)
          ? `<div class="bus-dest-tag" title="${escapeHtml(v.destLabel)}">→ ${escapeHtml(v.destShort)}</div>`
          : '';
        const markerLineLabel = v.isRail ? '🚆 AYBAN' : escapeHtml(v.hat);
        const markerPlateLabel = v.isRail
          ? escapeHtml(v.plaka.replace(/^AYBAN\s*Treni$/i, 'Banliyö'))
          : escapeHtml(v.plaka.replace(/^09\s*/, ''));
        const icon = L.divIcon({
          className: 'bus-marker-wrap',
          html: `<div class="bus-marker-stack">
                   <div class="bus-marker${v.isRail ? ' is-rail' : ''}" style="background:${v.color}">
                     <span class="bus-marker-line">${markerLineLabel}</span>
                     <span>${markerPlateLabel}</span>
                     ${dirBadgeHtml}
                   </div>
                   ${destTagHtml}
                 </div>`,
          iconSize: [130, 44],
          iconAnchor: [65, 14]
        });

        const destPopupHtml = v.destLabel
          ? `<span class="dest-popup-pill">→ ${escapeHtml(v.destLabel)}</span>`
          : '<span class="dir-pending">Hareket bekleniyor...</span>';

        const compassPopupHtml = v.heading !== null
          ? `<span class="dir-inline">${renderDirArrowSvg(v.heading, 12)} ${escapeHtml(v.compass.label)} (${Math.round(v.heading)}°)</span>`
          : '<span class="dir-pending">Hareket bekleniyor...</span>';

        const popupHtml = `
          <div class="popup-card">
            <div class="popup-plate">${escapeHtml(v.plaka)}</div>
            <div class="popup-model">${escapeHtml(v.marka)} ${escapeHtml(v.model)}</div>
            <div class="popup-meta">
              <strong>Tip:</strong> ${escapeHtml(v.tip)}<br/>
              <strong>Hat:</strong> ${escapeHtml(v.hatAdi || v.hat)}<br/>
              <strong>İstikamet:</strong> ${destPopupHtml}<br/>
              <strong>Pusula:</strong> ${compassPopupHtml}${v.yil ? `<br/><strong>Yıl:</strong> ${escapeHtml(v.yil)}` : ''}${v.hiz !== null ? ` • <strong>Hız:</strong> ${escapeHtml(v.hiz)} km/s` : ''}${v.editDate ? `<br/><strong>GPS:</strong> ${escapeHtml(v.editDate)}` : ''}
            </div>
            ${(!v.isRail && v.plaka && v.plaka !== 'Bilinmiyor' && (v.matched || (window.ATOSIS_ADMIN && window.ATOSIS_ADMIN.isLoggedIn()))) ? `<button type="button" class="popup-btn" data-open-plate="${escapeHtml(v.plaka)}">${v.matched ? 'Plaka Sorguda Aç' : 'Plakayı ATOSİS\'e Ekle'}</button>` : ''}
          </div>
        `;

        const marker = L.marker([v.lat, v.lng], { icon }).addTo(markerLayer);
        marker.bindPopup(popupHtml);
        marker.on('popupopen', (e) => {
          const btn = e.popup.getElement()?.querySelector('[data-open-plate]');
          if (btn && window.ATOSIS) {
            btn.addEventListener('click', () => {
              if (isFullscreen) exitFullscreen();
              window.ATOSIS.openPlateInLookup(btn.dataset.openPlate);
            });
          }
        });
      });

      if (shouldFitMarkers && map && bounds.length > 0 && drawnRouteKey === '') {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }

    if (hasLoadedOnce) {
      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      liveUpdatedInfo.textContent = `Son güncelleme: ${nowStr}`;
    }

    const demoSuffix = isDemo ? ' (önizleme)' : '';
    if (filtered) {
      liveCountInfo.textContent = `${list.length} / ${routeList.length} aktif araç${demoSuffix} • filtreli`;
      if (fsCountBadge) fsCountBadge.textContent = `${list.length}/${routeList.length} araç`;
    } else {
      liveCountInfo.textContent = `${list.length} aktif araç${demoSuffix}`;
      if (fsCountBadge) fsCountBadge.textContent = `${list.length} araç`;
    }

    if (list.length === 0) {
      if (filtered && routeList.length > 0) {
        liveBusList.innerHTML = `
          <div class="card empty-state">
            Aktif filtrelere uyan araç bulunamadı.<br/>
            <button type="button" class="mini-btn empty-reset-btn" id="emptyResetFiltersBtn">Filtreleri Temizle (${routeList.length} aracı göster)</button>
          </div>
        `;
        const resetBtn = document.getElementById('emptyResetFiltersBtn');
        if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
      } else if (selectedHat === 'AYBAN' && window.AYBAN_DATA) {
        const fwdFirst = window.AYBAN_DATA.stations[0];
        const retFirst = window.AYBAN_DATA.stations[window.AYBAN_DATA.stations.length - 1];
        const nextFwd = window.AYBAN_DATA.getNextDeparture(fwdFirst.timesForward);
        const nextRet = window.AYBAN_DATA.getNextDeparture(retFirst.timesReturn);
        const fmtNext = (n) => n ? (n.tomorrow ? `Yarın ${n.time.replace('*', '')}` : `${n.time.replace('*', '')} (${n.diffMin} dk)`) : '-';
        liveBusList.innerHTML = `
          <div class="card empty-state ayban-empty-card">
            <strong>🚆 Şu an aktif GPS veren AYBAN treni görünmüyor.</strong>
            <div class="ayban-empty-times">
              <span><strong>İncirliova → Köşk:</strong> ${escapeHtml(fmtNext(nextFwd))}</span>
              <span><strong>Köşk → İncirliova:</strong> ${escapeHtml(fmtNext(nextRet))}</span>
            </div>
            <small>AYBAN trenleri yalnızca sefer saatlerinde canlı konum yayınlar. Tüm istasyon saatleri için <strong>Hatlar &amp; Duraklar</strong> sekmesine geçebilirsiniz.</small>
          </div>
        `;
      } else {
        liveBusList.innerHTML = `<div class="card empty-state">Bu hatta şu an aktif GPS veren araç görünmüyor.</div>`;
      }
      return;
    }

    liveBusList.innerHTML = list.map((v, i) => {
      const dirInline = v.heading !== null
        ? ` • <span class="dir-inline-chip" title="Pusula: ${escapeHtml(v.compass.label)} (${Math.round(v.heading)}°)">${renderDirArrowSvg(v.heading, 11)} ${escapeHtml(v.compass.short)}</span>`
        : '';
      const destListHtml = v.destLabel
        ? `<span class="dest-list-badge">→ ${escapeHtml(v.destLabel)}</span>`
        : '';
      const icoHtml = (window.ATOSIS && window.ATOSIS.getVehicleIconSvg)
        ? `<span class="live-item-ico" style="color:${v.color}">${window.ATOSIS.getVehicleIconSvg(v.tip, 14)}</span>`
        : '';
      return `
      <button type="button" class="list-item" style="--veh-color:${v.color}" data-live-idx="${i}">
        <div class="item-left">
          <span class="item-plate">${icoHtml}${escapeHtml(v.plaka)}</span>
          <span class="type-badge" style="background:${v.color}">${v.isRail ? "🚆 AYBAN" : "Hat " + escapeHtml(v.hat)} • ${escapeHtml(v.tip)}</span>
          ${destListHtml}
        </div>
        <div class="item-info">
          <div class="item-brand">${escapeHtml(v.marka)} ${escapeHtml(v.model)}</div>
          <div class="item-sub">${v.isRail ? 'Raylı Sistem' : (v.yil ? escapeHtml(v.yil) : 'Yeni/Diğer')}${v.hiz !== null ? ` • ${escapeHtml(v.hiz)} km/s` : ''}${dirInline}</div>
        </div>
      </button>
    `;
    }).join('');

    liveBusList.querySelectorAll('[data-live-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = list[Number(btn.dataset.liveIdx)];
        if (map && v) {
          map.flyTo([v.lat, v.lng], 15, { duration: 0.6 });
          if (!isFullscreen && document.documentElement.getAttribute('data-ui') !== 'desktop') window.scrollTo({ top: 72, behavior: 'smooth' });
        }
      });
    });
  }

  async function fetchAndRender(shouldFit = false) {
    if (!initMap()) return;
    const workerUrl = getWorkerUrl();
    const selectedHat = getSelectedHat();
    if (window.ATOSIS_POLARIS) {
      window.ATOSIS_POLARIS.updateLiveRoute(selectedHat);
    }

    if (!workerUrl) {
      if (selectedHat === 'AYBAN') {
        drawSelectedRoutePolyline('', 'AYBAN', shouldFit);
      } else {
        if (routeLayer) routeLayer.clearLayers();
        drawnRouteKey = '';
      }
      setBanner('demo', 'Önizleme Modu', 'Canlı GPS için köprü adresini Ayarlar üzerinden bağlayabilirsiniz.');
      const demoVehicles = DEMO_FLEET.map((bus, idx) => {
        const curIdx = (demoStep + idx) % bus.path.length;
        const nextIdx = (curIdx + 1) % bus.path.length;
        const pt = bus.path[curIdx];
        const nextPt = bus.path[nextIdx];
        const yonAci = Math.round(calcBearing(pt[0], pt[1], nextPt[0], nextPt[1]));
        return {
          plaka: bus.plaka,
          hat: bus.hat,
          hatAdi: bus.hatAdi,
          lat: pt[0],
          lng: pt[1],
          hiz: bus.hiz + ((demoStep + idx) % 5) - 2,
          yonAci,
          yon: '',
          isRail: Boolean(bus.isRail)
        };
      });
      demoStep += 1;
      trackVehicleHeadings(demoVehicles);
      lastRawVehicles = demoVehicles;
      lastIsDemo = true;
      hasLoadedOnce = true;
      renderVehicles(demoVehicles, true, shouldFit);
      return;
    }

    drawSelectedRoutePolyline(workerUrl, selectedHat, shouldFit);

    const endpoint = `${workerUrl}/vehicles?hat=${encodeURIComponent(selectedHat)}`;
    try {
      liveUpdatedInfo.textContent = 'Canlı veri çekiliyor...';
      const resp = await fetch(endpoint, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (json.ok === false) throw new Error(json.error || 'ASİS hatası');
      const vehicles = normalizeLivePayload(json);
      trackVehicleHeadings(vehicles);
      document.dispatchEvent(new CustomEvent('atosis:live-vehicles', { detail: { vehicles } }));
      setBanner('live', 'Canlı Bağlantı Aktif', 'Aydın Aykart / ASİS canlı GPS akışı');
      lastRawVehicles = vehicles;
      lastIsDemo = false;
      hasLoadedOnce = true;
      renderVehicles(vehicles, false, shouldFit);
    } catch (err) {
      setBanner('error', 'Canlı Veriye Ulaşılamadı', `Köprü yanıt vermedi (${err.message}). Ayarlardan test edin.`);
      liveUpdatedInfo.textContent = 'Bağlantı hatası';
    }
  }

  function syncActiveChip() {
    if (!liveLineChips) return;
    const cur = getSelectedHat();
    liveLineChips.querySelectorAll('[data-hat]').forEach(btn => {
      btn.classList.toggle('active-chip', btn.dataset.hat === cur);
    });
  }

  function startPolling(skipInitialFetch = false) {
    stopPolling();
    if (!skipInitialFetch) fetchAndRender(true);
    const interval = window.ATOSIS_PREFS
      ? Number(window.ATOSIS_PREFS.get().refreshIntervalMs)
      : (cfg.REFRESH_INTERVAL_MS || 12000);
    if (interval > 0) {
      pollTimer = setInterval(() => {
        if (isLiveTabActive) fetchAndRender(false);
      }, interval);
    }
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  syncActiveChip();
  if (fsActiveHatLabel) fsActiveHatLabel.textContent = getHatDisplayLabel(getSelectedHat());
  // Başlangıçta boş tip filtrelerini ve model/yıl listelerini doldur
  updateFilterControls([]);

  // Filtre olay dinleyicileri (normal & tam ekran senkronize)
  [liveBusSearch, fsBusSearch].forEach(el => {
    if (!el) return;
    el.addEventListener('input', () => {
      filterState.query = el.value;
      syncFilterInputs();
      applyFiltersAndRender(false);
    });
  });

  [liveModelFilter, fsModelFilter].forEach(el => {
    if (!el) return;
    el.addEventListener('change', () => {
      filterState.model = el.value;
      syncFilterInputs();
      applyFiltersAndRender(false);
    });
  });

  [liveYearFilter, fsYearFilter].forEach(el => {
    if (!el) return;
    el.addEventListener('change', () => {
      filterState.year = el.value;
      syncFilterInputs();
      applyFiltersAndRender(false);
    });
  });

  [liveFilterResetBtn, fsFilterResetBtn].forEach(el => {
    if (!el) return;
    el.addEventListener('click', resetAllFilters);
  });

  if (fsTabRoutes) fsTabRoutes.addEventListener('click', () => switchFsSubtab('routes'));
  if (fsTabFilter) fsTabFilter.addEventListener('click', () => switchFsSubtab('filter'));

  if (settingsToggleBtn) {
    settingsToggleBtn.addEventListener('click', () => {
      if (window.ATOSIS_PREFS) window.ATOSIS_PREFS.openSettingsModal(true);
    });
  }

  function setWorkerUrlValue(rawVal) {
    const val = String(rawVal || '').trim().replace(/\/+$/, '');
    try {
      if (val) localStorage.setItem(STORAGE_KEY, val);
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    drawnRouteKey = '';
    if (isLiveTabActive || hasLoadedOnce) fetchAndRender(true);
  }

  async function testWorkerUrlValue(rawVal) {
    const val = String(rawVal || getWorkerUrl()).trim().replace(/\/+$/, '');
    if (!val) return { ok: false, message: 'Önce bir köprü adresi yazın.' };
    try {
      const r = await fetch(`${val}/health?test=1`, { cache: 'no-store' });
      const j = await r.json();
      if (j.ok && j.tokenOk) {
        return { ok: true, message: `✓ Başarılı! ASİS token alındı (${j.routeCount || 39} hat hazır).` };
      }
      return { ok: false, message: `Hata: ${j.error || 'Token alınamadı'}` };
    } catch (err) {
      return { ok: false, message: `Erişim hatası: ${err.message}` };
    }
  }

  document.addEventListener('atosis:prefs-changed', (e) => {
    const detail = e.detail || {};
    const p = detail.prefs || {};
    const keys = detail.changedKeys || [];
    if (keys.includes('showDestTags') && hasLoadedOnce) {
      applyFiltersAndRender(false);
    }
    if (keys.includes('refreshIntervalMs') && isLiveTabActive) {
      startPolling(true);
    }
    if (keys.includes('defaultMapLayer') && map && baseLayerMap && baseLayerMap[p.defaultMapLayer]) {
      const target = baseLayerMap[p.defaultMapLayer];
      if (activeBaseLayer && activeBaseLayer !== target && map.hasLayer(activeBaseLayer)) {
        map.removeLayer(activeBaseLayer);
      }
      if (!map.hasLayer(target)) target.addTo(map);
      activeBaseLayer = target;
      const mapEl = document.getElementById('liveMap');
      if (mapEl) mapEl.classList.toggle('is-satellite', p.defaultMapLayer === 'hybrid');
    }
    if (keys.includes('defaultTrafficOn') && map && trafficLayer) {
      setTrafficEnabled(Boolean(p.defaultTrafficOn));
    }
  });

  window.ATOSIS_LIVE = {
    getWorkerUrl,
    setWorkerUrl: setWorkerUrlValue,
    resetWorkerUrl: () => setWorkerUrlValue(''),
    testWorkerUrl: testWorkerUrlValue,
    refreshNow: () => fetchAndRender(false)
  };

  if (lineSelect) {
    lineSelect.addEventListener('change', () => {
      selectHat(lineSelect.value);
    });
  }

  if (liveLineChips) {
    liveLineChips.querySelectorAll('[data-hat]').forEach(btn => {
      btn.addEventListener('click', () => selectHat(btn.dataset.hat));
    });
  }

  if (refreshLiveBtn) refreshLiveBtn.addEventListener('click', () => fetchAndRender(false));
  if (fsRefreshBtn) fsRefreshBtn.addEventListener('click', () => fetchAndRender(false));

  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', () => toggleFullscreen());
  }

  if (trafficToggleBtn) {
    trafficToggleBtn.addEventListener('click', () => {
      if (!initMap()) return;
      setTrafficEnabled(!isTrafficOn);
    });
  }

  if (fsRouteToggleBtn && fsRoutePanel) {
    fsRouteToggleBtn.addEventListener('click', () => {
      const willOpen = !fsRoutePanel.classList.contains('open');
      fsRoutePanel.classList.toggle('open', willOpen);
      fsRouteToggleBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) renderFsRouteList(fsRouteSearch ? fsRouteSearch.value : '');
    });
  }

  if (fsRouteCloseBtn && fsRoutePanel) {
    fsRouteCloseBtn.addEventListener('click', () => {
      fsRoutePanel.classList.remove('open');
      if (fsRouteToggleBtn) fsRouteToggleBtn.setAttribute('aria-expanded', 'false');
    });
  }

  if (fsRouteSearch) {
    fsRouteSearch.addEventListener('input', () => {
      renderFsRouteList(fsRouteSearch.value);
    });
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && isFullscreen) {
      applyFullscreenState(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isFullscreen) {
      exitFullscreen();
    }
  });

  document.addEventListener('atosis:tab-live', () => {
    isLiveTabActive = true;
    if (appShell) appShell.classList.add('is-live-view');
    startPolling();
    setTimeout(() => { if (map) map.invalidateSize(); }, 220);
  });

  document.addEventListener('atosis:tab-lookup', () => {
    isLiveTabActive = false;
    if (isFullscreen) exitFullscreen();
    if (appShell) appShell.classList.remove('is-live-view');
    stopPolling();
  });

  document.addEventListener('atosis:tab-routes', () => {
    isLiveTabActive = false;
    if (isFullscreen) exitFullscreen();
    if (appShell) appShell.classList.remove('is-live-view');
    stopPolling();
  });

  document.addEventListener('atosis:tab-daily', () => {
    isLiveTabActive = false;
    if (isFullscreen) exitFullscreen();
    if (appShell) appShell.classList.remove('is-live-view');
    stopPolling();
  });

  document.addEventListener('atosis:fleet-updated', () => {
    if (hasLoadedOnce) applyFiltersAndRender(false);
    else updateFilterControls([]);
  });

  document.addEventListener('atosis:admin-changed', () => {
    if (hasLoadedOnce) applyFiltersAndRender(false);
  });

  document.addEventListener('atosis:layout-changed', () => {
    if (map && isLiveTabActive) {
      setTimeout(() => map.invalidateSize(), 120);
      setTimeout(() => map.invalidateSize(), 300);
    }
  });

  window.addEventListener('online', () => {
    if (isLiveTabActive) fetchAndRender(false);
  });
})();
