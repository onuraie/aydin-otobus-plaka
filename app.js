(() => {
  const PENDING_SYNC_KEY = 'atosis_synced_patches_v2';
  const WORKER_STORAGE_KEY = 'atosis_worker_url';
  const ADMIN_SESSION_KEY = 'atosis_admin_session_v1';

  const input = document.getElementById('plateInput');
  const clearBtn = document.getElementById('clearBtn');
  const resultArea = document.getElementById('resultArea');
  const fleetToggle = document.getElementById('fleetToggle');
  const fleetToggleLabel = document.getElementById('fleetToggleLabel');
  const fleetPanel = document.getElementById('fleetPanel');
  const fleetList = document.getElementById('fleetList');
  const filterRow = document.getElementById('filterRow');
  const countLabel = document.getElementById('countLabel');
  const topFleetBadge = document.getElementById('topFleetBadge');
  const fleetSummaryStrip = document.getElementById('fleetSummaryStrip');
  const fleetShowingCount = document.getElementById('fleetShowingCount');

  const tabLookup = document.getElementById('tabLookup');
  const tabLive = document.getElementById('tabLive');
  const tabRoutes = document.getElementById('tabRoutes');
  const tabDaily = document.getElementById('tabDaily');
  const panelLookup = document.getElementById('panelLookup');
  const panelLive = document.getElementById('panelLive');
  const panelRoutes = document.getElementById('panelRoutes');
  const panelDaily = document.getElementById('panelDaily');

  // Admin modal elemanları
  const adminFooterBtn = document.getElementById('adminFooterBtn');
  const adminModal = document.getElementById('adminLoginModal');
  const adminModalCloseBtn = document.getElementById('adminModalCloseBtn');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminUserInput = document.getElementById('adminUserInput');
  const adminPassInput = document.getElementById('adminPassInput');
  const adminRememberCheck = document.getElementById('adminRememberCheck');
  const adminLoginError = document.getElementById('adminLoginError');
  const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');
  const adminLoginCancelBtn = document.getElementById('adminLoginCancelBtn');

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

  function getAdminApiBase() {
    try {
      const saved = localStorage.getItem(WORKER_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
    } catch (_) {}
    const cfgUrl = (window.ATOSIS_CONFIG && window.ATOSIS_CONFIG.WORKER_URL) || '';
    return String(cfgUrl).trim().replace(/\/+$/, '');
  }

  // =========================================================================
  // YÖNETİCİ OTURUM YÖNETİMİ (Vercel Backend + HMAC İmzalı Oturum)
  // =========================================================================
  let adminSession = null; // { username, token, exp }

  function loadStoredSession() {
    try {
      const raw = sessionStorage.getItem(ADMIN_SESSION_KEY) || localStorage.getItem(ADMIN_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.token || !parsed.username) return null;
      if (parsed.exp && Date.now() >= Number(parsed.exp)) {
        clearStoredSession();
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function persistSession(session, remember) {
    clearStoredSession();
    try {
      const serialized = JSON.stringify(session);
      if (remember) localStorage.setItem(ADMIN_SESSION_KEY, serialized);
      else sessionStorage.setItem(ADMIN_SESSION_KEY, serialized);
    } catch (_) {}
  }

  function clearStoredSession() {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (_) {}
  }

  function isAdmin() {
    return Boolean(adminSession && adminSession.token && (!adminSession.exp || Date.now() < Number(adminSession.exp)));
  }

  function syncAdminUi() {
    const active = isAdmin();
    document.body.classList.toggle('is-admin', active);

    if (adminFooterBtn) {
      if (active) {
        adminFooterBtn.innerHTML = `<span class="tb-lock-ico" aria-hidden="true">🛡️</span><span class="tb-label">${escapeHtml(adminSession.username)} • Çıkış</span>`;
        adminFooterBtn.title = `Yönetici (${adminSession.username}) — Çıkış yapmak için tıklayın`;
        adminFooterBtn.classList.add('is-active');
      } else {
        adminFooterBtn.innerHTML = `<span class="tb-lock-ico" aria-hidden="true">🔒</span><span class="tb-label">Yönetici</span>`;
        adminFooterBtn.title = 'Yönetici Girişi';
        adminFooterBtn.classList.remove('is-active');
      }
    }



    document.dispatchEvent(new CustomEvent('atosis:admin-changed', {
      detail: { isAdmin: active, username: active ? adminSession.username : '' }
    }));
  }

  function logoutAdmin() {
    adminSession = null;
    clearStoredSession();
    syncAdminUi();
    if (input.value.trim()) handleSearch();
  }

  async function adminApiFetch(path, options = {}) {
    const base = getAdminApiBase();
    if (!base) {
      throw new Error('Vercel sunucu adresi tanımlı değil (config.js).');
    }
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.auth !== false) {
      if (!isAdmin()) throw new Error('Yönetici oturumu kapalı.');
      headers['Authorization'] = `Bearer ${adminSession.token}`;
    }

    let resp;
    try {
      resp = await fetch(`${base}${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        cache: 'no-store'
      });
    } catch (_) {
      throw new Error('Vercel yönetici sunucusuna ulaşılamadı. İnternet bağlantınızı ve api/admin.js kurulumunu kontrol edin.');
    }

    let data = {};
    try {
      data = await resp.json();
    } catch (_) {}

    if (resp.status === 401 && options.auth !== false) {
      logoutAdmin();
      throw new Error(data.error || 'Yönetici oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
    }

    if (!resp.ok || data.ok === false) {
      throw new Error(data.error || `Sunucu hatası (HTTP ${resp.status}).`);
    }
    return data;
  }

  async function verifySessionOnBoot() {
    const stored = loadStoredSession();
    if (!stored) {
      syncAdminUi();
      return;
    }
    adminSession = stored;
    syncAdminUi();
    try {
      const res = await adminApiFetch('/api/admin/verify', { method: 'GET' });
      if (res && res.username) {
        adminSession.username = res.username;
        if (res.exp) adminSession.exp = res.exp;
        syncAdminUi();
      }
    } catch (_) {
      // 401 durumunda adminApiFetch zaten logoutAdmin() çağırır; ağ kopuksa yerel oturumu bozmaz
    }
  }

  function openAdminModal() {
    if (!adminModal) return;
    if (adminLoginError) adminLoginError.hidden = true;
    if (adminPassInput) adminPassInput.value = '';
    adminModal.hidden = false;
    setTimeout(() => {
      if (adminUserInput && !adminUserInput.value) adminUserInput.focus();
      else if (adminPassInput) adminPassInput.focus();
    }, 30);
  }

  function closeAdminModal() {
    if (!adminModal) return;
    adminModal.hidden = true;
  }

  if (adminFooterBtn) {
    adminFooterBtn.addEventListener('click', () => {
      if (isAdmin()) {
        logoutAdmin();
      } else {
        openAdminModal();
      }
    });
  }

  if (adminModalCloseBtn) adminModalCloseBtn.addEventListener('click', closeAdminModal);
  if (adminLoginCancelBtn) adminLoginCancelBtn.addEventListener('click', closeAdminModal);
  if (adminModal) {
    adminModal.addEventListener('click', (e) => {
      if (e.target === adminModal) closeAdminModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && adminModal && !adminModal.hidden) closeAdminModal();
  });

  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (adminLoginError) adminLoginError.hidden = true;

      const username = (adminUserInput ? adminUserInput.value : '').trim();
      const password = adminPassInput ? adminPassInput.value : '';
      const remember = Boolean(adminRememberCheck && adminRememberCheck.checked);

      if (!username || !password) {
        if (adminLoginError) {
          adminLoginError.textContent = 'Kullanıcı adı ve şifre girin.';
          adminLoginError.hidden = false;
        }
        return;
      }

      if (adminLoginSubmitBtn) {
        adminLoginSubmitBtn.disabled = true;
        adminLoginSubmitBtn.textContent = 'Doğrulanıyor...';
      }

      try {
        const res = await adminApiFetch('/api/admin/login', {
          method: 'POST',
          auth: false,
          body: { username, password, remember }
        });
        adminSession = {
          username: res.username || username,
          token: res.token,
          exp: res.exp || (Date.now() + 12 * 3600 * 1000)
        };
        persistSession(adminSession, remember);
        closeAdminModal();
        syncAdminUi();
        if (input.value.trim()) handleSearch();
      } catch (err) {
        if (adminLoginError) {
          adminLoginError.textContent = err.message || 'Giriş başarısız.';
          adminLoginError.hidden = false;
        }
      } finally {
        if (adminLoginSubmitBtn) {
          adminLoginSubmitBtn.disabled = false;
          adminLoginSubmitBtn.textContent = 'Giriş Yap';
        }
      }
    });
  }

  // =========================================================================
  // YEREL TAMPON (GitHub Pages ~1 dk içinde yayınlanana kadar anında yansıma)
  // =========================================================================
  function loadPendingPatches() {
    try {
      const raw = localStorage.getItem(PENDING_SYNC_KEY);
      if (!raw) return { upserts: [], deletes: [] };
      const p = JSON.parse(raw);
      return {
        upserts: Array.isArray(p.upserts) ? p.upserts : [],
        deletes: Array.isArray(p.deletes) ? p.deletes : []
      };
    } catch (_) {
      return { upserts: [], deletes: [] };
    }
  }

  function savePendingPatches(patches) {
    try {
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(patches));
    } catch (_) {}
  }

  let pendingPatches = loadPendingPatches();
  let activeFilter = 'Tümü';

  let activeTypeSummaryFilter = '';

  function renderFleetSummaryStrip() {
    if (!fleetSummaryStrip) return;
    const defs = [
      { key: '18', label: '18 m Körüklü', color: '#dc2626' },
      { key: '12', label: '12 m Solo', color: '#2563eb' },
      { key: '10', label: '10 m Otobüs', color: '#7c3aed' },
      { key: '8', label: '8.15 m Midibüs', color: '#0d9488' },
      { key: '5', label: 'Minibüs', color: '#d97706' }
    ];
    const counts = { '18': 0, '12': 0, '10': 0, '8': 0, '5': 0 };
    let unplatedTotal = 0;

    ARACLAR.forEach(v => {
      const k = getVehicleTypeKey(v.tip || v.sinif);
      const cnt = v.adet || 1;
      if (Object.prototype.hasOwnProperty.call(counts, k)) counts[k] += cnt;
      if (v.plakaBelli === false) unplatedTotal += cnt;
    });

    const items = defs.map(d => {
      const active = activeTypeSummaryFilter === d.key;
      return `<button type="button" class="summary-pill${active ? ' active' : ''}" data-summary-type="${d.key}" style="--pill-color:${d.color}" aria-pressed="${active}">
        <span class="summary-pill-ico">${getVehicleIconSvg(d.label, 13)}</span>
        <span class="summary-pill-name">${d.label}</span>
        <strong class="summary-pill-val">${counts[d.key]}</strong>
      </button>`;
    });

    if (unplatedTotal > 0) {
      const activeUnp = activeFilter === 'Yeni Alımlar (Plakasız)' && !activeTypeSummaryFilter;
      items.push(`<button type="button" class="summary-pill is-amber${activeUnp ? ' active' : ''}" data-summary-unplated="1" style="--pill-color:#f59e0b" aria-pressed="${activeUnp}">
        <span class="summary-pill-name">Plakasız Yeni</span>
        <strong class="summary-pill-val">${unplatedTotal}</strong>
      </button>`);
    }

    fleetSummaryStrip.innerHTML = items.join('');
    fleetSummaryStrip.querySelectorAll('[data-summary-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.summaryType;
        activeTypeSummaryFilter = activeTypeSummaryFilter === key ? '' : key;
        activeFilter = 'Tümü';
        renderFilterButtons();
        renderFleetSummaryStrip();
        if (!isDesktopUi() && !fleetPanel.classList.contains('open')) {
          fleetPanel.classList.add('open');
          fleetToggle.setAttribute('aria-expanded', 'true');
          const arr = fleetToggle.querySelector('.arrow');
          if (arr) arr.textContent = '▲';
        }
        renderFleet();
      });
    });

    const unpBtn = fleetSummaryStrip.querySelector('[data-summary-unplated]');
    if (unpBtn) {
      unpBtn.addEventListener('click', () => {
        activeTypeSummaryFilter = '';
        activeFilter = activeFilter === 'Yeni Alımlar (Plakasız)' ? 'Tümü' : 'Yeni Alımlar (Plakasız)';
        renderFilterButtons();
        renderFleetSummaryStrip();
        if (!isDesktopUi() && !fleetPanel.classList.contains('open')) {
          fleetPanel.classList.add('open');
          fleetToggle.setAttribute('aria-expanded', 'true');
          const arr = fleetToggle.querySelector('.arrow');
          if (arr) arr.textContent = '▲';
        }
        renderFleet();
      });
    }
  }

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
        activeTypeSummaryFilter = '';
        filterRow.querySelectorAll('.filter-btn').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        renderFleetSummaryStrip();
        renderFleet();
      });
    });
  }

  function rebuildFleet(emitEvent = true) {
    const basePlated = BASE_ARACLAR.filter(v => v.plakaBelli !== false).map(v => ({ ...v }));
    const baseUnplated = BASE_ARACLAR.filter(v => v.plakaBelli === false).map(v => ({ ...v }));

    // GitHub Pages yeni data.js dosyasını yayınladığında eşleşen tamponları otomatik temizle
    const baseByNorm = new Map(basePlated.map(v => [v.norm, v]));
    const nextDeletes = pendingPatches.deletes.filter(n => baseByNorm.has(n));
    const nextUpserts = pendingPatches.upserts.filter(u => {
      const b = baseByNorm.get(u.norm);
      if (!b) return true;
      return !(b.plaka === u.plaka && b.marka === u.marka && b.model === u.model && b.tip === u.tip && Number(b.yil || 0) === Number(u.yil || 0));
    });
    if (nextDeletes.length !== pendingPatches.deletes.length || nextUpserts.length !== pendingPatches.upserts.length) {
      pendingPatches = { upserts: nextUpserts, deletes: nextDeletes };
      savePendingPatches(pendingPatches);
    }

    const delSet = new Set(pendingPatches.deletes);
    const platedMap = new Map();
    basePlated.forEach(v => {
      if (!delSet.has(v.norm)) platedMap.set(v.norm, v);
    });

    pendingPatches.upserts.forEach(u => {
      const isNewPlate = !baseByNorm.has(u.norm);
      platedMap.set(u.norm, { ...u, plakaBelli: true, adet: 1, recentlySynced: true });
      if (isNewPlate) {
        const key = normalize(`${u.marka} ${u.model}`);
        const matchUnp = baseUnplated.find(x => x.adet > 0 && normalize(`${x.marka} ${x.model}`) === key);
        if (matchUnp) matchUnp.adet -= 1;
      }
    });

    const merged = [
      ...Array.from(platedMap.values()),
      ...baseUnplated.filter(u => u.adet > 0)
    ];

    ARACLAR.splice(0, ARACLAR.length, ...merged);

    const totalVehicles = ARACLAR.reduce((sum, v) => sum + (v.adet || 1), 0);
    const platedCount = ARACLAR.filter(v => v.plakaBelli !== false).length;

    countLabel.textContent = `${totalVehicles} araç • ${platedCount} plakalı`;
    if (topFleetBadge) topFleetBadge.textContent = `${totalVehicles} araçlık Aydın Büyükşehir filosu`;
    fleetToggleLabel.textContent = `Tüm Filo Listesini Gör (${totalVehicles} Araç)`;

    renderFilterButtons();
    renderFleetSummaryStrip();
    if (isDesktopUi() || fleetPanel.classList.contains('open')) {
      renderFleet();
    }

    if (emitEvent) {
      document.dispatchEvent(new CustomEvent('atosis:fleet-updated', {
        detail: { totalVehicles, platedCount }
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

  function getVehicleTypeKey(tip) {
    const t = String(tip || '').toLocaleLowerCase('tr-TR');
    if (t.includes('banliyö') || t.includes('ayban') || t.includes('tren')) return 'rail';
    if (t.includes('18 m') || t.includes('körüklü')) return '18';
    if (t.includes('12 m') || t.includes('solo')) return '12';
    if (t.includes('10 m')) return '10';
    if (t.includes('8.15') || t.includes('midibüs')) return '8';
    if (t.includes('5.85') || t.includes('6.6') || t.includes('minibüs')) return '5';
    return 'other';
  }

  function getVehicleIconSvg(tip, size = 16) {
    const key = getVehicleTypeKey(tip);
    if (key === 'rail') {
      return `<svg class="veh-ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 17l-2 4M15 17l2 4M8.5 14h.01M15.5 14h.01"/></svg>`;
    }
    if (key === '18') {
      return `<svg class="veh-ico" viewBox="0 0 32 18" width="${Math.round(size * 1.45)}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="3" width="14" height="10" rx="2"/><rect x="18.5" y="3" width="12" height="10" rx="2"/><path d="M15.5 5v6M18.5 5v6M15.5 8h3M4 8h9M20.5 8h8"/><circle cx="7" cy="14" r="1.8"/><circle cx="20" cy="14" r="1.8"/><circle cx="27" cy="14" r="1.8"/></svg>`;
    }
    if (key === '12' || key === '10') {
      return `<svg class="veh-ico" viewBox="0 0 26 18" width="${Math.round(size * 1.25)}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="3" width="23" height="10" rx="2.2"/><path d="M1.5 8.5h23M8 3v5.5M15 3v5.5"/><circle cx="6.5" cy="14" r="1.8"/><circle cx="19.5" cy="14" r="1.8"/></svg>`;
    }
    if (key === '8') {
      return `<svg class="veh-ico" viewBox="0 0 24 18" width="${Math.round(size * 1.15)}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3.5" width="20" height="9.5" rx="2.5"/><path d="M2 8.5h20M11 3.5v5"/><circle cx="7" cy="14" r="1.8"/><circle cx="17.5" cy="14" r="1.8"/></svg>`;
    }
    return `<svg class="veh-ico" viewBox="0 0 22 18" width="${Math.round(size * 1.1)}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 13V6.5A2.5 2.5 0 0 1 4.5 4h10.2a2.5 2.5 0 0 1 2.2 1.3L19.5 9a2 2 0 0 1 .5 1.3V13z"/><path d="M2 9h17.5"/><circle cx="6.5" cy="14" r="1.7"/><circle cx="16" cy="14" r="1.7"/></svg>`;
  }

  function isDesktopUi() {
    return document.documentElement.getAttribute('data-ui') === 'desktop';
  }

  function yearText(v) {
    if (v.yil) return String(v.yil);
    return v.yilEtiket || '-';
  }

  function renderExactHtml(v, savedMsg = '') {
    const isUnplated = v.plakaBelli === false;
    const syncedPill = v.recentlySynced ? '<div class="custom-pill">Güncellendi</div>' : '';

    const platePill = isUnplated
      ? `<div class="plate-pill unplated">Plaka Belirsiz</div><div class="count-pill">${v.adet} Adet</div>`
      : `<div class="plate-pill"><span class="mini-tr">TR</span>${escapeHtml(v.plaka)}</div>${syncedPill}`;

    const noticeHtml = savedMsg
      ? `<div class="add-saved-banner" role="status">${escapeHtml(savedMsg)}</div>`
      : '';

    const adminActionsHtml = (!isUnplated && isAdmin())
      ? `<div class="exact-actions">
           <button type="button" class="exact-action-btn" id="editPlateBtn">Düzenle</button>
           <button type="button" class="exact-action-btn is-danger" id="deletePlateBtn">Kaydı Sil</button>
         </div>`
      : '';

    const accentColor = getTypeColor(v.tip || v.sinif);
    return `
      <div class="card card-exact" style="--veh-color:${accentColor}" role="region" aria-live="polite">
        ${noticeHtml}
        <div class="pill-row">
          ${platePill}
          <span class="veh-silhouette-pill" style="--veh-color:${accentColor}">${getVehicleIconSvg(v.tip || v.sinif, 16)}</span>
        </div>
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
        ${adminActionsHtml}
      </div>
    `;
  }

  function showExact(v, savedMsg = '') {
    resultArea.innerHTML = renderExactHtml(v, savedMsg);

    if (v.plakaBelli !== false && isAdmin()) {
      const editBtn = document.getElementById('editPlateBtn');
      const deleteBtn = document.getElementById('deletePlateBtn');

      if (editBtn) {
        editBtn.addEventListener('click', () => {
          renderAddPlateForm({
            initialPlate: v.plaka,
            editingVehicle: v
          });
        });
      }

      if (deleteBtn) {
        let confirmPending = false;
        deleteBtn.addEventListener('click', async () => {
          if (!confirmPending) {
            confirmPending = true;
            deleteBtn.textContent = 'GitHub\'dan Silmeyi Onayla';
            deleteBtn.classList.add('is-confirm');
            return;
          }
          deleteBtn.disabled = true;
          deleteBtn.textContent = 'Siliniyor...';
          try {
            await adminApiFetch('/api/admin/fleet/delete', {
              method: 'POST',
              body: { norm: v.norm, plaka: v.plaka }
            });
            pendingPatches.upserts = pendingPatches.upserts.filter(u => u.norm !== v.norm);
            if (!pendingPatches.deletes.includes(v.norm)) pendingPatches.deletes.push(v.norm);
            savePendingPatches(pendingPatches);
            rebuildFleet(true);
            handleSearch();
          } catch (err) {
            deleteBtn.disabled = false;
            confirmPending = false;
            deleteBtn.textContent = 'Kaydı Sil';
            deleteBtn.classList.remove('is-confirm');
            alert(err.message || 'Silme işlemi başarısız oldu.');
          }
        });
      }
    }
  }

  function renderAddPlateForm({ initialPlate = '', editingVehicle = null }) {
    if (!isAdmin()) {
      openAdminModal();
      return;
    }

    const isEdit = Boolean(editingVehicle);
    const formattedPlate = formatPlate(initialPlate || (editingVehicle ? editingVehicle.plaka : ''));
    const initMarka = editingVehicle ? editingVehicle.marka : '';
    const initModel = editingVehicle ? editingVehicle.model : '';
    const initYil = editingVehicle && editingVehicle.yil ? String(editingVehicle.yil) : '2026';
    const initTip = editingVehicle && editingVehicle.tip ? editingVehicle.tip : inferVehicleType(initMarka, initModel);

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
          <strong>${isEdit ? 'Plaka Kaydını Düzenle' : 'Yeni Plaka Kaydı Ekle'}</strong>
          <span class="add-form-sub">🛡️ ${escapeHtml(adminSession.username)} • Kalıcı GitHub kaydı</span>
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
              placeholder="09 DB 418"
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
          <button type="submit" id="addSubmitBtn" class="primary-btn add-submit-btn">${isEdit ? 'Değişiklikleri Kaydet' : 'Sisteme Ekle'}</button>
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
    const submitBtn = document.getElementById('addSubmitBtn');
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
      if (editingVehicle) showExact(editingVehicle, '');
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

      if (!norm || norm.length < 4) {
        errBox.textContent = 'Lütfen geçerli bir plaka yazın (ör. 09 DB 418).';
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

      submitBtn.disabled = true;
      cancelBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Güncelleniyor...' : 'Sisteme ekleniyor...';

      try {
        const endpoint = isEdit ? '/api/admin/fleet/update' : '/api/admin/fleet/add';
        const payload = {
          plaka: formatted,
          marka,
          model,
          tip,
          yil,
          sinif: 'Otobüs'
        };
        if (isEdit) payload.origNorm = editingVehicle.norm;

        const res = await adminApiFetch(endpoint, { method: 'POST', body: payload });
        const savedRec = res.record || { ...payload, norm, adet: 1, plakaBelli: true };

        if (isEdit && editingVehicle.norm !== savedRec.norm) {
          pendingPatches.upserts = pendingPatches.upserts.filter(u => u.norm !== editingVehicle.norm);
          if (!pendingPatches.deletes.includes(editingVehicle.norm)) {
            pendingPatches.deletes.push(editingVehicle.norm);
          }
        }
        pendingPatches.deletes = pendingPatches.deletes.filter(n => n !== savedRec.norm);
        pendingPatches.upserts = pendingPatches.upserts.filter(u => u.norm !== savedRec.norm);
        pendingPatches.upserts.push(savedRec);
        savePendingPatches(pendingPatches);
        rebuildFleet(true);

        input.value = savedRec.plaka;
        clearBtn.classList.add('visible');
        const liveRec = findByPlate(savedRec.plaka) || savedRec;
        const msg = res.alreadyExisted
          ? `ℹ ${savedRec.plaka} sistemde zaten kayıtlıydı, ekrana alındı.`
          : (isEdit
              ? `✓ ${savedRec.plaka} GitHub listesinde güncellendi! (~1 dk içinde herkeste aktif olur)`
              : `✓ ${savedRec.plaka} GitHub listesine kalıcı olarak eklendi! (~1 dk içinde herkeste aktif olur)`);
        showExact(liveRec, msg);
      } catch (err) {
        submitBtn.disabled = false;
        cancelBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Değişiklikleri Kaydet' : 'Sisteme Ekle';
        errBox.textContent = err.message || 'Kayıt başarısız oldu.';
        errBox.hidden = false;
      }
    });

    if (!initMarka) brandField.focus();
    else modelField.focus();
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
           ${v.recentlySynced ? '<span class="item-custom-tag">Yeni Güncellendi</span>' : ''}
         </div>`;

    const itemColor = getTypeColor(v.tip || v.sinif);
    return `
      <button type="button" class="list-item ${isUnplated ? 'group-item' : ''}" style="--veh-color:${itemColor}" data-idx="${idx}">
        ${leftHtml}
        <div class="item-info">
          <div class="item-brand">${escapeHtml(v.marka)} ${escapeHtml(v.model)}</div>
          <div class="item-sub"><span class="item-sub-ico" style="color:${itemColor}">${getVehicleIconSvg(v.tip || v.sinif, 13)}</span> ${escapeHtml(v.tip || v.sinif)} • ${escapeHtml(yearText(v))}</div>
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
      const adminBtnHtml = isAdmin()
        ? `<button type="button" id="openAddPlateBtn" class="add-plate-trigger">Eklemek ister misiniz?</button>`
        : '';

      resultArea.innerHTML = `
        <div class="card empty-state">
          <div class="empty-msg">
            <strong>"${escapeHtml(query)}"</strong> için plaka kaydı bulunamadı.
          </div>
          ${adminBtnHtml}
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
      if (activeTypeSummaryFilter) {
        if (getVehicleTypeKey(v.tip || v.sinif) === activeTypeSummaryFilter) indexed.push({ v, idx });
        return;
      }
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

    const shownTotal = indexed.reduce((s, x) => s + (x.v.adet || 1), 0);
    if (fleetShowingCount) fleetShowingCount.textContent = `${shownTotal} araç`;

    fleetList.innerHTML = indexed.map(({ v, idx }) => renderListItem(v, idx)).join('');
    bindListClicks(fleetList);
  }

  document.addEventListener('atosis:layout-changed', () => {
    if (isDesktopUi()) renderFleet();
  });

  fleetToggle.addEventListener('click', () => {
    const isOpen = fleetPanel.classList.toggle('open');
    fleetToggle.setAttribute('aria-expanded', String(isOpen));
    fleetToggle.querySelector('.arrow').textContent = isOpen ? '▲' : '▼';
    if (isOpen) renderFleet();
  });

  function getFleetStats() {
    const totalVehicles = ARACLAR.reduce((sum, v) => sum + (v.adet || 1), 0);
    const platedCount = ARACLAR.filter(v => v.plakaBelli !== false).length;
    return { totalVehicles, platedCount, unplatedCount: totalVehicles - platedCount };
  }

  function downloadDataJsBackup() {
    const cleanExport = ARACLAR.map(v => ({
      plaka: v.plaka,
      norm: v.norm || '',
      marka: v.marka,
      model: v.model,
      tip: v.tip || v.sinif || 'Otobüs',
      yil: v.yil ?? null,
      ...(v.yilEtiket ? { yilEtiket: v.yilEtiket } : {}),
      sinif: v.sinif || 'Otobüs',
      adet: v.adet || 1,
      plakaBelli: v.plakaBelli !== false
    }));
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

  rebuildFleet(false);
  verifySessionOnBoot();

  // Başlangıç sekmesi tercihini uygula
  if (window.ATOSIS_PREFS) {
    const initTab = window.ATOSIS_PREFS.get().startTab;
    if (initTab && initTab !== 'lookup') {
      setTimeout(() => switchTab(initTab), 0);
    }
  }

  window.ATOSIS_ADMIN = {
    isLoggedIn: isAdmin,
    openLogin: openAdminModal,
    logout: logoutAdmin,
    openAddPlate() {
      switchTab('lookup');
      if (!isAdmin()) {
        openAdminModal();
        return;
      }
      renderAddPlateForm({ initialPlate: input.value.trim() });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    downloadDataJs: downloadDataJsBackup,
    getFleetStats
  };

  window.ATOSIS = {
    normalize,
    formatPlate,
    findByPlate,
    getTypeColor,
    getVehicleIconSvg,
    switchTab,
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
