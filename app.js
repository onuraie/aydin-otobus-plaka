(() => {
  const CUSTOM_STORAGE_KEY = 'atosis_custom_vehicles_v1';

  const input = document.getElementById('plateInput');
  const clearBtn = document.getElementById('clearBtn');
  const resultArea = document.getElementById('resultArea');
  const fleetToggle = document.getElementById('fleetToggle');
  const fleetToggleLabel = document.getElementById('fleetToggleLabel');
  const fleetPanel = document.getElementById('fleetPanel');
  const fleetList = document.getElementById('fleetList');
  const filterRow = document.getElementById('filterRow');
  const countLabel = document.getElementById('countLabel');

  const tabLookup = document.getElementById('tabLookup');
  const tabLive = document.getElementById('tabLive');
  const tabRoutes = document.getElementById('tabRoutes');
  const tabDaily = document.getElementById('tabDaily');
  const panelLookup = document.getElementById('panelLookup');
  const panelLive = document.getElementById('panelLive');
  const panelRoutes = document.getElementById('panelRoutes');
  const panelDaily = document.getElementById('panelDaily');

  const BASE_ARACLAR = ARACLAR.map(v => ({ ...v }));

  const QUICK_PRESETS = [
    { label: 'BMC PROCITY 12', marka: 'BMC', model: 'PROCITY 12', tip: 'Solo Otobüs (12 m)', yil: 2026 },
    { label: 'BMC PROCITY 18', marka: 'BMC', model: 'PROCITY 18', tip: 'Körüklü Otobüs (18 m)', yil: 2025 },
    { label: 'Otokar Kent LF', marka: 'Otokar', model: 'Kent LF', tip: 'Solo Otobüs (12 m)', yil: 2026 },
    { label: 'Karsan Atak', marka: 'Karsan', model: 'Atak', tip: 'Midibüs (8.15 m)', yil: 2026 },
    { label: 'Karsan Jest', marka: 'Karsan', model: 'Jest', tip: 'Minibüs (5.85 m)', yil: 2015 },
    { label: 'Otokar Doruk 220 LE', marka: 'Otokar', model: 'Doruk 220 LE', tip: 'Otobüs (10 m)', yil: 2015 }
  ];

  const VEHICLE_TYPES = [
    'Solo Otobüs (12 m)',
    'Körüklü Otobüs (18 m)',
    'Otobüs (10 m)',
    'Midibüs (8.15 m)',
    'Minibüs (6.6 m)',
    'Minibüs (5.85 m)',
    'Otobüs'
  ];

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalize(str) {
    return (str || '')
      .toLocaleUpperCase('tr-TR')
      .replace(/İ/g, 'I')
      .replace(/Ş/g, 'S')
      .replace(/Ğ/g, 'G')
      .replace(/Ü/g, 'U')
      .replace(/Ö/g, 'O')
      .replace(/Ç/g, 'C')
      .replace(/[^A-Z0-9]/g, '');
  }

  function formatPlate(raw) {
    const clean = normalize(raw);
    if (!clean) return '';
    const full = clean.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
    if (full) return `${full[1]} ${full[2]} ${full[3]}`;
    const shortAydin = clean.match(/^([A-Z]{1,3})(\d{2,5})$/);
    if (shortAydin) return `09 ${shortAydin[1]} ${shortAydin[2]}`;
    return String(raw || '').trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');
  }

  function inferVehicleType(marka, model) {
    const text = normalize(`${marka} ${model}`);
    if (text.includes('PROCITY18') || text.includes('18M') || text.includes('KORUKLU')) return 'Körüklü Otobüs (18 m)';
    if (text.includes('PROCITY12') || text.includes('KENT') || text.includes('SOLO') || text.includes('12M')) return 'Solo Otobüs (12 m)';
    if (text.includes('DORUK') || text.includes('10M')) return 'Otobüs (10 m)';
    if (text.includes('ATAK') || text.includes('815') || text.includes('MIDIBUS')) return 'Midibüs (8.15 m)';
    if (text.includes('CENTRO') || text.includes('66M')) return 'Minibüs (6.6 m)';
    if (text.includes('JEST') || text.includes('SPRINTER') || text.includes('585') || text.includes('MINIBUS')) return 'Minibüs (5.85 m)';
    return 'Solo Otobüs (12 m)';
  }

  function loadCustomVehicles() {
    try {
      const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(v => v && typeof v === 'object' && v.norm && v.plaka && v.marka && v.model)
        .map(v => ({
          plaka: String(v.plaka).trim(),
          norm: normalize(v.norm || v.plaka),
          marka: String(v.marka).trim(),
          model: String(v.model).trim(),
          tip: String(v.tip || inferVehicleType(v.marka, v.model)).trim(),
          yil: v.yil ? Number(v.yil) : null,
          sinif: String(v.sinif || 'Otobüs').trim(),
          adet: 1,
          plakaBelli: true,
          custom: true
        }));
    } catch (_) {
      return [];
    }
  }

  function saveCustomVehicles(list) {
    try {
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  let customVehicles = loadCustomVehicles();
  let activeFilter = 'Tümü';

  // Fleet custom export bar (yalnızca elle eklenen araç varsa Filo Listesi içinde görünür)
  const fleetCustomBar = document.createElement('div');
  fleetCustomBar.id = 'fleetCustomBar';
  fleetCustomBar.className = 'fleet-custom-bar';
  fleetCustomBar.hidden = true;
  if (fleetPanel && filterRow) {
    fleetPanel.insertBefore(fleetCustomBar, filterRow);
  }

  function downloadMergedDataJs() {
    const cleanExport = ARACLAR.map(v => {
      const copy = { ...v };
      delete copy.custom;
      return copy;
    });
    const content = `const ARACLAR = ${JSON.stringify(cleanExport)};\n`;
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderFleetCustomBar() {
    const activeCustoms = ARACLAR.filter(v => v.custom === true);
    if (activeCustoms.length === 0) {
      fleetCustomBar.hidden = true;
      fleetCustomBar.innerHTML = '';
      return;
    }
    fleetCustomBar.hidden = false;
    fleetCustomBar.innerHTML = `
      <span>Bu cihazda elle eklenen <strong>${activeCustoms.length}</strong> araç var.</span>
      <button type="button" class="mini-btn fleet-export-btn" id="exportDataJsBtn">data.js İndir</button>
    `;
    const btn = document.getElementById('exportDataJsBtn');
    if (btn) btn.addEventListener('click', downloadMergedDataJs);
  }

  function renderFilterButtons() {
    const hasCustom = ARACLAR.some(v => v.custom === true);
    const hasUnplated = ARACLAR.some(v => v.plakaBelli === false);
    const modelOrder = Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort((a, b) => a.localeCompare(b, 'tr'));
    const filters = ['Tümü'];
    if (hasCustom) filters.push('Elle Eklenenler');
    if (hasUnplated) filters.push('Yeni Alımlar (Plakasız)');
    filters.push(...modelOrder);

    if (!filters.includes(activeFilter)) activeFilter = 'Tümü';

    filterRow.innerHTML = filters.map(b => `
      <button type="button" class="filter-btn ${b === activeFilter ? 'active' : ''}" data-filter="${escapeHtml(b)}">${escapeHtml(b)}</button>
    `).join('');

    filterRow.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        filterRow.querySelectorAll('.filter-btn').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        renderFleet();
      });
    });
  }

  function rebuildFleet(emitEvent = true) {
    const basePlated = BASE_ARACLAR.filter(v => v.plakaBelli !== false).map(v => ({ ...v }));
    const baseUnplated = BASE_ARACLAR.filter(v => v.plakaBelli === false).map(v => ({ ...v }));
    const baseNorms = new Set(basePlated.map(v => v.norm));

    const effectiveCustom = [];
    const seenCustom = new Set();

    customVehicles.forEach(cv => {
      if (!cv.norm || baseNorms.has(cv.norm) || seenCustom.has(cv.norm)) return;
      seenCustom.add(cv.norm);
      effectiveCustom.push({ ...cv, custom: true, plakaBelli: true, adet: 1 });

      // Plakasız yeni alım kontenjanından (aynı marka+model) 1 düş
      const key = normalize(`${cv.marka} ${cv.model}`);
      const matchUnp = baseUnplated.find(u => u.adet > 0 && normalize(`${u.marka} ${u.model}`) === key);
      if (matchUnp) matchUnp.adet -= 1;
    });

    const merged = [
      ...basePlated,
      ...effectiveCustom,
      ...baseUnplated.filter(u => u.adet > 0)
    ];

    ARACLAR.splice(0, ARACLAR.length, ...merged);

    const totalVehicles = ARACLAR.reduce((sum, v) => sum + (v.adet || 1), 0);
    const platedCount = ARACLAR.filter(v => v.plakaBelli !== false).length;

    countLabel.textContent = `${totalVehicles} araç (${platedCount} plakalı)`;
    fleetToggleLabel.textContent = `Tüm Filo Listesini Gör (${totalVehicles} Araç)`;

    renderFleetCustomBar();
    renderFilterButtons();
    if (fleetPanel.classList.contains('open')) {
      renderFleet();
    }

    if (emitEvent) {
      document.dispatchEvent(new CustomEvent('atosis:fleet-updated', {
        detail: { totalVehicles, platedCount, customCount: effectiveCustom.length }
      }));
    }
  }

  function findByPlate(plate) {
    const q = normalize(plate);
    if (!q) return null;
    return ARACLAR.find(v => v.plakaBelli !== false && (v.norm === q || v.norm === '09' + q)) || null;
  }

  function getTypeColor(tip) {
    const t = (tip || '').toLowerCase();
    if (t.includes('18 m') || t.includes('körüklü')) return '#dc2626';
    if (t.includes('12 m') || t.includes('solo')) return '#2563eb';
    if (t.includes('10 m')) return '#7c3aed';
    if (t.includes('8.15') || t.includes('midibüs')) return '#0d9488';
    if (t.includes('5.85') || t.includes('6.6') || t.includes('minibüs')) return '#d97706';
    return '#475569';
  }

  function yearText(v) {
    if (v.yil) return String(v.yil);
    return v.yilEtiket || '-';
  }

  function renderExactHtml(v, savedNotice = false) {
    const isUnplated = v.plakaBelli === false;
    const isCustom = v.custom === true;
    const platePill = isUnplated
      ? `<div class="plate-pill unplated">Plaka Belirsiz</div><div class="count-pill">${v.adet} Adet</div>`
      : `<div class="plate-pill"><span class="mini-tr">TR</span>${escapeHtml(v.plaka)}</div>${isCustom ? '<div class="custom-pill">Elle Eklendi</div>' : ''}`;

    const noticeHtml = savedNotice
      ? `<div class="add-saved-banner" role="status">✓ Plaka sisteme eklendi ve tüm sekmelerde aktif.</div>`
      : '';

    const customActionsHtml = isCustom
      ? `<div class="exact-actions">
           <button type="button" class="exact-action-btn" id="editCustomBtn">Düzenle</button>
           <button type="button" class="exact-action-btn is-danger" id="deleteCustomBtn">Kaydı Sil</button>
         </div>`
      : '';

    return `
      <div class="card card-exact" role="region" aria-live="polite">
        ${noticeHtml}
        <div class="pill-row">${platePill}</div>
        <div class="brand-label">Marka</div>
        <div class="brand-value">${escapeHtml(v.marka)}</div>
        <div class="model-value">${escapeHtml(v.model)}</div>
        <div class="meta-row">
          <div class="meta-item full">
            <span>Araç Tipi</span>
            <strong>${escapeHtml(v.tip || v.sinif || '-')}</strong>
          </div>
          <div class="meta-item">
            <span>Model Yılı</span>
            <strong>${escapeHtml(yearText(v))}</strong>
          </div>
          <div class="meta-item">
            <span>${isUnplated ? 'Filo Adedi' : 'EGM Sınıfı'}</span>
            <strong>${isUnplated ? `${v.adet} Adet` : escapeHtml(v.sinif || '-')}</strong>
          </div>
        </div>
        ${customActionsHtml}
      </div>
    `;
  }

  function showExact(v, savedNotice = false) {
    resultArea.innerHTML = renderExactHtml(v, savedNotice);

    if (v.custom === true) {
      const editBtn = document.getElementById('editCustomBtn');
      const deleteBtn = document.getElementById('deleteCustomBtn');

      if (editBtn) {
        editBtn.addEventListener('click', () => {
          renderAddPlateForm({
            initialPlate: v.plaka,
            editingNorm: v.norm,
            initialVehicle: v
          });
        });
      }

      if (deleteBtn) {
        let confirmPending = false;
        deleteBtn.addEventListener('click', () => {
          if (!confirmPending) {
            confirmPending = true;
            deleteBtn.textContent = 'Silmeyi Onayla';
            deleteBtn.classList.add('is-confirm');
            return;
          }
          customVehicles = customVehicles.filter(item => item.norm !== v.norm);
          saveCustomVehicles(customVehicles);
          rebuildFleet(true);
          handleSearch();
        });
      }
    }
  }

  function renderAddPlateForm({ initialPlate = '', editingNorm = null, initialVehicle = null }) {
    const isEdit = Boolean(editingNorm && initialVehicle);
    const formattedPlate = formatPlate(initialPlate || (initialVehicle ? initialVehicle.plaka : ''));
    const initMarka = initialVehicle ? initialVehicle.marka : '';
    const initModel = initialVehicle ? initialVehicle.model : '';
    const initYil = initialVehicle && initialVehicle.yil ? String(initialVehicle.yil) : '2026';
    const initTip = initialVehicle && initialVehicle.tip ? initialVehicle.tip : inferVehicleType(initMarka, initModel);

    const knownBrands = Array.from(new Set(ARACLAR.map(v => v.marka).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'tr'));
    const knownModels = Array.from(new Set(ARACLAR.map(v => v.model).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'tr'));

    const presetChipsHtml = QUICK_PRESETS.map((p, i) =>
      `<button type="button" class="add-preset-chip" data-preset-idx="${i}">${escapeHtml(p.label)}</button>`
    ).join('');

    const typeOptionsHtml = VEHICLE_TYPES.map(t =>
      `<option value="${escapeHtml(t)}"${t === initTip ? ' selected' : ''}>${escapeHtml(t)}</option>`
    ).join('');

    resultArea.innerHTML = `
      <form id="inlineAddPlateForm" class="card add-form-card" novalidate>
        <div class="add-form-head">
          <strong>${isEdit ? 'Araç Kaydını Düzenle' : 'Yeni Plaka Kaydı Ekle'}</strong>
          <span class="add-form-sub">Hemen tüm sekmelerde aktif olur</span>
        </div>

        <div class="add-presets-wrap">
          <span class="add-presets-label">Hızlı doldur:</span>
          <div class="add-quick-presets">${presetChipsHtml}</div>
        </div>

        <div class="add-form-grid">
          <div class="add-field full">
            <label for="addPlateField">Plaka</label>
            <input
              id="addPlateField"
              class="add-input add-input-plate"
              type="text"
              value="${escapeHtml(formattedPlate)}"
              placeholder="09 DB 123"
              autocomplete="off"
              autocapitalize="characters"
              required
            />
          </div>

          <div class="add-field">
            <label for="addBrandField">Marka</label>
            <input
              id="addBrandField"
              class="add-input"
              type="text"
              list="addBrandList"
              value="${escapeHtml(initMarka)}"
              placeholder="Örn: BMC"
              autocomplete="off"
              required
            />
            <datalist id="addBrandList">
              ${knownBrands.map(b => `<option value="${escapeHtml(b)}"></option>`).join('')}
            </datalist>
          </div>

          <div class="add-field">
            <label for="addModelField">Model</label>
            <input
              id="addModelField"
              class="add-input"
              type="text"
              list="addModelList"
              value="${escapeHtml(initModel)}"
              placeholder="Örn: PROCITY 12"
              autocomplete="off"
              required
            />
            <datalist id="addModelList">
              ${knownModels.map(m => `<option value="${escapeHtml(m)}"></option>`).join('')}
            </datalist>
          </div>

          <div class="add-field">
            <label for="addYearField">Model Yılı</label>
            <input
              id="addYearField"
              class="add-input"
              type="number"
              inputmode="numeric"
              min="1990"
              max="2035"
              value="${escapeHtml(initYil)}"
              placeholder="2026"
            />
          </div>

          <div class="add-field">
            <label for="addTypeField">Araç Tipi</label>
            <select id="addTypeField" class="add-input">${typeOptionsHtml}</select>
          </div>
        </div>

        <div id="addPlateError" class="add-form-error" role="alert" hidden></div>

        <div class="add-form-actions">
          <button type="submit" class="primary-btn add-submit-btn">${isEdit ? 'Değişiklikleri Kaydet' : 'Sisteme Ekle'}</button>
          <button type="button" id="cancelAddPlateBtn" class="add-cancel-btn">Vazgeç</button>
        </div>
      </form>
    `;

    const form = document.getElementById('inlineAddPlateForm');
    const plateField = document.getElementById('addPlateField');
    const brandField = document.getElementById('addBrandField');
    const modelField = document.getElementById('addModelField');
    const yearField = document.getElementById('addYearField');
    const typeField = document.getElementById('addTypeField');
    const errBox = document.getElementById('addPlateError');
    const cancelBtn = document.getElementById('cancelAddPlateBtn');

    let userTouchedType = isEdit;

    function maybeAutoType() {
      if (userTouchedType || !typeField) return;
      const inferred = inferVehicleType(brandField.value, modelField.value);
      if (VEHICLE_TYPES.includes(inferred)) typeField.value = inferred;
    }

    typeField.addEventListener('change', () => { userTouchedType = true; });
    brandField.addEventListener('input', maybeAutoType);
    modelField.addEventListener('input', maybeAutoType);

    form.querySelectorAll('[data-preset-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = QUICK_PRESETS[Number(btn.dataset.presetIdx)];
        if (!p) return;
        brandField.value = p.marka;
        modelField.value = p.model;
        yearField.value = String(p.yil);
        typeField.value = p.tip;
        userTouchedType = false;
        errBox.hidden = true;
      });
    });

    cancelBtn.addEventListener('click', () => {
      if (isEdit && initialVehicle) {
        showExact(initialVehicle, false);
      } else {
        handleSearch();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errBox.hidden = true;

      const rawPlate = plateField.value.trim();
      const formatted = formatPlate(rawPlate);
      const norm = normalize(formatted);
      const marka = brandField.value.trim();
      const model = modelField.value.trim();
      const yilRaw = yearField.value.trim();
      const yil = yilRaw ? Number(yilRaw) : null;
      const tip = typeField.value || inferVehicleType(marka, model);

      if (!norm || norm.length < 4) {
        errBox.textContent = 'Lütfen geçerli bir plaka yazın (ör. 09 DB 123).';
        errBox.hidden = false;
        plateField.focus();
        return;
      }
      if (!marka) {
        errBox.textContent = 'Lütfen marka bilgisini girin.';
        errBox.hidden = false;
        brandField.focus();
        return;
      }
      if (!model) {
        errBox.textContent = 'Lütfen model bilgisini girin.';
        errBox.hidden = false;
        modelField.focus();
        return;
      }
      if (yilRaw && (!Number.isInteger(yil) || yil < 1990 || yil > 2035)) {
        errBox.textContent = 'Model yılı 1990–2035 arasında olmalıdır.';
        errBox.hidden = false;
        yearField.focus();
        return;
      }

      const duplicate = ARACLAR.find(v => v.plakaBelli !== false && v.norm === norm && v.norm !== editingNorm);
      if (duplicate) {
        errBox.textContent = `${duplicate.plaka} plakası sistemde zaten kayıtlı (${duplicate.marka} ${duplicate.model}).`;
        errBox.hidden = false;
        return;
      }

      const newRecord = {
        plaka: formatted,
        norm,
        marka,
        model,
        tip,
        yil,
        sinif: 'Otobüs',
        adet: 1,
        plakaBelli: true,
        custom: true
      };

      if (isEdit) {
        customVehicles = customVehicles.filter(item => item.norm !== editingNorm);
      }
      customVehicles = customVehicles.filter(item => item.norm !== norm);
      customVehicles.push(newRecord);
      saveCustomVehicles(customVehicles);
      rebuildFleet(true);

      input.value = newRecord.plaka;
      clearBtn.classList.add('visible');
      const liveRec = findByPlate(newRecord.plaka) || newRecord;
      showExact(liveRec, true);
    });

    if (!initMarka) {
      brandField.focus();
    } else {
      modelField.focus();
    }
  }

  function renderListItem(v, idx) {
    const isUnplated = v.plakaBelli === false;
    const leftHtml = isUnplated
      ? `<div class="item-left">
           <span class="item-plate unplated-label">Plaka Belirsiz</span>
           <span class="item-adet">${v.adet} Adet • Yeni Alım</span>
         </div>`
      : `<div class="item-left">
           <span class="item-plate">${escapeHtml(v.plaka)}</span>
           ${v.custom ? '<span class="item-custom-tag">Elle Eklendi</span>' : ''}
         </div>`;

    return `
      <button type="button" class="list-item ${isUnplated ? 'group-item' : ''}" data-idx="${idx}">
        ${leftHtml}
        <div class="item-info">
          <div class="item-brand">${escapeHtml(v.marka)} ${escapeHtml(v.model)}</div>
          <div class="item-sub">${escapeHtml(v.tip || v.sinif)} • ${escapeHtml(yearText(v))}</div>
        </div>
      </button>
    `;
  }

  function bindListClicks(container) {
    container.querySelectorAll('.list-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = ARACLAR[Number(btn.dataset.idx)];
        if (!v) return;
        input.value = v.plakaBelli !== false ? v.plaka : `${v.marka} ${v.model}`;
        clearBtn.classList.add('visible');
        showExact(v, false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderMatches(indexedMatches, query) {
    if (indexedMatches.length === 0) {
      resultArea.innerHTML = `
        <div class="card empty-state">
          <div class="empty-msg">
            <strong>"${escapeHtml(query)}"</strong> için plaka kaydı bulunamadı.
          </div>
          <button type="button" id="openAddPlateBtn" class="add-plate-trigger">
            Eklemek ister misiniz?
          </button>
          <div class="empty-sub">
            <small>Plaka (ör. 09 DJ 638, 700) veya model adı (ör. BMC, Kent, Körüklü) deneyebilirsiniz.</small>
          </div>
        </div>
      `;
      const addBtn = document.getElementById('openAddPlateBtn');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          renderAddPlateForm({ initialPlate: input.value.trim() });
        });
      }
      return;
    }

    if (indexedMatches.length === 1) {
      showExact(indexedMatches[0].v, false);
      return;
    }

    const itemsHtml = indexedMatches.slice(0, 25).map(({ v, idx }) => renderListItem(v, idx)).join('');
    const extra = indexedMatches.length > 25
      ? `<p class="match-header" style="margin-top:10px;text-align:center;">+${indexedMatches.length - 25} sonuç daha var, aramayı daraltın.</p>`
      : '';

    resultArea.innerHTML = `
      <p class="match-header">${indexedMatches.length} eşleşen kayıt</p>
      <div class="list">${itemsHtml}</div>
      ${extra}
    `;
    bindListClicks(resultArea);
  }

  function handleSearch() {
    const raw = input.value.trim();
    clearBtn.classList.toggle('visible', raw.length > 0);

    const q = normalize(raw);
    if (!q) {
      resultArea.innerHTML = '';
      return;
    }

    const exact = findByPlate(raw);
    if (exact) {
      showExact(exact, false);
      return;
    }

    const plateMatches = [];
    ARACLAR.forEach((v, idx) => {
      if (v.plakaBelli !== false && v.norm.includes(q)) {
        plateMatches.push({ v, idx });
      }
    });
    if (plateMatches.length > 0) {
      renderMatches(plateMatches, raw.toUpperCase());
      return;
    }

    const textMatches = [];
    ARACLAR.forEach((v, idx) => {
      const hay = normalize(`${v.marka} ${v.model} ${v.tip || ''} ${yearText(v)}`);
      if (hay.includes(q)) {
        textMatches.push({ v, idx });
      }
    });
    renderMatches(textMatches, raw.toUpperCase());
  }

  function switchTab(name) {
    const isLookup = name === 'lookup';
    const isLive = name === 'live';
    const isRoutes = name === 'routes';
    const isDaily = name === 'daily';

    tabLookup.classList.toggle('active', isLookup);
    tabLive.classList.toggle('active', isLive);
    if (tabRoutes) tabRoutes.classList.toggle('active', isRoutes);
    if (tabDaily) tabDaily.classList.toggle('active', isDaily);

    tabLookup.setAttribute('aria-selected', String(isLookup));
    tabLive.setAttribute('aria-selected', String(isLive));
    if (tabRoutes) tabRoutes.setAttribute('aria-selected', String(isRoutes));
    if (tabDaily) tabDaily.setAttribute('aria-selected', String(isDaily));

    panelLookup.classList.toggle('active', isLookup);
    panelLive.classList.toggle('active', isLive);
    if (panelRoutes) panelRoutes.classList.toggle('active', isRoutes);
    if (panelDaily) panelDaily.classList.toggle('active', isDaily);

    if (isLive) {
      document.dispatchEvent(new CustomEvent('atosis:tab-live'));
    } else if (isRoutes) {
      document.dispatchEvent(new CustomEvent('atosis:tab-routes'));
    } else if (isDaily) {
      document.dispatchEvent(new CustomEvent('atosis:tab-daily'));
    } else {
      document.dispatchEvent(new CustomEvent('atosis:tab-lookup'));
    }
  }

  tabLookup.addEventListener('click', () => switchTab('lookup'));
  tabLive.addEventListener('click', () => switchTab('live'));
  if (tabRoutes) tabRoutes.addEventListener('click', () => switchTab('routes'));
  if (tabDaily) tabDaily.addEventListener('click', () => switchTab('daily'));

  input.addEventListener('input', handleSearch);

  clearBtn.addEventListener('click', () => {
    input.value = '';
    handleSearch();
    input.focus();
  });

  if (panelLookup) {
    panelLookup.querySelectorAll('.chip[data-q]').forEach(chip => {
      chip.addEventListener('click', () => {
        input.value = chip.dataset.q;
        handleSearch();
        input.focus();
      });
    });
  }

  function renderFleet() {
    const indexed = [];
    ARACLAR.forEach((v, idx) => {
      if (activeFilter === 'Tümü') {
        indexed.push({ v, idx });
      } else if (activeFilter === 'Elle Eklenenler') {
        if (v.custom === true) indexed.push({ v, idx });
      } else if (activeFilter === 'Yeni Alımlar (Plakasız)') {
        if (v.plakaBelli === false) indexed.push({ v, idx });
      } else if (`${v.marka} ${v.model}` === activeFilter) {
        indexed.push({ v, idx });
      }
    });

    indexed.sort((a, b) => {
      if (a.v.plakaBelli !== b.v.plakaBelli) return a.v.plakaBelli ? 1 : -1;
      return a.idx - b.idx;
    });

    fleetList.innerHTML = indexed.map(({ v, idx }) => renderListItem(v, idx)).join('');
    bindListClicks(fleetList);
  }

  fleetToggle.addEventListener('click', () => {
    const isOpen = fleetPanel.classList.toggle('open');
    fleetToggle.setAttribute('aria-expanded', String(isOpen));
    fleetToggle.querySelector('.arrow').textContent = isOpen ? '▲' : '▼';
    if (isOpen) renderFleet();
  });

  // İlk açılışta varsa elle eklenmiş araçları ARACLAR dizisine birleştir
  rebuildFleet(false);

  // Expose helper API for live.js & daily-log.js
  window.ATOSIS = {
    normalize,
    formatPlate,
    findByPlate,
    getTypeColor,
    openPlateInLookup(plate) {
      switchTab('lookup');
      input.value = plate;
      handleSearch();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
