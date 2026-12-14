(() => {
  const input = document.getElementById('plateInput');
  const clearBtn = document.getElementById('clearBtn');
  const resultArea = document.getElementById('resultArea');
  const fleetToggle = document.getElementById('fleetToggle');
  const fleetPanel = document.getElementById('fleetPanel');
  const fleetList = document.getElementById('fleetList');
  const filterRow = document.getElementById('filterRow');
  const countLabel = document.getElementById('countLabel');

  countLabel.textContent = `${ARACLAR.length} kayıtlı araç`;

  function normalize(str) {
    return (str || '')
      .toLocaleUpperCase('tr-TR')
      .replace(/İ/g, 'I')
      .replace(/[^A-Z0-9]/g, '');
  }

  function renderExact(v) {
    return `
      <div class="card card-exact" role="region" aria-live="polite">
        <div class="plate-pill"><span class="mini-tr">TR</span>${v.plaka}</div>
        <div class="brand-label">Marka</div>
        <div class="brand-value">${v.marka}</div>
        <div class="model-value">${v.model}</div>
        <div class="meta-row">
          <div class="meta-item">
            <span>Model Yılı</span>
            <strong>${v.yil ?? '-'}</strong>
          </div>
          <div class="meta-item">
            <span>Araç Sınıfı</span>
            <strong>${v.sinif || '-'}</strong>
          </div>
        </div>
      </div>
    `;
  }

  function renderMatches(matches, query) {
    if (matches.length === 0) {
      resultArea.innerHTML = `
        <div class="card empty-state">
          <strong>"${query}"</strong> ile eşleşen araç bulunamadı.<br/>
          <small>Sadece son rakamları (ör. 700) veya tam plakayı (ör. 09 DB 700) deneyebilirsiniz.</small>
        </div>
      `;
      return;
    }

    if (matches.length === 1) {
      resultArea.innerHTML = renderExact(matches[0]);
      return;
    }

    const itemsHtml = matches.slice(0, 25).map(v => `
      <button type="button" class="list-item" data-plate="${v.plaka}">
        <div class="item-plate">${v.plaka}</div>
        <div class="item-info">
          <div class="item-brand">${v.marka} ${v.model}</div>
          <div class="item-sub">${v.yil ?? '-'} • ${v.sinif}</div>
        </div>
      </button>
    `).join('');

    const extra = matches.length > 25 ? `<p class="match-header" style="margin-top:10px;text-align:center;">+${matches.length - 25} sonuç daha var, aramayı daraltın.</p>` : '';

    resultArea.innerHTML = `
      <p class="match-header">${matches.length} eşleşen araç</p>
      <div class="list">${itemsHtml}</div>
      ${extra}
    `;

    resultArea.querySelectorAll('.list-item').forEach(btn => {
      btn.addEventListener('click', () => {
        input.value = btn.dataset.plate;
        handleSearch();
      });
    });
  }

  function handleSearch() {
    const raw = input.value.trim();
    clearBtn.classList.toggle('visible', raw.length > 0);

    const q = normalize(raw);
    if (!q) {
      resultArea.innerHTML = '';
      return;
    }

    // 1. Exact match check (full plate OR 09 + query)
    const exact = ARACLAR.find(v => v.norm === q || v.norm === '09' + q);
    if (exact) {
      resultArea.innerHTML = renderExact(exact);
      return;
    }

    // 2. Partial match on normalized plate
    const matches = ARACLAR.filter(v => v.norm.includes(q));
    renderMatches(matches, raw.toUpperCase());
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
  const brands = ['Tümü', ...Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort()];

  function renderFleet() {
    const filtered = activeFilter === 'Tümü'
      ? ARACLAR
      : ARACLAR.filter(v => `${v.marka} ${v.model}` === activeFilter);

    fleetList.innerHTML = filtered.map(v => `
      <button type="button" class="list-item" data-plate="${v.plaka}">
        <div class="item-plate">${v.plaka}</div>
        <div class="item-info">
          <div class="item-brand">${v.marka} ${v.model}</div>
          <div class="item-sub">${v.yil ?? '-'} • ${v.sinif}</div>
        </div>
      </button>
    `).join('');

    fleetList.querySelectorAll('.list-item').forEach(btn => {
      btn.addEventListener('click', () => {
        input.value = btn.dataset.plate;
        handleSearch();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  filterRow.innerHTML = brands.map(b => `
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

  // Register offline Service Worker (if served via HTTPS/localhost)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
