(() => {
  const STORAGE_KEY = 'atosis_worker_url';
  const cfg = window.ATOSIS_CONFIG || {
    WORKER_URL: '',
    REFRESH_INTERVAL_MS: 12000,
    MAP_CENTER: [37.8444, 27.8458],
    MAP_ZOOM: 13
  };

  const appShell = document.querySelector('.app');
  const mapWrap = document.getElementById('mapWrap');
  const liveBanner = document.getElementById('liveBanner');
  const liveModeTitle = document.getElementById('liveModeTitle');
  const liveModeDesc = document.getElementById('liveModeDesc');
  const settingsToggleBtn = document.getElementById('settingsToggleBtn');
  const workerSettings = document.getElementById('workerSettings');
  const workerUrlInput = document.getElementById('workerUrlInput');
  const saveWorkerBtn = document.getElementById('saveWorkerBtn');
  const testWorkerBtn = document.getElementById('testWorkerBtn');
  const resetWorkerBtn = document.getElementById('resetWorkerBtn');
  const workerSaveMsg = document.getElementById('workerSaveMsg');
  const lineSelect = document.getElementById('lineSelect');
  const liveLineChips = document.getElementById('liveLineChips');
  const refreshLiveBtn = document.getElementById('refreshLiveBtn');
  const mapOfflineNotice = document.getElementById('mapOfflineNotice');
  const liveCountInfo = document.getElementById('liveCountInfo');
  const liveUpdatedInfo = document.getElementById('liveUpdatedInfo');
  const liveBusList = document.getElementById('liveBusList');

  // Yeni harita araçları (Tam ekran + Hat listesi overlay + Canlı Trafik)
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const fullscreenBtnIcon = document.getElementById('fullscreenBtnIcon');
  const fullscreenBtnText = document.getElementById('fullscreenBtnText');
  const trafficToggleBtn = document.getElementById('trafficToggleBtn');
  const fsRouteToggleBtn = document.getElementById('fsRouteToggleBtn');
  const fsActiveHatLabel = document.getElementById('fsActiveHatLabel');
  const fsRefreshBtn = document.getElementById('fsRefreshBtn');
  const fsRoutePanel = document.getElementById('fsRoutePanel');
  const fsRouteCloseBtn = document.getElementById('fsRouteCloseBtn');
  const fsRouteSearch = document.getElementById('fsRouteSearch');
  const fsRouteList = document.getElementById('fsRouteList');
  const fsCountBadge = document.getElementById('fsCountBadge');

  let map = null;
  let markerLayer = null;
  let routeLayer = null;
  let trafficLayer = null;
  let isTrafficOn = false;
  let trafficRefreshTimer = null;
  let isFullscreen = false;
  let pollTimer = null;
  let isLiveTabActive = false;
  let demoStep = 0;
  let drawnRouteKey = '';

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

  function getHatDisplayLabel(code) {
    if (code === 'efeler') return 'Efeler (12 Hat)';
    if (code === 'all') return 'Tüm Aydın (39 Hat)';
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

    // Hızlı genel seçimler
    if (!q || 'efeler şehir içi 12 hat'.includes(q)) {
      parts.push(`
        <button type="button" class="fs-route-item${current === 'efeler' ? ' active' : ''}" data-fs-hat="efeler">
          <span class="fs-route-code">EFL</span>
          <span class="fs-route-name">Efeler Şehir İçi (101–112)</span>
        </button>
      `);
    }
    if (!q || 'tüm aydın 39 hat hepsi'.includes(q)) {
      parts.push(`
        <button type="button" class="fs-route-item${current === 'all' ? ' active' : ''}" data-fs-hat="all">
          <span class="fs-route-code">TÜM</span>
          <span class="fs-route-name">Tüm Aydın (39 Hat)</span>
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
        parts.push(`<div class="fs-route-group-label">${groupName}</div>`);
        items.forEach(r => {
          const shortName = r.name.replace(new RegExp(`^${r.code}[\\s-]*`), '');
          parts.push(`
            <button type="button" class="fs-route-item${current === r.code ? ' active' : ''}" data-fs-hat="${r.code}" title="${r.name}">
              <span class="fs-route-code">${r.code}</span>
              <span class="fs-route-name">${shortName || r.name}</span>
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
      hatAdi: '101 MİMAR SİNAN MAHALLESİ-ASTİM-UMURLU',
      hiz: 34,
      path: [
        [37.8448, 27.8455], [37.8475, 27.8492], [37.8512, 27.8528],
        [37.8548, 27.8565], [37.8520, 27.8535], [37.8472, 27.8485]
      ]
    },
    {
      plaka: '09 DJ 639',
      hat: '104',
      hatAdi: '104 ADÜ-MİMAR SİNAN MAHALLESİ',
      hiz: 28,
      path: [
        [37.8382, 27.8325], [37.8405, 27.8390], [37.8430, 27.8445],
        [37.8442, 27.8515], [37.8412, 27.8430], [37.8392, 27.8365]
      ]
    },
    {
      plaka: '09 DB 700',
      hat: '402',
      hatAdi: '402 ADÜ-GERMENCİK-ORTAKLAR',
      hiz: 41,
      path: [
        [37.8345, 27.8495], [37.8388, 27.8480], [37.8435, 27.8462],
        [37.8485, 27.8435], [37.8440, 27.8458], [37.8380, 27.8482]
      ]
    },
    {
      plaka: '09 DJ 485',
      hat: '108',
      hatAdi: '108-ADÜ-KENT MEYDANI',
      hiz: 26,
      path: [
        [37.8505, 27.8340], [37.8482, 27.8395], [37.8458, 27.8442],
        [37.8428, 27.8488], [37.8460, 27.8438], [37.8490, 27.8375]
      ]
    },
    {
      plaka: '09 DB 756',
      hat: '109',
      hatAdi: '109-Yeni Şehir Hastanesi – Kuzey Karayolu – Ilıcabaşı Hattı',
      hiz: 22,
      path: [
        [37.8415, 27.8565], [37.8432, 27.8520], [37.8448, 27.8475],
        [37.8462, 27.8425], [37.8445, 27.8480], [37.8425, 27.8535]
      ]
    },
    {
      plaka: '09 ABB 250',
      hat: '102',
      hatAdi: '102 MİMAR SİNAN MAHALLESİ-OTOGAR',
      hiz: 19,
      path: [
        [37.8490, 27.8480], [37.8465, 27.8468], [37.8438, 27.8455],
        [37.8410, 27.8440], [37.8440, 27.8456], [37.8470, 27.8472]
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
    return lineSelect ? lineSelect.value : 'efeler';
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

    // Koyu temada ters renk filtresinden etkilenmeyen özel canlı trafik katmanı düzlemi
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

    googleStreet.addTo(map);

    const mapEl = document.getElementById('liveMap');
    map.on('baselayerchange', (e) => {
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
    }

    if (map) {
      setTimeout(() => map.invalidateSize(), 80);
      setTimeout(() => map.invalidateSize(), 260);
    }
  }

  function enterFullscreen() {
    applyFullscreenState(true);
    if (mapWrap && mapWrap.requestFullscreen && !document.fullscreenElement) {
      mapWrap.requestFullscreen().catch(() => {
        // iOS Safari vb. ortamlarda CSS tam ekran sorunsuz çalışmaya devam eder
      });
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

  async function drawSelectedRoutePolyline(workerUrl, hat, shouldFit) {
    if (!routeLayer) return;
    const isSingleRoute = hat && hat !== 'efeler' && hat !== 'all';
    const key = isSingleRoute && workerUrl ? `${workerUrl}|${hat}` : '';

    if (!key) {
      routeLayer.clearLayers();
      drawnRouteKey = '';
      return;
    }
    if (key === drawnRouteKey) return;

    routeLayer.clearLayers();
    drawnRouteKey = key;

    try {
      const resp = await fetch(`${workerUrl}/route?hat=${encodeURIComponent(hat)}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data.ok || !Array.isArray(data.lines) || data.lines.length === 0) return;

      const group = L.featureGroup();
      data.lines.forEach(pts => {
        L.polyline(pts, {
          color: '#2563eb',
          weight: 4,
          opacity: 0.82
        }).addTo(group);
      });
      group.addTo(routeLayer);

      if (shouldFit && map) {
        const bounds = group.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
        }
      }
    } catch (_) {
      // Güzergâh çizilemezse araç gösterimini engelleme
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

      return { plaka, hat, hatAdi, lat, lng, hiz, editDate };
    }).filter(Boolean);
  }

  function enrichVehicle(liveItem) {
    const matched = window.ATOSIS ? window.ATOSIS.findByPlate(liveItem.plaka) : null;
    const tip = matched ? (matched.tip || matched.sinif) : 'Kayıtsız Araç';
    const color = window.ATOSIS ? window.ATOSIS.getTypeColor(tip) : '#475569';
    return {
      ...liveItem,
      plaka: matched ? matched.plaka : liveItem.plaka,
      marka: matched ? matched.marka : 'ATOSİS Kaydı Yok',
      model: matched ? matched.model : 'Plaka listede bulunamadı',
      yil: matched ? matched.yil : null,
      tip,
      color,
      matched: Boolean(matched)
    };
  }

  function renderVehicles(rawVehicles, isDemo, shouldFitMarkers = false) {
    const selectedHat = getSelectedHat();
    let list = rawVehicles.map(enrichVehicle);

    if (isDemo && selectedHat && selectedHat !== 'efeler' && selectedHat !== 'all') {
      list = list.filter(v => v.hat === selectedHat);
    }

    if (markerLayer) {
      markerLayer.clearLayers();
      const bounds = [];

      list.forEach(v => {
        bounds.push([v.lat, v.lng]);
        const icon = L.divIcon({
          className: 'bus-marker-wrap',
          html: `<div class="bus-marker" style="background:${v.color}">
                   <span class="bus-marker-line">${v.hat}</span>
                   <span>${v.plaka.replace(/^09\s*/, '')}</span>
                 </div>`,
          iconSize: [100, 28],
          iconAnchor: [50, 14]
        });

        const popupHtml = `
          <div class="popup-card">
            <div class="popup-plate">${v.plaka}</div>
            <div class="popup-model">${v.marka} ${v.model}</div>
            <div class="popup-meta">
              <strong>Tip:</strong> ${v.tip}<br/>
              <strong>Hat:</strong> ${v.hatAdi || v.hat}${v.yil ? `<br/><strong>Yıl:</strong> ${v.yil}` : ''}${v.hiz !== null ? ` • <strong>Hız:</strong> ${v.hiz} km/s` : ''}${v.editDate ? `<br/><strong>GPS:</strong> ${v.editDate}` : ''}
            </div>
            ${v.matched ? `<button type="button" class="popup-btn" data-open-plate="${v.plaka}">Plaka Sorguda Aç</button>` : ''}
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

    const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    liveCountInfo.textContent = `${list.length} aktif araç${isDemo ? ' (önizleme)' : ''}`;
    liveUpdatedInfo.textContent = `Son güncelleme: ${nowStr}`;
    if (fsCountBadge) fsCountBadge.textContent = `${list.length} araç`;

    if (list.length === 0) {
      liveBusList.innerHTML = `<div class="card empty-state">Bu hatta şu an aktif GPS veren araç görünmüyor.</div>`;
      return;
    }

    liveBusList.innerHTML = list.map((v, i) => `
      <button type="button" class="list-item" data-live-idx="${i}">
        <div class="item-left">
          <span class="item-plate">${v.plaka}</span>
          <span class="type-badge" style="background:${v.color}">Hat ${v.hat} • ${v.tip}</span>
        </div>
        <div class="item-info">
          <div class="item-brand">${v.marka} ${v.model}</div>
          <div class="item-sub">${v.yil ? v.yil : 'Yeni/Diğer'}${v.hiz !== null ? ` • ${v.hiz} km/s` : ''}</div>
        </div>
      </button>
    `).join('');

    liveBusList.querySelectorAll('[data-live-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = list[Number(btn.dataset.liveIdx)];
        if (map && v) {
          map.flyTo([v.lat, v.lng], 15, { duration: 0.6 });
          if (!isFullscreen) window.scrollTo({ top: 140, behavior: 'smooth' });
        }
      });
    });
  }

  async function fetchAndRender(shouldFit = false) {
    if (!initMap()) return;
    const workerUrl = getWorkerUrl();
    const selectedHat = getSelectedHat();

    if (!workerUrl) {
      if (routeLayer) routeLayer.clearLayers();
      drawnRouteKey = '';
      setBanner('demo', 'Önizleme Modu', 'Canlı GPS için köprü adresini Ayarlar üzerinden bağlayabilirsiniz.');
      const demoVehicles = DEMO_FLEET.map((bus, idx) => {
        const pt = bus.path[(demoStep + idx) % bus.path.length];
        return {
          plaka: bus.plaka,
          hat: bus.hat,
          hatAdi: bus.hatAdi,
          lat: pt[0],
          lng: pt[1],
          hiz: bus.hiz + ((demoStep + idx) % 5) - 2
        };
      });
      demoStep += 1;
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
      setBanner('live', 'Canlı Bağlantı Aktif', 'Aydın Aykart / ASİS canlı GPS akışı');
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

  function startPolling() {
    stopPolling();
    fetchAndRender(true);
    pollTimer = setInterval(() => {
      if (isLiveTabActive) fetchAndRender(false);
    }, cfg.REFRESH_INTERVAL_MS || 12000);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  settingsToggleBtn.addEventListener('click', () => {
    workerSettings.classList.toggle('open');
    workerUrlInput.value = getWorkerUrl();
    workerSaveMsg.textContent = '';
  });

  saveWorkerBtn.addEventListener('click', () => {
    const val = workerUrlInput.value.trim().replace(/\/+$/, '');
    try {
      if (val) localStorage.setItem(STORAGE_KEY, val);
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    workerSaveMsg.textContent = val ? 'Kaydedildi, bağlanıyor...' : 'Varsayılan adrese dönüldü.';
    drawnRouteKey = '';
    fetchAndRender(true);
  });

  if (testWorkerBtn) {
    testWorkerBtn.addEventListener('click', async () => {
      const val = (workerUrlInput.value.trim() || getWorkerUrl()).replace(/\/+$/, '');
      if (!val) {
        workerSaveMsg.textContent = 'Önce bir köprü adresi yazın.';
        return;
      }
      workerSaveMsg.textContent = 'ASİS token test ediliyor...';
      try {
        const r = await fetch(`${val}/health?test=1`, { cache: 'no-store' });
        const j = await r.json();
        if (j.ok && j.tokenOk) {
          workerSaveMsg.textContent = `Başarılı! ASİS token alındı (${j.routeCount || 39} hat hazır).`;
        } else {
          workerSaveMsg.textContent = `Hata: ${j.error || 'Token alınamadı'}`;
        }
      } catch (err) {
        workerSaveMsg.textContent = `Erişim hatası: ${err.message}`;
      }
    });
  }

  resetWorkerBtn.addEventListener('click', () => {
    workerUrlInput.value = '';
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    workerSaveMsg.textContent = 'Varsayılan ayar geri yüklendi.';
    drawnRouteKey = '';
    fetchAndRender(true);
  });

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

  window.addEventListener('online', () => {
    if (isLiveTabActive) fetchAndRender(false);
  });
})();
