(() => {
  const CUSTOM_STORAGE_KEY = 'atosis_custom_vehicles_v1';
  const GH_TOKEN_KEY = 'atosis_gh_token_v1';
  const GH_REPO_KEY = 'atosis_gh_repo_v1';
  const LOGS_REPO_KEY = 'atosis_logs_repo';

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

  // --- UTF-8 güvenli Base64 yardımcıları (GitHub Contents API için) ---
  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function cleanRepoSlug(raw) {
    return String(raw || '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
  }

  function detectGitHubRepo() {
    try {
      const saved = localStorage.getItem(GH_REPO_KEY) || localStorage.getItem(LOGS_REPO_KEY);
      if (saved && saved.trim()) return cleanRepoSlug(saved);
    } catch (_) {}

    const cfgRepo = (window.ATOSIS_CONFIG && window.ATOSIS_CONFIG.LOGS_REPO)
      ? cleanRepoSlug(window.ATOSIS_CONFIG.LOGS_REPO)
      : '';
    if (cfgRepo) return cfgRepo;

    const host = (location.hostname || '').toLowerCase();
    if (host.endsWith('.github.io')) {
      const owner = host.slice(0, -'.github.io'.length);
      const segs = (location.pathname || '').split('/').filter(Boolean);
      const repo = segs.length > 0 ? segs[0] : `${owner}.github.io`;
      if (owner && repo) return `${owner}/${repo}`;
    }
    return '';
  }

  function getSavedToken() {
    try {
      return (localStorage.getItem(GH_TOKEN_KEY) || '').trim();
    } catch (_) {
      return '';
    }
  }

  function saveGitHubCreds(token, repo) {
    try {
      if (token) localStorage.setItem(GH_TOKEN_KEY, token.trim());
      else localStorage.removeItem(GH_TOKEN_KEY);
      if (repo) localStorage.setItem(GH_REPO_KEY, cleanRepoSlug(repo));
    } catch (_) {}
  }

  function clearGitHubToken() {
    try {
      localStorage.removeItem(GH_TOKEN_KEY);
    } catch (_) {}
  }

  // GitHub'daki data.js dosyasını doğrudan okuyup yeni plakayı ekleyerek commit atar
  async function commitVehicleToGitHub(newRecord, token, repo) {
    const cleanRepo = cleanRepoSlug(repo);
    if (!cleanRepo || !cleanRepo.includes('/')) {
      throw new Error('GitHub depo adı geçersiz (ör. kullanici/depo-adi).');
    }
    if (!token) {
      throw new Error('Kalıcı kayıt için GitHub erişim anahtarı (token) gerekli.');
    }

    const apiUrl = `https://api.github.com/repos/${cleanRepo}/contents/data.js`;
    const headers = {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28'
    };

    for (let attempt = 1; attempt <= 2; attempt++) {
      // 1. Güncel data.js dosyasını ve SHA değerini çek
      const getResp = await fetch(apiUrl, { headers, cache: 'no-store' });
      if (!getResp.ok) {
        if (getResp.status === 401) throw new Error('GitHub anahtarı geçersiz veya süresi dolmuş.');
        if (getResp.status === 403) throw new Error('GitHub anahtarının bu depoda yazma izni yok (Contents: Read & write gerekli).');
        if (getResp.status === 404) throw new Error(`"${cleanRepo}" deposunda data.js bulunamadı.`);
        throw new Error(`GitHub okuma hatası (HTTP ${getResp.status}).`);
      }

      const fileMeta = await getResp.json();
      const rawJs = base64ToUtf8(fileMeta.content || '');
      const m = rawJs.trim().match(/^(const\s+ARACLAR\s*=\s*)(\[[\s\S]*\])(\s*;?\s*)$/);
      if (!m) {
        throw new Error('GitHub üzerindeki data.js biçimi çözümlenemedi.');
      }

      const remoteList = JSON.parse(m[2]);
      const plated = remoteList.filter(v => v.plakaBelli !== false);
      const unplated = remoteList.filter(v => v.plakaBelli === false);

      const exists = plated.find(v => normalize(v.norm || v.plaka) === newRecord.norm);
      if (exists) {
        return { alreadyExisted: true, record: exists };
      }

      const cleanRecord = {
        plaka: newRecord.plaka,
        norm: newRecord.norm,
        marka: newRecord.marka,
        model: newRecord.model,
        tip: newRecord.tip,
        yil: newRecord.yil,
        sinif: newRecord.sinif || 'Otobüs',
        adet: 1,
        plakaBelli: true
      };
      plated.push(cleanRecord);

      // Eşleşen plakasız yeni alım kontenjanından 1 düş
      const key = normalize(`${cleanRecord.marka} ${cleanRecord.model}`);
      const matchUnp = unplated.find(u => Number(u.adet) > 0 && normalize(`${u.marka} ${u.model}`) === key);
      if (matchUnp) matchUnp.adet = Number(matchUnp.adet) - 1;

      const updatedList = [...plated, ...unplated.filter(u => Number(u.adet) > 0)];
      const updatedJs = `const ARACLAR = ${JSON.stringify(updatedList)};\n`;

      // 2. Güncellenmiş data.js dosyasını GitHub'a yaz (commit)
      const putResp = await fetch(apiUrl, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `fleet: ${cleanRecord.plaka} (${cleanRecord.marka} ${cleanRecord.model}) eklendi`,
          content: utf8ToBase64(updatedJs),
          sha: fileMeta.sha
        })
      });

      if (putResp.status === 409 && attempt === 1) {
        // Eş zamanlı güncelleme çakışması -> bir kez yeniden dene
        continue;
      }

      if (!putResp.ok) {
        let detail = '';
        try {
          const errJson = await putResp.json();
          if (errJson && errJson.message) detail = ` (${errJson.message})`;
        } catch (_) {}
        if (putResp.status === 401) throw new Error('GitHub anahtarı geçersiz veya süresi dolmuş.');
        if (putResp.status === 403) throw new Error('Yazma izni reddedildi. Token ayarında "Contents: Read and write" seçili olmalı.');
        throw new Error(`GitHub kayıt hatası (HTTP ${putResp.status})${detail}`);
      }

      return { alreadyExisted: false, record: cleanRecord, totalPlated: plated.length };
    }

    throw new Error('Güncelleme çakışması oluştu, lütfen tekrar deneyin.');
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
          custom: true,
          synced: Boolean(v.synced)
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

  function renderFilterButtons() {
    const hasUnplated = ARACLAR.some(v => v.plakaBelli === false);
    const modelOrder = Array.from(new Set(ARACLAR.map(v => `${v.marka} ${v.model}`))).sort((a, b) => a.localeCompare(b, 'tr'));
    const filters = ['Tümü'];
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

    // GitHub'daki data.js artık bu plakayı içeriyorsa yerel tampon kaydını sessizce temizle
    const pruned = customVehicles.filter(cv => cv.norm && !baseNorms.has(cv.norm));
    if (pruned.length !== customVehicles.length) {
      customVehicles = pruned;
      saveCustomVehicles(customVehicles);
    }

    const effectiveCustom = [];
    const seenCustom = new Set();

    customVehicles.forEach(cv => {
      if (!cv.norm || baseNorms.has(cv.norm) || seenCustom.has(cv.norm)) return;
      seenCustom.add(cv.norm);
      effectiveCustom.push({ ...cv, custom: true, plakaBelli: true, adet: 1 });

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

  function renderExactHtml(v, savedMsg = '') {
    const isUnplated = v.plakaBelli === false;
    const isLocalOnly = v.custom === true && !v.synced;
    const isSyncedPending = v.custom === true && v.synced === true;

    const statusPill = isSyncedPending
      ? '<div class="custom-pill">GitHub\'a Kaydedildi</div>'
      : (isLocalOnly ? '<div class="count-pill">Yerel Kayıt</div>' : '');

    const platePill = isUnplated
      ? `<div class="plate-pill unplated">Plaka Belirsiz</div><div class="count-pill">${v.adet} Adet</div>`
      : `<div class="plate-pill"><span class="mini-tr">TR</span>${escapeHtml(v.plaka)}</div>${statusPill}`;

    const noticeHtml = savedMsg
      ? `<div class="add-saved-banner" role="status">${escapeHtml(savedMsg)}</div>`
      : '';

    const localActionsHtml = isLocalOnly
      ? `<div class="exact-actions">
           <button type="button" class="exact-action-btn" id="syncLocalBtn">GitHub'a Gönder</button>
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
        ${localActionsHtml}
      </div>
    `;
  }

  function showExact(v, savedMsg = '') {
    resultArea.innerHTML = renderExactHtml(v, savedMsg);

    if (v.custom === true && !v.synced) {
      const syncBtn = document.getElementById('syncLocalBtn');
      const deleteBtn = document.getElementById('deleteCustomBtn');

      if (syncBtn) {
        syncBtn.addEventListener('click', () => {
          renderAddPlateForm({ initialPlate: v.plaka, initialVehicle: v });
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

  function renderAddPlateForm({ initialPlate = '', initialVehicle = null }) {
    const formattedPlate = formatPlate(initialPlate || (initialVehicle ? initialVehicle.plaka : ''));
    const initMarka = initialVehicle ? initialVehicle.marka : '';
    const initModel = initialVehicle ? initialVehicle.model : '';
    const initYil = initialVehicle && initialVehicle.yil ? String(initialVehicle.yil) : '2026';
    const initTip = initialVehicle && initialVehicle.tip ? initialVehicle.tip : inferVehicleType(initMarka, initModel);

    const savedToken = getSavedToken();
    const detectedRepo = detectGitHubRepo();
    const hasSavedToken = Boolean(savedToken);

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
          <strong>Yeni Plaka Kaydı Ekle</strong>
          <span class="add-form-sub">GitHub data.js listesine kalıcı işlenir</span>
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

        <div class="gh-auth-section">
          ${hasSavedToken ? `
            <div id="ghConnectedBar" class="gh-connected-bar">
              <span>✓ GitHub kalıcı kayıt bağlı <strong>(${escapeHtml(detectedRepo || 'depo seçin')})</strong></span>
              <button type="button" id="ghChangeCredsBtn" class="link-btn">Değiştir</button>
            </div>
          ` : ''}
          <div id="ghCredsFields" class="gh-creds-fields"${hasSavedToken && detectedRepo ? ' hidden' : ''}>
            <div class="add-field full">
              <label for="ghTokenField">GitHub Yazma Anahtarı (bir kez girilir, cihazda saklanır)</label>
              <input
                id="ghTokenField"
                class="add-input add-input-token"
                type="password"
                value="${escapeHtml(savedToken)}"
                placeholder="github_pat_..."
                autocomplete="off"
              />
            </div>
            <div class="add-field full">
              <label for="ghRepoField">GitHub Deposu (GitHub Pages'te otomatik algılanır)</label>
              <input
                id="ghRepoField"
                class="add-input"
                type="text"
                value="${escapeHtml(detectedRepo)}"
                placeholder="kullanici/depo-adi"
                autocomplete="off"
              />
            </div>
            ${hasSavedToken ? `<button type="button" id="ghClearTokenBtn" class="link-btn gh-clear-link">Kayıtlı anahtarı sil</button>` : ''}
          </div>
        </div>

        <div id="addPlateError" class="add-form-error" role="alert" hidden></div>

        <div class="add-form-actions">
          <button type="submit" id="addSubmitBtn" class="primary-btn add-submit-btn">Sisteme Ekle</button>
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
    const tokenField = document.getElementById('ghTokenField');
    const repoField = document.getElementById('ghRepoField');
    const ghCredsFields = document.getElementById('ghCredsFields');
    const ghConnectedBar = document.getElementById('ghConnectedBar');
    const ghChangeCredsBtn = document.getElementById('ghChangeCredsBtn');
    const ghClearTokenBtn = document.getElementById('ghClearTokenBtn');
    const submitBtn = document.getElementById('addSubmitBtn');
    const errBox = document.getElementById('addPlateError');
    const cancelBtn = document.getElementById('cancelAddPlateBtn');

    let userTouchedType = Boolean(initialVehicle);

    function maybeAutoType() {
      if (userTouchedType || !typeField) return;
      const inferred = inferVehicleType(brandField.value, modelField.value);
      if (VEHICLE_TYPES.includes(inferred)) typeField.value = inferred;
    }

    typeField.addEventListener('change', () => { userTouchedType = true; });
    brandField.addEventListener('input', maybeAutoType);
    modelField.addEventListener('input', maybeAutoType);

    if (ghChangeCredsBtn && ghCredsFields) {
      ghChangeCredsBtn.addEventListener('click', () => {
        ghCredsFields.hidden = !ghCredsFields.hidden;
      });
    }

    if (ghClearTokenBtn) {
      ghClearTokenBtn.addEventListener('click', () => {
        clearGitHubToken();
        if (tokenField) tokenField.value = '';
        if (ghConnectedBar) ghConnectedBar.hidden = true;
        if (ghCredsFields) ghCredsFields.hidden = false;
      });
    }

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
      if (initialVehicle) showExact(initialVehicle, '');
      else handleSearch();
    });

    form.addEventListener('submit', async (e) => {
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
      const token = (tokenField ? tokenField.value : getSavedToken()).trim();
      const repo = cleanRepoSlug((repoField ? repoField.value : '') || detectGitHubRepo());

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
      if (!token) {
        if (ghCredsFields) ghCredsFields.hidden = false;
        errBox.textContent = 'Listeyi kalıcı güncellemek için GitHub yazma anahtarınızı bir kez girin.';
        errBox.hidden = false;
        if (tokenField) tokenField.focus();
        return;
      }
      if (!repo || !repo.includes('/')) {
        if (ghCredsFields) ghCredsFields.hidden = false;
        errBox.textContent = 'GitHub depo adını "kullanici/depo-adi" şeklinde yazın.';
        errBox.hidden = false;
        if (repoField) repoField.focus();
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
        custom: true,
        synced: true
      };

      submitBtn.disabled = true;
      cancelBtn.disabled = true;
      submitBtn.textContent = 'GitHub listesine ekleniyor...';

      try {
        const res = await commitVehicleToGitHub(newRecord, token, repo);
        saveGitHubCreds(token, repo);

        const finalRec = res.alreadyExisted
          ? { ...res.record, custom: true, synced: true }
          : newRecord;

        customVehicles = customVehicles.filter(item => item.norm !== finalRec.norm);
        customVehicles.push(finalRec);
        saveCustomVehicles(customVehicles);
        rebuildFleet(true);

        input.value = finalRec.plaka;
        clearBtn.classList.add('visible');
        const liveRec = findByPlate(finalRec.plaka) || finalRec;
        const msg = res.alreadyExisted
          ? `ℹ ${finalRec.plaka} GitHub listesinde zaten kayıtlıydı, ekrana alındı.`
          : `✓ ${finalRec.plaka} GitHub'daki data.js dosyasına kalıcı olarak eklendi! (~1 dk içinde herkeste güncellenir)`;
        showExact(liveRec, msg);
      } catch (err) {
        submitBtn.disabled = false;
        cancelBtn.disabled = false;
        submitBtn.textContent = 'Sisteme Ekle';
        if (ghCredsFields && (err.message.includes('anahtar') || err.message.includes('depo') || err.message.includes('izin'))) {
          ghCredsFields.hidden = false;
        }
        errBox.textContent = err.message || 'GitHub güncellemesi başarısız oldu.';
        errBox.hidden = false;
      }
    });

    if (!initMarka) {
      brandField.focus();
    } else if (!hasSavedToken && tokenField) {
      tokenField.focus();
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
           ${v.custom && v.synced ? '<span class="item-custom-tag">Yeni Eklendi</span>' : ''}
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
        showExact(v, '');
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
      showExact(indexedMatches[0].v, '');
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
      showExact(exact, '');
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

  rebuildFleet(false);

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
