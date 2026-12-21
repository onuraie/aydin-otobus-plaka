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

  const addPlateToggle = document.getElementById('addPlateToggle');
  const addPlateToggleLabel = document.getElementById('addPlateToggleLabel');
  const addPlatePanel = document.getElementById('addPlatePanel');
  const addPlateForm = document.getElementById('addPlateForm');
  const newPlateInput = document.getElementById('newPlateInput');
  const newModelSelect = document.getElementById('newModelSelect');
  const newYearInput = document.getElementById('newYearInput');
  const customModelFields = document.getElementById('customModelFields');
  const customBrandInput = document.getElementById('customBrandInput');
  const customModelInput = document.getElementById('customModelInput');
  const customTipInput = document.getElementById('customTipInput');
  const deductUnplatedCheck = document.getElementById('deductUnplatedCheck');
  const addPlateMsg = document.getElementById('addPlateMsg');
  const customPlatesWrap = document.getElementById('customPlatesWrap');
  const customPlatesTitle = document.getElementById('customPlatesTitle');
  const customPlatesList = document.getElementById('customPlatesList');
  const exportDataJsBtn = document.getElementById('exportDataJsBtn');
  const clearCustomPlatesBtn = document.getElementById('clearCustomPlatesBtn');

  const tabLookup = document.getElementById('tabLookup');
  const tabLive = document.getElementById('tabLive');
  const tabRoutes = document.getElementById('tabRoutes');
  const panelLookup = document.getElementById('panelLookup');
  const panelLive = document.getElementById('panelLive');
  const panelRoutes = document.getElementById('panelRoutes');

  // Keep immutable snapshot of base data.js vehicles
  const BASE_ARACLAR = ARACLAR.map(v => ({ ...v }));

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

  function formatTurkishPlate(raw) {
    const clean = normalize(raw);
    const m = clean.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
    if (m) return `${m[1]} ${m[2]} ${m[3]}`;
    return raw.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');
  }

  function loadCustomVehicles() {
    try {
      const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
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

  function buildMergedFleet(forExport = false) {
    const basePlated = BASE_ARACLAR.filter(v => v.plakaBelli !== false).map(v => ({ ...v }));
    const baseUnplated = BASE_ARACLAR.filter(v => v.plakaBelli === false).map(v => ({ ...v }));
    const existingNorms = new Set(basePlated.map(v => v.norm));

    const added = [];
    for (const c of customVehicles) {
      if (!c.norm || existingNorms.has(c.norm)) continue;
      existingNorms.add(c.norm);
      const entry = {
        plaka: c.plaka,
        norm: c.norm,
        marka: c.marka,
        model: c.model,
        tip: c.tip || 'Otobüs',
        yil: c.yil ? Number(c.yil) : 2026,
        sinif: 'Otobüs',
        adet: 1,
        plakaBelli: true
      };
      if (!forExport) entry.custom = true;
      added.push(entry);

      if (c.deductUnplated !== false) {
        const matchU = baseUnplated.find(
          u => u.marka === c.marka && u.model === c.model && (u.adet || 0) > 0
        );
        if (matchU) matchU.adet -= 1;
      }
    }

    return [...basePlated, ...added, ...baseUnplated.filter(u => (u.adet || 0) > 0)];
  }

  function renderFilterButtons() {
    const modelOrder = Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort((a, b) => a.localeCompare(b, 'tr'));
    const hasUnplated = ARACLAR.some(v => v.plakaBelli === false);
    const filters = hasUnplated
      ? ['Tümü', 'Yeni Alımlar (Plakasız)', ...modelOrder]
      : ['Tümü', ...modelOrder];

    if (!filters.includes(activeFilter)) activeFilter = 'Tümü';

    filterRow.innerHTML = filters.map(b => `
      <button type="button" class="filter-btn ${b === activeFilter ? 'active' : ''}" data-filter="${b}">${b}</button>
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

  function renderCustomPlatesSection() {
    if (!customPlatesWrap || !customPlatesList) return;
    const baseNorms = new Set(BASE_ARACLAR.filter(v => v.plakaBelli !== false).map(v => v.norm));
    const activeCustom = customVehicles.filter(c => c.norm && !baseNorms.has(c.norm));

    if (addPlateToggleLabel) {
      addPlateToggleLabel.textContent = activeCustom.length > 0
        ? `＋ Yeni Plaka Ekle (${activeCustom.length} yerel kayıt)`
        : '＋ Yeni Plaka Ekle';
    }

    if (activeCustom.length === 0) {
      customPlatesWrap.hidden = true;
      customPlatesList.innerHTML = '';
      return;
    }

    customPlatesWrap.hidden = false;
    if (customPlatesTitle) {
      customPlatesTitle.textContent = `Bu Cihazda Eklenenler (${activeCustom.length})`;
    }

    customPlatesList.innerHTML = activeCustom.map(c => `
      <div class="custom-plate-row">
        <div class="custom-plate-info">
          <span class="custom-plate-badge">${c.plaka}</span>
          <span>${c.marka} ${c.model} • ${c.yil || 2026}</span>
        </div>
        <button type="button" class="custom-del-btn" data-del-norm="${c.norm}" title="Sil">Sil</button>
      </div>
    `).join('');

    customPlatesList.querySelectorAll('[data-del-norm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.delNorm;
        customVehicles = customVehicles.filter(c => c.norm !== target);
        saveCustomVehicles(customVehicles);
        rebuildFleet();
        if (addPlateMsg) {
          addPlateMsg.textContent = 'Kayıt silindi.';
          addPlateMsg.className = 'save-msg';
        }
      });
    });
  }

  function rebuildFleet() {
    const merged = buildMergedFleet(false);
    ARACLAR.length = 0;
    ARACLAR.push(...merged);

    const totalVehicles = ARACLAR.reduce((sum, v) => sum + (v.adet || 1), 0);
    const platedCount = ARACLAR.filter(v => v.plakaBelli !== false).length;

    countLabel.textContent = `${totalVehicles} araç (${platedCount} plakalı)`;
    fleetToggleLabel.textContent = `Tüm Filo Listesini Gör (${totalVehicles} Araç)`;

    renderFilterButtons();
    renderCustomPlatesSection();

    if (fleetPanel.classList.contains('open')) {
      renderFleet();
    }
    if (input.value.trim()) {
      handleSearch();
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
    if (t.includes('5.85') || t.includes('minibüs')) return '#d97706';
    return '#475569';
  }

  function yearText(v) {
    if (v.yil) return String(v.yil);
    return v.yilEtiket || '-';
  }

  function renderExact(v) {
    const isUnplated = v.plakaBelli === false;
    const platePill = isUnplated
      ? `<div class="plate-pill unplated">Plaka Belirsiz</div><div class="count-pill">${v.adet} Adet</div>`
      : `<div class="plate-pill"><span class="mini-tr">TR</span>${v.plaka}</div>${v.custom ? '<div class="count-pill local-pill">Yerel Kayıt</div>' : ''}`;

    return `
      <div class="card card-exact" role="region" aria-live="polite">
        <div class="pill-row">${platePill}</div>
        <div class="brand-label">Marka</div>
        <div class="brand-value">${v.marka}</div>
        <div class="model-value">${v.model}</div>
        <div class="meta-row">
          <div class="meta-item full">
            <span>Araç Tipi</span>
            <strong>${v.tip || v.sinif || '-'}</strong>
          </div>
          <div class="meta-item">
            <span>Model Yılı</span>
            <strong>${yearText(v)}</strong>
          </div>
          <div class="meta-item">
            <span>${isUnplated ? 'Filo Adedi' : 'EGM Sınıfı'}</span>
            <strong>${isUnplated ? `${v.adet} Adet` : (v.sinif || '-')}</strong>
          </div>
        </div>
      </div>
    `;
  }

  function renderListItem(v, idx) {
    const isUnplated = v.plakaBelli === false;
    const leftHtml = isUnplated
      ? `<div class="item-left">
           <span class="item-plate unplated-label">Plaka Belirsiz</span>
           <span class="item-adet">${v.adet} Adet • Yeni Alım</span>
         </div>`
      : `<div class="item-left">
           <span class="item-plate">${v.plaka}</span>
         </div>`;

    return `
      <button type="button" class="list-item ${isUnplated ? 'group-item' : ''}" data-idx="${idx}">
        ${leftHtml}
        <div class="item-info">
          <div class="item-brand">${v.marka} ${v.model}${v.custom ? ' <span class="local-dot">• Yerel</span>' : ''}</div>
          <div class="item-sub">${v.tip || v.sinif} • ${yearText(v)}</div>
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
        resultArea.innerHTML = renderExact(v);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderMatches(indexedMatches, query) {
    if (indexedMatches.length === 0) {
      resultArea.innerHTML = `
        <div class="card empty-state">
          <strong>"${query}"</strong> ile eşleşen araç bulunamadı.<br/>
          <small>Plaka (ör. 09 DJ 638, 700) veya model adı (ör. BMC, Kent, Körüklü) deneyebilirsiniz.</small>
        </div>
      `;
      return;
    }

    if (indexedMatches.length === 1) {
      resultArea.innerHTML = renderExact(indexedMatches[0].v);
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
      resultArea.innerHTML = renderExact(exact);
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

    tabLookup.classList.toggle('active', isLookup);
    tabLive.classList.toggle('active', isLive);
    if (tabRoutes) tabRoutes.classList.toggle('active', isRoutes);

    tabLookup.setAttribute('aria-selected', String(isLookup));
    tabLive.setAttribute('aria-selected', String(isLive));
    if (tabRoutes) tabRoutes.setAttribute('aria-selected', String(isRoutes));

    panelLookup.classList.toggle('active', isLookup);
    panelLive.classList.toggle('active', isLive);
    if (panelRoutes) panelRoutes.classList.toggle('active', isRoutes);

    if (isLive) {
      document.dispatchEvent(new CustomEvent('atosis:tab-live'));
    } else if (isRoutes) {
      document.dispatchEvent(new CustomEvent('atosis:tab-routes'));
    } else {
      document.dispatchEvent(new CustomEvent('atosis:tab-lookup'));
    }
  }

  tabLookup.addEventListener('click', () => switchTab('lookup'));
  tabLive.addEventListener('click', () => switchTab('live'));
  if (tabRoutes) tabRoutes.addEventListener('click', () => switchTab('routes'));

  input.addEventListener('input', handleSearch);

  clearBtn.addEventListener('click', () => {
    input.value = '';
    handleSearch();
    input.focus();
  });

  document.querySelectorAll('#panelLookup .quick-chips .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.q;
      handleSearch();
      input.focus();
    });
  });

  // Fleet browser
  function renderFleet() {
    const indexed = [];
    ARACLAR.forEach((v, idx) => {
      if (activeFilter === 'Tümü') {
        indexed.push({ v, idx });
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

  // Manual Plate Entry Events
  if (addPlateToggle && addPlatePanel) {
    addPlateToggle.addEventListener('click', () => {
      const isOpen = addPlatePanel.classList.toggle('open');
      addPlateToggle.setAttribute('aria-expanded', String(isOpen));
      addPlateToggle.querySelector('.arrow').textContent = isOpen ? '▲' : '▼';
      if (isOpen && newPlateInput) newPlateInput.focus();
    });
  }

  if (newModelSelect && customModelFields) {
    newModelSelect.addEventListener('change', () => {
      const isCustom = newModelSelect.value === 'CUSTOM';
      customModelFields.hidden = !isCustom;
      if (deductUnplatedCheck) {
        const val = newModelSelect.value;
        deductUnplatedCheck.checked = val.startsWith('BMC|PROCITY 12') || val.startsWith('Otokar|Kent LF');
      }
    });
  }

  if (addPlateForm) {
    addPlateForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawPlate = (newPlateInput ? newPlateInput.value : '').trim();
      const norm = normalize(rawPlate);
      if (norm.length < 5) {
        addPlateMsg.textContent = 'Geçerli bir plaka girin (ör. 09 DB 123).';
        addPlateMsg.className = 'save-msg err';
        return;
      }

      if (findByPlate(norm)) {
        addPlateMsg.textContent = 'Bu plaka zaten listede mevcut.';
        addPlateMsg.className = 'save-msg err';
        return;
      }

      let marka = '';
      let model = '';
      let tip = 'Otobüs';

      if (newModelSelect.value === 'CUSTOM') {
        marka = (customBrandInput.value || '').trim();
        model = (customModelInput.value || '').trim();
        tip = (customTipInput.value || '').trim() || 'Otobüs';
        if (!marka || !model) {
          addPlateMsg.textContent = 'Marka ve model alanlarını doldurun.';
          addPlateMsg.className = 'save-msg err';
          return;
        }
      } else {
        [marka, model, tip] = newModelSelect.value.split('|');
      }

      const yil = Number(newYearInput ? newYearInput.value : 2026) || 2026;
      const plaka = formatTurkishPlate(rawPlate);
      const deductUnplated = Boolean(deductUnplatedCheck && deductUnplatedCheck.checked);

      customVehicles.push({ plaka, norm, marka, model, tip, yil, deductUnplated });
      saveCustomVehicles(customVehicles);
      rebuildFleet();

      newPlateInput.value = '';
      newPlateInput.focus();
      addPlateMsg.textContent = `✓ ${plaka} (${marka} ${model}) eklendi!`;
      addPlateMsg.className = 'save-msg ok';
    });
  }

  if (exportDataJsBtn) {
    exportDataJsBtn.addEventListener('click', () => {
      const merged = buildMergedFleet(true);
      const content = `const ARACLAR = ${JSON.stringify(merged)};\n`;
      const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'data.js';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (addPlateMsg) {
        addPlateMsg.textContent = '✓ Güncel data.js indirildi.';
        addPlateMsg.className = 'save-msg ok';
      }
    });
  }

  if (clearCustomPlatesBtn) {
    clearCustomPlatesBtn.addEventListener('click', () => {
      if (!confirm('Bu cihazda elle eklenen tüm yerel plakalar silinsin mi?')) return;
      customVehicles = [];
      saveCustomVehicles(customVehicles);
      rebuildFleet();
      if (addPlateMsg) {
        addPlateMsg.textContent = 'Yerel kayıtlar temizlendi.';
        addPlateMsg.className = 'save-msg';
      }
    });
  }

  // Initial fleet build (merges data.js + localStorage)
  rebuildFleet();

  // Expose helper API for live.js
  window.ATOSIS = {
    normalize,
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
