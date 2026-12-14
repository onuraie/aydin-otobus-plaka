(() => {
  const input = document.getElementById('plateInput');
  const clearBtn = document.getElementById('clearBtn');
  const resultArea = document.getElementById('resultArea');
  const fleetToggle = document.getElementById('fleetToggle');
  const fleetToggleLabel = document.getElementById('fleetToggleLabel');
  const fleetPanel = document.getElementById('fleetPanel');
  const fleetList = document.getElementById('fleetList');
  const filterRow = document.getElementById('filterRow');
  const countLabel = document.getElementById('countLabel');

  const totalVehicles = ARACLAR.reduce((sum, v) => sum + (v.adet || 1), 0);
  const platedCount = ARACLAR.filter(v => v.plakaBelli !== false).length;

  countLabel.textContent = `${totalVehicles} araç (${platedCount} plakalı)`;
  fleetToggleLabel.textContent = `Tüm Filo Listesini Gör (${totalVehicles} Araç)`;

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

  function yearText(v) {
    if (v.yil) return String(v.yil);
    return v.yilEtiket || '-';
  }

  function renderExact(v) {
    const isUnplated = v.plakaBelli === false;
    const platePill = isUnplated
      ? `<div class="plate-pill unplated">Plaka Belirsiz</div><div class="count-pill">${v.adet} Adet</div>`
      : `<div class="plate-pill"><span class="mini-tr">TR</span>${v.plaka}</div>`;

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
          <div class="item-brand">${v.marka} ${v.model}</div>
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
        if (v.plakaBelli !== false) {
          input.value = v.plaka;
          clearBtn.classList.add('visible');
        } else {
          input.value = `${v.marka} ${v.model}`;
          clearBtn.classList.add('visible');
        }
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

    // 1. Exact plate match (full plate or 09 + query)
    const exact = ARACLAR.find(v => v.plakaBelli !== false && (v.norm === q || v.norm === '09' + q));
    if (exact) {
      resultArea.innerHTML = renderExact(exact);
      return;
    }

    // 2. Partial plate match first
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

    // 3. Fallback: search by brand, model, type or year (helps find unplated / fleet groups too)
    const textMatches = [];
    ARACLAR.forEach((v, idx) => {
      const hay = normalize(`${v.marka} ${v.model} ${v.tip || ''} ${yearText(v)}`);
      if (hay.includes(q)) {
        textMatches.push({ v, idx });
      }
    });
    renderMatches(textMatches, raw.toUpperCase());
  }

  input.addEventListener('input', handleSearch);

  clearBtn.addEventListener('click', () => {
    input.value = '';
    handleSearch();
    input.focus();
  });

  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.q;
      handleSearch();
      input.focus();
    });
  });

  // Fleet browser
  let activeFilter = 'Tümü';
  const modelOrder = Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort((a, b) => a.localeCompare(b, 'tr'));
  const filters = ['Tümü', 'Yeni Alımlar (Plakasız)', ...modelOrder];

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

    // Show grouped/unplated items at top when viewing Tümü or matching model so they are easy to spot
    indexed.sort((a, b) => {
      if (a.v.plakaBelli !== b.v.plakaBelli) return a.v.plakaBelli ? 1 : -1;
      return a.idx - b.idx;
    });

    fleetList.innerHTML = indexed.map(({ v, idx }) => renderListItem(v, idx)).join('');
    bindListClicks(fleetList);
  }

  filterRow.innerHTML = filters.map(b => `
    <button type="button" class="filter-btn ${b === 'Tümü' ? 'active' : ''}" data-filter="${b}">${b}</button>
  `).join('');

  filterRow.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filterRow.querySelectorAll('.filter-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      renderFleet();
    });
  });

  fleetToggle.addEventListener('click', () => {
    const isOpen = fleetPanel.classList.toggle('open');
    fleetToggle.setAttribute('aria-expanded', String(isOpen));
    fleetToggle.querySelector('.arrow').textContent = isOpen ? '▲' : '▼';
    if (isOpen && !fleetList.innerHTML) renderFleet();
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
