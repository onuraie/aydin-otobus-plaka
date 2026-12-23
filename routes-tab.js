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
  const guideOverrideBar = document.getElementById('guideOverrideBar');
  const guideOverrideText = document.getElementById('guideOverrideText');
  const guideOverrideToggleBtn = document.getElementById('guideOverrideToggleBtn');
  const guideMapWrap = document.getElementById('guideMapWrap');
  const guideFullscreenBtn = document.getElementById('guideFullscreenBtn');
  const guideFullscreenIcon = document.getElementById('guideFullscreenIcon');
  const guideFullscreenText = document.getElementById('guideFullscreenText');

  if (!guideSelect || !guideSchematic) return;

  let map = null;
  let routeLayer = null;
  let stopLayer = null;
  let aybanOverlayLayer = null;
  let isRoutesTabActive = false;
  let isGuideFullscreen = false;

  let selectedCode = 'AYBAN';
  let activeVariantIndex = 0; // 0 = Gidiş / İncirliova->Köşk, 1 = Dönüş / Köşk->İncirliova
  let activeStopKey = '';
  let currentRouteData = null;
  const routeCache = new Map();
  const discoveredAybanBusLinks = new Map(); // stationId -> Set(routeCode)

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

    googleStreet.addTo(map);

    const mapEl = document.getElementById('guideMap');
    map.on('baselayerchange', (e) => {
      if (mapEl) mapEl.classList.toggle('is-satellite', e.name === 'Uydu (Hibrit)');
    });

    L.control.layers(
      { 'Güncel Sokak (Google)': googleStreet, 'Uydu (Hibrit)': googleHybrid, 'OpenStreetMap': osmLayer },
      null,
      { position: 'topright', collapsed: true }
    ).addTo(map);

    aybanOverlayLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    stopLayer = L.layerGroup().addTo(map);
    setTimeout(() => map.invalidateSize(), 100);
    return true;
  }

  function renderAybanReferenceMarkers(showAll = false) {
    if (!aybanOverlayLayer || !window.AYBAN_DATA) return;
    aybanOverlayLayer.clearLayers();
    if (!showAll) return;

    const coords = window.AYBAN_DATA.stations.map(s => [s.lat, s.lng]);
    L.polyline(coords, {
      color: window.AYBAN_DATA.color,
      weight: 3,
      opacity: 0.45,
      dashArray: '8 6'
    }).addTo(aybanOverlayLayer);

    window.AYBAN_DATA.stations.forEach(st => {
      const icon = L.divIcon({
        className: 'ayban-mini-pin-wrap',
        html: `<div class="ayban-mini-pin" title="AYBAN • ${st.name}">🚆 ${st.shortName}</div>`,
        iconSize: [110, 22],
        iconAnchor: [55, 11]
      });
      const m = L.marker([st.lat, st.lng], { icon }).addTo(aybanOverlayLayer);
      m.on('click', () => openRoute('AYBAN', 0, st.id));
    });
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
      mainlineTransfer: st.mainlineTransfer,
      busHints: st.busHints,
      times: st.timesForward
    }));
    const returnStations = [...ayban.stations].reverse().map(st => ({
      id: st.id,
      name: st.name,
      shortName: st.shortName,
      lat: st.lat,
      lng: st.lng,
      note: st.note,
      mainlineTransfer: st.mainlineTransfer,
      busHints: st.busHints,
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
          // Otobüs duraklarını AYBAN istasyonlarıyla 300 m içinde eşleştir
          data.variants.forEach(v => {
            (v.stops || []).forEach(st => {
              const near = window.AYBAN_DATA ? window.AYBAN_DATA.findNearestStation(st.lat, st.lng) : null;
              if (near) {
                st.aybanTransfer = near;
                if (!discoveredAybanBusLinks.has(near.station.id)) {
                  discoveredAybanBusLinks.set(near.station.id, new Set());
                }
                discoveredAybanBusLinks.get(near.station.id).add(code);
              }
            });
          });
          let anyPatched = false;
          let overrideSummary = '';
          const variantsWithOverride = await Promise.all(
            data.variants.map(async v => {
              const rawLines = Array.isArray(v.lines) ? v.lines : [];
              let patchedLines = rawLines;
              let isPatched = false;
              if (window.ATOSIS_ROUTE_OVERRIDES && rawLines.length > 0) {
                const res = await window.ATOSIS_ROUTE_OVERRIDES.patchLines(code, rawLines, true);
                if (res.patched) {
                  patchedLines = res.lines;
                  isPatched = true;
                  anyPatched = true;
                  overrideSummary = res.summary || '';
                }
              }
              return { ...v, rawLines, patchedLines, isPatched };
            })
          );
          const model = {
            isAyban: false,
            code,
            name: data.name || routeName,
            sub: routeGroup,
            color: '#2563eb',
            hasOverride: anyPatched,
            overrideSummary,
            variants: variantsWithOverride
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
          let patchedLines = data.lines;
          let isPatched = false;
          let overrideSummary = '';
          if (window.ATOSIS_ROUTE_OVERRIDES) {
            const res = await window.ATOSIS_ROUTE_OVERRIDES.patchLines(code, data.lines, true);
            if (res.patched) {
              patchedLines = res.lines;
              isPatched = true;
              overrideSummary = res.summary || '';
            }
          }
          return {
            isAyban: false,
            code,
            name: data.name || routeName,
            sub: routeGroup,
            color: '#2563eb',
            hasOverride: isPatched,
            overrideSummary,
            warning: 'Durak listesi ve Gidiş/Dönüş ayrımı için Vercel köprüsüne /route-detail güncellemesini yükleyin. Şu an yalnızca güzergâh çizgisi gösteriliyor.',
            variants: [{
              id: 'fallback',
              direction: 'Güzergâh',
              title: routeName,
              lines: data.lines,
              rawLines: data.lines,
              patchedLines,
              isPatched,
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
    const overrideOn = window.ATOSIS_ROUTE_OVERRIDES ? window.ATOSIS_ROUTE_OVERRIDES.isEnabled() : false;
    const canOverride = Boolean(!model.isAyban && model.hasOverride);
    if (guideOverrideBar && guideOverrideText && guideOverrideToggleBtn) {
      if (canOverride) {
        guideOverrideBar.hidden = false;
        guideOverrideBar.classList.toggle('is-raw', !overrideOn);
        guideOverrideText.innerHTML = overrideOn
          ? `<strong>Yeni Dörtyol Düzeltmesi Aktif:</strong> ${model.overrideSummary || 'Güncel kavşak geçişi'} <small>(durak listesi ASİS'ten gelir)</small>`
          : `<strong>Ham ASİS Çizgisi Gösteriliyor</strong> <small>(Yeni Dörtyol kapalıykenki eski çizgi)</small>`;
        guideOverrideToggleBtn.textContent = overrideOn ? "Ham ASİS'i Gör" : 'Düzeltmeyi Aç';
      } else {
        guideOverrideBar.hidden = true;
      }
    }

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

    // 1. Haritayı çiz
    const stopMarkers = new Map();
    if (initMap() && routeLayer && stopLayer) {
      routeLayer.clearLayers();
      stopLayer.clearLayers();
      renderAybanReferenceMarkers(!model.isAyban);

      const boundsGroup = L.featureGroup();
      const color = model.color || '#2563eb';
      const activeLines = (overrideOn && variant.isPatched && variant.patchedLines)
        ? variant.patchedLines
        : (variant.rawLines || variant.lines || []);

      activeLines.forEach(pts => {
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
        const hasTransfer = Boolean(st.aybanTransfer || st.mainlineTransfer);

        const marker = L.circleMarker([st.lat, st.lng], {
          radius: model.isAyban ? (isTerminal ? 8 : 6.5) : (isTerminal ? 7 : hasTransfer ? 6.5 : 5),
          color: '#ffffff',
          weight: 2,
          fillColor: hasTransfer && !model.isAyban ? '#e11d48' : color,
          fillOpacity: 1
        }).addTo(stopLayer);

        const transferHtml = st.aybanTransfer
          ? `<div style="margin-top:4px;color:#e11d48;font-weight:700">🚆 AYBAN Aktarma: ${st.aybanTransfer.station.name} (${st.aybanTransfer.distance} m)</div>`
          : (st.mainlineTransfer ? `<div style="margin-top:4px;color:#0f766e;font-weight:700">🚆 TCDD Anahat / Bölgesel Tren Aktarması</div>` : '');

        const numLabel = String(idx + 1).padStart(2, '0');
        marker.bindPopup(`
          <div class="popup-card">
            <div class="popup-plate">${numLabel} • ${st.name}</div>
            <div class="popup-meta">
              ${model.isAyban ? (st.note || 'AYBAN İstasyonu') : `Durak No: ${st.id || '-'}`}
              ${transferHtml}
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
        const mergedBuses = new Set(st.busHints || []);
        const dyn = discoveredAybanBusLinks.get(st.id);
        if (dyn) dyn.forEach(c => mergedBuses.add(c));
        const busBadges = Array.from(mergedBuses).map(c =>
          `<button type="button" class="transfer-bus-chip" data-jump-bus="${c}">🚌 ${c}</button>`
        ).join('');

        extraHtml = `
          ${st.note ? `<div class="stop-sub">${st.note}</div>` : ''}
          <div class="ayban-times-row">
            ${nextStr ? `<span class="ayban-next-badge">${nextStr}</span>` : ''}
            <span class="ayban-times-all">${(st.times || []).join(' • ')}</span>
          </div>
          ${st.mainlineTransfer ? `<div class="stop-badges"><span class="transfer-pill rail-pill">🚆 TCDD Anahat / Bölgesel Tren</span></div>` : ''}
          ${busBadges ? `<div class="stop-badges">${busBadges}</div>` : ''}
        `;
      } else {
        const transferPill = st.aybanTransfer
          ? `<button type="button" class="transfer-pill ayban-pill" data-jump-ayban="${st.aybanTransfer.station.id}">
               🚆 AYBAN • ${st.aybanTransfer.station.shortName} (${st.aybanTransfer.distance} m)
             </button>`
          : '';
        extraHtml = `
          <div class="stop-sub">Durak No: ${st.id || '-'}</div>
          ${transferPill ? `<div class="stop-badges">${transferPill}</div>` : ''}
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

    // Otobüs durağındaki AYBAN aktarma rozetine tıklayınca doğrudan AYBAN istasyonuna geç
    guideSchematic.querySelectorAll('[data-jump-ayban]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openRoute('AYBAN', 0, btn.dataset.jumpAyban);
      });
    });

    // AYBAN istasyonundaki otobüs rozetine tıklayınca o otobüs hattına geç
    guideSchematic.querySelectorAll('[data-jump-bus]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openRoute(btn.dataset.jumpBus, 0);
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

  if (guideOverrideToggleBtn) {
    guideOverrideToggleBtn.addEventListener('click', () => {
      if (!window.ATOSIS_ROUTE_OVERRIDES) return;
      const next = !window.ATOSIS_ROUTE_OVERRIDES.isEnabled();
      window.ATOSIS_ROUTE_OVERRIDES.setEnabled(next);
      document.dispatchEvent(new CustomEvent('atosis:route-override-changed', { detail: { enabled: next } }));
      renderActiveVariant(false, activeStopKey);
    });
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

  if (window.ATOSIS) {
    window.ATOSIS.openRouteGuide = (code) => openRoute(code, 0);
  }
})();
