(() => {
  const STORAGE_KEY = 'atosis_worker_url';
  const cfg = window.ATOSIS_CONFIG || {
    WORKER_URL: '',
    MAP_CENTER: [37.8444, 27.8458],
    MAP_ZOOM: 13
  };

  const appShell = document.querySelector('.app');
  const guideSelect = document.getElementById('guideRouteSelect');
  const guideQuickAybanBtn = document.getElementById('guideQuickAybanBtn');
  const guideTitle = document.getElementById('guideRouteTitle');
  const guideSub = document.getElementById('guideRouteSub');
  const guideDirToggle = document.getElementById('guideDirToggle');
  const guideStopSearch = document.getElementById('guideStopSearch');
  const guideStopCount = document.getElementById('guideStopCount');
  const guideSchematic = document.getElementById('guideSchematic');
  const guideStatusNote = document.getElementById('guideStatusNote');
  const guideMapWrap = document.getElementById('guideMapWrap');
  const guideFullscreenBtn = document.getElementById('guideFullscreenBtn');
  const guideFullscreenIcon = document.getElementById('guideFullscreenIcon');
  const guideFullscreenText = document.getElementById('guideFullscreenText');
  const routesMobileViewBar = document.getElementById('routesMobileViewBar');
  const routesSplit = document.getElementById('routesSplit');

  if (!guideSelect || !guideSchematic) return;

  let map = null;
  let routeLayer = null;
  let stopLayer = null;
  let baseLayerMap = null;
  let activeBaseLayer = null;
  let isRoutesTabActive = false;
  let isGuideFullscreen = false;

  let selectedCode = 'AYBAN';
  let activeVariantIndex = 0; // 0 = Gidiş / İncirliova->Köşk, 1 = Dönüş / Köşk->İncirliova
  let activeStopKey = '';
  let currentRouteData = null;
  const routeCache = new Map();

  function getWorkerUrl() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
    } catch (_) {}
    return (cfg.WORKER_URL || '').trim().replace(/\/+$/, '');
  }

  function populateGuideSelect() {
    guideSelect.innerHTML = '';

    const railGroup = document.createElement('optgroup');
    railGroup.label = 'Raylı Sistem (Banliyö)';
    const aybanOpt = document.createElement('option');
    aybanOpt.value = 'AYBAN';
    aybanOpt.textContent = '🚆 AYBAN — İncirliova – Aydın Gar – Köşk (8 İstasyon)';
    railGroup.appendChild(aybanOpt);
    guideSelect.appendChild(railGroup);

    if (typeof AYDIN_HATLARI !== 'undefined') {
      const groups = new Map();
      AYDIN_HATLARI.forEach(r => {
        if (r.code === 'AYBAN') return;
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
        guideSelect.appendChild(og);
      });
    }
    guideSelect.value = selectedCode;
  }
  populateGuideSelect();

  function initMap() {
    if (map) {
      setTimeout(() => map.invalidateSize(), 60);
      return true;
    }
    if (typeof window.L === 'undefined' || !navigator.onLine) return false;

    map = L.map('guideMap', {
      zoomControl: false,
      attributionControl: true
    }).setView(cfg.MAP_CENTER, cfg.MAP_ZOOM);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const googleStreet = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=tr',
      { subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], maxZoom: 20, attribution: 'Harita &copy; Google' }
    );
    const googleHybrid = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=tr',
      { subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], maxZoom: 20, attribution: 'Uydu &copy; Google' }
    );
    const osmLayer = L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 19, attribution: '&copy; OpenStreetMap katkıcıları' }
    );
    const esriStreet = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
    );

    baseLayerMap = {
      google: googleStreet,
      hybrid: googleHybrid,
      osm: osmLayer,
      esri: esriStreet
    };
    const prefLayerKey = (window.ATOSIS_PREFS && window.ATOSIS_PREFS.get().defaultMapLayer) || 'google';
    activeBaseLayer = baseLayerMap[prefLayerKey] || googleStreet;
    activeBaseLayer.addTo(map);

    const mapEl = document.getElementById('guideMap');
    if (mapEl) mapEl.classList.toggle('is-satellite', prefLayerKey === 'hybrid');
    map.on('baselayerchange', (e) => {
      activeBaseLayer = e.layer;
      if (mapEl) mapEl.classList.toggle('is-satellite', e.name === 'Uydu (Hibrit)');
    });

    L.control.layers(
      {
        'Güncel Sokak (Google)': googleStreet,
        'Uydu (Hibrit)': googleHybrid,
        'OpenStreetMap': osmLayer,
        'Esri Sokak': esriStreet
      },
      null,
      { position: 'topright', collapsed: true }
    ).addTo(map);

    routeLayer = L.layerGroup().addTo(map);
    stopLayer = L.layerGroup().addTo(map);
    setTimeout(() => map.invalidateSize(), 100);
    return true;
  }


  function buildAybanRouteModel() {
    const ayban = window.AYBAN_DATA;
    const forwardStations = ayban.stations.map(st => ({
      id: st.id,
      name: st.name,
      shortName: st.shortName,
      lat: st.lat,
      lng: st.lng,
      note: st.note,
      times: st.timesForward
    }));
    const returnStations = [...ayban.stations].reverse().map(st => ({
      id: st.id,
      name: st.name,
      shortName: st.shortName,
      lat: st.lat,
      lng: st.lng,
      note: st.note,
      times: st.timesReturn
    }));

    return {
      isAyban: true,
      code: 'AYBAN',
      name: ayban.name,
      sub: ayban.fareSummary,
      color: ayban.color,
      variants: [
        {
          id: 'ayban-fwd',
          direction: 'İncirliova → Köşk',
          title: 'İncirliova Gar → Köşk Gar',
          lines: [forwardStations.map(s => [s.lat, s.lng])],
          stops: forwardStations
        },
        {
          id: 'ayban-ret',
          direction: 'Köşk → İncirliova',
          title: 'Köşk Gar → İncirliova Gar',
          lines: [returnStations.map(s => [s.lat, s.lng])],
          stops: returnStations
        }
      ]
    };
  }

  async function fetchBusRouteModel(code) {
    if (routeCache.has(code)) return routeCache.get(code);

    const meta = (typeof AYDIN_HATLARI !== 'undefined')
      ? AYDIN_HATLARI.find(r => r.code === code)
      : null;
    const routeName = meta ? meta.name : `Hat ${code}`;
    const routeGroup = meta ? meta.group : 'Aydın Otobüs Hattı';
    const workerUrl = getWorkerUrl();

    if (!workerUrl) {
      return {
        isAyban: false,
        code,
        name: routeName,
        sub: routeGroup,
        color: '#2563eb',
        warning: 'Canlı veri köprüsü tanımlı değil.',
        variants: []
      };
    }

    // 1. Önce yeni /route-detail ucunu dene (Gidiş + Dönüş + Duraklar)
    try {
      const resp = await fetch(`${workerUrl}/route-detail?hat=${encodeURIComponent(code)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && Array.isArray(data.variants) && data.variants.length > 0) {
          const model = {
            isAyban: false,
            code,
            name: data.name || routeName,
            sub: routeGroup,
            color: '#2563eb',
            variants: data.variants
          };
          routeCache.set(code, model);
          return model;
        }
      }
    } catch (_) {}

    // 2. Köprü henüz güncellenmediyse mevcut /route ucuna geri düş (sadece harita çizgisi)
    try {
      const resp = await fetch(`${workerUrl}/route?hat=${encodeURIComponent(code)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && Array.isArray(data.lines) && data.lines.length > 0) {
          return {
            isAyban: false,
            code,
            name: data.name || routeName,
            sub: routeGroup,
            color: '#2563eb',
            warning: 'Durak listesi ve Gidiş/Dönüş ayrımı için Vercel köprüsüne /route-detail güncellemesini yükleyin. Şu an yalnızca güzergâh çizgisi gösteriliyor.',
            variants: [{
              id: 'fallback',
              direction: 'Güzergâh',
              title: routeName,
              lines: data.lines,
              stops: []
            }]
          };
        }
      }
    } catch (_) {}

    return {
      isAyban: false,
      code,
      name: routeName,
      sub: routeGroup,
      color: '#2563eb',
      warning: 'Bu hat için güzergâh verisi şu an alınamadı.',
      variants: []
    };
  }

  async function fetchStopEta(stopId, targetEl) {
    const workerUrl = getWorkerUrl();
    if (!workerUrl || !stopId || !targetEl) return;
    targetEl.innerHTML = `<span class="eta-loading">Yaklaşan araçlar sorgulanıyor...</span>`;
    try {
      const resp = await fetch(`${workerUrl}/stop?id=${encodeURIComponent(stopId)}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const rows = data.arrivals || data.rows || data.Result || [];
      if (!Array.isArray(rows) || rows.length === 0) {
        targetEl.innerHTML = `<span class="eta-empty">Şu an yaklaşan otobüs bilgisi yok.</span>`;
        return;
      }
      const top = rows.slice(0, 4).map(r => {
        const line = r.line || r.hat || r.BusLineCode || r.BusLineShortName || '-';
        const mins = r.minutes ?? r.RemainingTimeCurr ?? r.dk;
        const minText = (mins !== undefined && mins !== null && Number(mins) >= 0) ? `${mins} dk` : 'Yakında';
        return `<span class="eta-pill"><strong>${line}</strong> • ${minText}</span>`;
      }).join('');
      targetEl.innerHTML = top;
    } catch (_) {
      targetEl.innerHTML = `<span class="eta-empty">Canlı varış bilgisi alınamadı.</span>`;
    }
  }

  function renderDirectionButtons(model) {
    if (!guideDirToggle) return;
    const variants = model.variants || [];
    if (variants.length <= 1) {
      guideDirToggle.innerHTML = variants.length === 1
        ? `<button type="button" class="dir-btn active" disabled>${variants[0].direction || 'Güzergâh'}</button>`
        : '';
      return;
    }

    guideDirToggle.innerHTML = variants.map((v, idx) => `
      <button type="button" class="dir-btn${idx === activeVariantIndex ? ' active' : ''}" data-dir-idx="${idx}">
        ${v.direction || (idx === 0 ? 'Gidiş' : 'Dönüş')}
      </button>
    `).join('');

    guideDirToggle.querySelectorAll('[data-dir-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeVariantIndex = Number(btn.dataset.dirIdx);
        activeStopKey = '';
        renderActiveVariant(true);
      });
    });
  }

  function renderActiveVariant(shouldFitMap = true, focusStopId = '') {
    if (!currentRouteData) return;
    const model = currentRouteData;
    const variants = model.variants || [];
    if (activeVariantIndex >= variants.length) activeVariantIndex = 0;
    const variant = variants[activeVariantIndex] || { lines: [], stops: [] };

    if (guideTitle) guideTitle.textContent = model.name;
    if (guideSub) guideSub.textContent = model.sub || '';
    if (guideStatusNote) {
      if (model.warning) {
        guideStatusNote.hidden = false;
        guideStatusNote.textContent = model.warning;
      } else {
        guideStatusNote.hidden = true;
        guideStatusNote.textContent = '';
      }
    }

    renderDirectionButtons(model);

    if (window.ATOSIS_POLARIS) {
      window.ATOSIS_POLARIS.updateGuideRoute({
        code: model.code,
        name: model.name,
        dirIndex: activeVariantIndex
      });
    }

    // 1. Haritayı çiz
    const stopMarkers = new Map();
    if (initMap() && routeLayer && stopLayer) {
      routeLayer.clearLayers();
      stopLayer.clearLayers();

      const boundsGroup = L.featureGroup();
      const color = model.color || '#2563eb';

      (variant.lines || []).forEach(pts => {
        if (Array.isArray(pts) && pts.length > 1) {
          L.polyline(pts, {
            color,
            weight: model.isAyban ? 5 : 4,
            opacity: 0.88
          }).addTo(boundsGroup);
        }
      });

      (variant.stops || []).forEach((st, idx) => {
        if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return;
        const isTerminal = idx === 0 || idx === variant.stops.length - 1;

        const marker = L.circleMarker([st.lat, st.lng], {
          radius: model.isAyban ? (isTerminal ? 8 : 6.5) : (isTerminal ? 7 : 5),
          color: '#ffffff',
          weight: 2,
          fillColor: color,
          fillOpacity: 1
        }).addTo(stopLayer);

        const numLabel = String(idx + 1).padStart(2, '0');
        marker.bindPopup(`
          <div class="popup-card">
            <div class="popup-plate">${numLabel} • ${st.name}</div>
            <div class="popup-meta">
              ${model.isAyban ? (st.note || 'AYBAN İstasyonu') : `Durak No: ${st.id || '-'}`}
            </div>
          </div>
        `);

        marker.on('click', () => {
          highlightStopNode(String(st.id || idx), false);
        });

        stopMarkers.set(String(st.id || idx), marker);
        boundsGroup.addLayer(marker);
      });

      boundsGroup.addTo(routeLayer);

      if (focusStopId && stopMarkers.has(focusStopId)) {
        const m = stopMarkers.get(focusStopId);
        map.setView(m.getLatLng(), 15);
        m.openPopup();
      } else if (shouldFitMap) {
        const b = boundsGroup.getBounds();
        if (b.isValid()) {
          map.fitBounds(b, { padding: [32, 32], maxZoom: 15 });
        }
      }
    }

    // 2. Düz çizgi şemayı çiz
    const q = (guideStopSearch ? guideStopSearch.value : '').trim().toLocaleLowerCase('tr-TR');
    const allStops = variant.stops || [];
    const filtered = allStops
      .map((st, idx) => ({ st, idx }))
      .filter(({ st }) => {
        if (!q) return true;
        const hay = `${st.name} ${st.id || ''} ${st.note || ''}`.toLocaleLowerCase('tr-TR');
        return hay.includes(q);
      });

    if (guideStopCount) {
      guideStopCount.textContent = model.isAyban
        ? `${filtered.length} istasyon`
        : `${filtered.length} durak`;
    }

    if (filtered.length === 0) {
      guideSchematic.innerHTML = `<div class="schematic-empty">${
        allStops.length === 0
          ? 'Bu hat için durak listesi henüz yüklenmedi.'
          : 'Aramanızla eşleşen durak bulunamadı.'
      }</div>`;
      return;
    }

    const lineClass = model.isAyban ? 'schematic-list is-ayban' : 'schematic-list';
    guideSchematic.className = lineClass;

    guideSchematic.innerHTML = filtered.map(({ st, idx }) => {
      const key = String(st.id || idx);
      const isTerminal = idx === 0 || idx === allStops.length - 1;
      const isActive = key === activeStopKey || key === focusStopId;
      const numStr = String(idx + 1).padStart(2, '0');

      let extraHtml = '';
      if (model.isAyban) {
        const nextDep = window.AYBAN_DATA.getNextDeparture(st.times);
        const nextStr = nextDep
          ? (nextDep.tomorrow
              ? `İlk sefer yarın ${nextDep.time.replace('*', '')}`
              : (nextDep.diffMin === 0 ? `Şimdi (${nextDep.time})` : `Sonraki: ${nextDep.time.replace('*', '')} (${nextDep.diffMin} dk)`))
          : '';
        extraHtml = `
          ${st.note ? `<div class="stop-sub">${st.note}</div>` : ''}
          <div class="ayban-times-row">
            ${nextStr ? `<span class="ayban-next-badge">${nextStr}</span>` : ''}
            <span class="ayban-times-all">${(st.times || []).join(' • ')}</span>
          </div>
        `;
      } else {
        extraHtml = `
          <div class="stop-sub">Durak No: ${st.id || '-'}</div>
          <div class="stop-eta-box" data-eta-for="${key}"></div>
        `;
      }

      return `
        <div class="stop-row${isTerminal ? ' is-terminal' : ''}${isActive ? ' is-active' : ''}" data-stop-key="${key}">
          <div class="stop-rail" aria-hidden="true">
            <span class="stop-dot"></span>
          </div>
          <div class="stop-body">
            <button type="button" class="stop-main-btn" data-focus-stop="${key}" data-stop-id="${st.id || ''}">
              <span class="stop-num">${numStr}</span>
              <span class="stop-name">${st.name}</span>
              ${idx === 0 ? '<span class="terminal-tag">Başlangıç</span>' : ''}
              ${idx === allStops.length - 1 ? '<span class="terminal-tag">Son Durak</span>' : ''}
            </button>
            ${extraHtml}
          </div>
        </div>
      `;
    }).join('');

    // Durağa tıklayınca haritada odakla + otobüs durağıysa canlı varış süresini çek
    guideSchematic.querySelectorAll('[data-focus-stop]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.focusStop;
        const stopId = btn.dataset.stopId;
        highlightStopNode(key, true);
        const marker = stopMarkers.get(key);
        if (map && marker) {
          map.flyTo(marker.getLatLng(), 16, { duration: 0.55 });
          marker.openPopup();
        }
        if (!model.isAyban && stopId) {
          const etaBox = guideSchematic.querySelector(`[data-eta-for="${CSS.escape(key)}"]`);
          fetchStopEta(stopId, etaBox);
        }
      });
    });

  }

  function highlightStopNode(key, scrollIntoView = false) {
    activeStopKey = key;
    guideSchematic.querySelectorAll('.stop-row').forEach(row => {
      const match = row.dataset.stopKey === key;
      row.classList.toggle('is-active', match);
      if (match && scrollIntoView) {
        row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  async function openRoute(code, dirIndex = 0, focusStopId = '') {
    selectedCode = code;
    activeVariantIndex = dirIndex;
    activeStopKey = focusStopId || '';
    if (guideSelect) guideSelect.value = code;
    if (guideStopSearch) guideStopSearch.value = '';
    if (guideQuickAybanBtn) guideQuickAybanBtn.classList.toggle('active-chip', code === 'AYBAN');

    if (code === 'AYBAN') {
      currentRouteData = buildAybanRouteModel();
      renderActiveVariant(true, focusStopId);
      // ASİS (RouteId=1482) üzerinden gerçek demiryolu geometrisi varsa çizgiyi sessizce yükselt
      const workerUrl = getWorkerUrl();
      if (workerUrl && !routeCache.has('AYBAN_LINES')) {
        fetch(`${workerUrl}/route?hat=AYBAN`)
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d && d.ok && Array.isArray(d.lines) && d.lines.length > 0) {
              routeCache.set('AYBAN_LINES', d.lines);
              if (selectedCode === 'AYBAN' && currentRouteData && currentRouteData.isAyban) {
                currentRouteData.variants.forEach(v => { v.lines = d.lines; });
                renderActiveVariant(false, activeStopKey);
              }
            }
          })
          .catch(() => {});
      } else if (routeCache.has('AYBAN_LINES')) {
        const cachedLines = routeCache.get('AYBAN_LINES');
        currentRouteData.variants.forEach(v => { v.lines = cachedLines; });
        renderActiveVariant(true, focusStopId);
      }
      return;
    }

    if (guideTitle) guideTitle.textContent = `Hat ${code} yükleniyor...`;
    if (guideSchematic) guideSchematic.innerHTML = `<div class="schematic-empty">Güzergâh ve durak listesi getiriliyor...</div>`;
    currentRouteData = await fetchBusRouteModel(code);
    renderActiveVariant(true, focusStopId);
  }

  function applyGuideFullscreen(active) {
    isGuideFullscreen = Boolean(active);
    if (guideMapWrap) guideMapWrap.classList.toggle('is-fullscreen', isGuideFullscreen);
    document.body.classList.toggle('map-fs-lock', isGuideFullscreen);
    if (guideFullscreenBtn) guideFullscreenBtn.setAttribute('aria-pressed', String(isGuideFullscreen));
    if (guideFullscreenIcon) guideFullscreenIcon.textContent = isGuideFullscreen ? '✕' : '⛶';
    if (guideFullscreenText) guideFullscreenText.textContent = isGuideFullscreen ? 'Çıkış' : 'Tam Ekran';
    if (map) {
      setTimeout(() => map.invalidateSize(), 80);
      setTimeout(() => map.invalidateSize(), 260);
    }
  }

  guideSelect.addEventListener('change', () => openRoute(guideSelect.value, 0));

  if (guideQuickAybanBtn) {
    guideQuickAybanBtn.addEventListener('click', () => openRoute('AYBAN', 0));
  }

  if (guideStopSearch) {
    guideStopSearch.addEventListener('input', () => renderActiveVariant(false));
  }

  if (guideFullscreenBtn) {
    guideFullscreenBtn.addEventListener('click', () => {
      if (isGuideFullscreen) {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
        applyGuideFullscreen(false);
      } else {
        applyGuideFullscreen(true);
        if (guideMapWrap && guideMapWrap.requestFullscreen && !document.fullscreenElement) {
          guideMapWrap.requestFullscreen().catch(() => {});
        }
      }
    });
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && isGuideFullscreen) applyGuideFullscreen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isGuideFullscreen) applyGuideFullscreen(false);
  });

  document.addEventListener('atosis:tab-routes', () => {
    isRoutesTabActive = true;
    if (appShell) appShell.classList.add('is-routes-view');
    if (!currentRouteData) {
      openRoute(selectedCode, 0);
    } else if (map) {
      setTimeout(() => map.invalidateSize(), 180);
    }
  });

  document.addEventListener('atosis:tab-live', () => {
    isRoutesTabActive = false;
    if (isGuideFullscreen) applyGuideFullscreen(false);
    if (appShell) appShell.classList.remove('is-routes-view');
  });

  document.addEventListener('atosis:tab-lookup', () => {
    isRoutesTabActive = false;
    if (isGuideFullscreen) applyGuideFullscreen(false);
    if (appShell) appShell.classList.remove('is-routes-view');
  });

  document.addEventListener('atosis:tab-daily', () => {
    isRoutesTabActive = false;
    if (isGuideFullscreen) applyGuideFullscreen(false);
    if (appShell) appShell.classList.remove('is-routes-view');
  });


  document.addEventListener('atosis:prefs-changed', (e) => {
    const detail = e.detail || {};
    const p = detail.prefs || {};
    const keys = detail.changedKeys || [];
    if (keys.includes('defaultMapLayer') && map && baseLayerMap && baseLayerMap[p.defaultMapLayer]) {
      const target = baseLayerMap[p.defaultMapLayer];
      if (activeBaseLayer && activeBaseLayer !== target && map.hasLayer(activeBaseLayer)) {
        map.removeLayer(activeBaseLayer);
      }
      if (!map.hasLayer(target)) target.addTo(map);
      activeBaseLayer = target;
      const mapEl = document.getElementById('guideMap');
      if (mapEl) mapEl.classList.toggle('is-satellite', p.defaultMapLayer === 'hybrid');
    }
  });


  if (routesMobileViewBar && routesSplit) {
    routesMobileViewBar.querySelectorAll('[data-routes-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.routesView || 'both';
        routesSplit.setAttribute('data-mobile-view', mode);
        routesMobileViewBar.querySelectorAll('[data-routes-view]').forEach(b => {
          const active = b.dataset.routesView === mode;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        if (map && mode !== 'stops') {
          setTimeout(() => map.invalidateSize(), 100);
        }
      });
    });
  }

  document.addEventListener('atosis:layout-changed', () => {
    if (map && isRoutesTabActive) {
      setTimeout(() => map.invalidateSize(), 120);
      setTimeout(() => map.invalidateSize(), 300);
    }
  });

  if (window.ATOSIS) {
    window.ATOSIS.openRouteGuide = (code) => openRoute(code, 0);
  }
})();
