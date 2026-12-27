(() => {
  const LOCAL_LOG_KEY = 'atosis_local_daily_log_v1';
  const REPO_STORAGE_KEY = 'atosis_logs_repo';
  const MAX_LOCAL_DAYS = 7;

  const appShell = document.querySelector('.app');
  const dailyBanner = document.getElementById('dailyBanner');
  const dailyModeTitle = document.getElementById('dailyModeTitle');
  const dailyModeDesc = document.getElementById('dailyModeDesc');
  const dailySettingsToggleBtn = document.getElementById('dailySettingsToggleBtn');
  const dailyRepoSettings = document.getElementById('dailyRepoSettings');
  const dailyRepoInput = document.getElementById('dailyRepoInput');
  const saveDailyRepoBtn = document.getElementById('saveDailyRepoBtn');
  const resetDailyRepoBtn = document.getElementById('resetDailyRepoBtn');
  const dailyRepoSaveMsg = document.getElementById('dailyRepoSaveMsg');

  const dailyDateSelect = document.getElementById('dailyDateSelect');
  const dailyRefreshBtn = document.getElementById('dailyRefreshBtn');
  const dailyViewByRouteBtn = document.getElementById('dailyViewByRoute');
  const dailyViewByPlateBtn = document.getElementById('dailyViewByPlate');

  const dailySearchInput = document.getElementById('dailySearchInput');
  const dailyRouteFilter = document.getElementById('dailyRouteFilter');
  const dailyTypeFilter = document.getElementById('dailyTypeFilter');

  const dailyKpiRoutes = document.getElementById('dailyKpiRoutes');
  const dailyKpiVehicles = document.getElementById('dailyKpiVehicles');
  const dailyKpiRuns = document.getElementById('dailyKpiRuns');
  const dailyCopyBtn = document.getElementById('dailyCopyBtn');
  const dailyCsvBtn = document.getElementById('dailyCsvBtn');
  const dailyExportMsg = document.getElementById('dailyExportMsg');
  const dailyContent = document.getElementById('dailyContent');

  if (!dailyContent || !dailyDateSelect) return;

  let isDailyTabActive = false;
  let viewMode = 'route'; // 'route' | 'plate'
  let selectedDate = getTodayStr();
  let remoteIndex = null;
  let remoteDayCache = new Map();
  let lastMergedDoc = null;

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

  function formatPlate(raw) {
    const clean = normText(raw);
    const m = clean.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
    if (m) return `${m[1]} ${m[2]} ${m[3]}`;
    return String(raw || '').trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');
  }

  function getTodayStr() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (_) {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }

  function getNowTimeStr() {
    try {
      return new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(new Date());
    } catch (_) {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }

  function formatDateDisplay(isoDate) {
    const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return isoDate;
    const today = getTodayStr();
    const label = `${m[3]}.${m[2]}.${m[1]}`;
    return isoDate === today ? `${label} (Bugün)` : label;
  }

  function detectGitHubRepo() {
    try {
      const saved = localStorage.getItem(REPO_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    } catch (_) {}

    const cfgRepo = (window.ATOSIS_CONFIG && window.ATOSIS_CONFIG.LOGS_REPO)
      ? String(window.ATOSIS_CONFIG.LOGS_REPO).trim()
      : '';
    if (cfgRepo) return cfgRepo.replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');

    const host = (location.hostname || '').toLowerCase();
    if (host.endsWith('.github.io')) {
      const owner = host.slice(0, -'.github.io'.length);
      const segs = (location.pathname || '').split('/').filter(Boolean);
      const repo = segs.length > 0 ? segs[0] : `${owner}.github.io`;
      if (owner && repo) return `${owner}/${repo}`;
    }
    return '';
  }

  function getRawLogsBase() {
    const repo = detectGitHubRepo();
    if (!repo || !repo.includes('/')) return '';
    return `https://raw.githubusercontent.com/${repo}/logs-data/logs`;
  }

  // --- Yerel (tarayıcı içi) kayıt deposu ---
  function loadLocalStore() {
    try {
      const raw = localStorage.getItem(LOCAL_LOG_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveLocalStore(store) {
    try {
      const keys = Object.keys(store).sort((a, b) => b.localeCompare(a));
      const trimmed = {};
      keys.slice(0, MAX_LOCAL_DAYS).forEach(k => { trimmed[k] = store[k]; });
      localStorage.setItem(LOCAL_LOG_KEY, JSON.stringify(trimmed));
    } catch (_) {}
  }

  function recordLiveVehiclesLocally(vehicles) {
    if (!Array.isArray(vehicles) || vehicles.length === 0) return;
    const today = getTodayStr();
    const timeStr = getNowTimeStr();
    const store = loadLocalStore();
    if (!store[today]) {
      store[today] = { date: today, updatedAt: `${today}T${timeStr}:00+03:00`, runs: 0, routes: {} };
    }
    const day = store[today];
    let changed = false;

    vehicles.forEach(v => {
      const hat = String(v.hat || '').trim();
      const rawPlate = String(v.plaka || '').trim();
      const norm = normText(rawPlate);
      if (!hat || hat === '-' || !norm || norm === 'BILINMIYOR') return;

      if (!day.routes[hat]) day.routes[hat] = {};
      const prev = day.routes[hat][norm];
      if (!prev) {
        day.routes[hat][norm] = {
          plaka: formatPlate(rawPlate),
          first: timeStr,
          last: timeStr,
          hits: 1
        };
        changed = true;
      } else {
        if (!prev.first || timeStr < prev.first) prev.first = timeStr;
        if (!prev.last || timeStr > prev.last) prev.last = timeStr;
        prev.hits = Number(prev.hits || 0) + 1;
        changed = true;
      }
    });

    if (changed) {
      day.runs = Number(day.runs || 0) + 1;
      day.updatedAt = `${today}T${timeStr}:00+03:00`;
      saveLocalStore(store);
      if (isDailyTabActive && selectedDate === today) {
        renderMergedForDate(today);
      }
    }
  }

  function mergeDayDocs(remoteDoc, localDoc, dateStr) {
    const routes = {};
    const mergeFrom = (doc, sourceFlag) => {
      if (!doc || !doc.routes || typeof doc.routes !== 'object') return;
      for (const [hat, vehMap] of Object.entries(doc.routes)) {
        if (!vehMap || typeof vehMap !== 'object') continue;
        if (!routes[hat]) routes[hat] = {};
        for (const [normKey, rec] of Object.entries(vehMap)) {
          if (!rec) continue;
          const prev = routes[hat][normKey];
          if (!prev) {
            routes[hat][normKey] = {
              plaka: rec.plaka || normKey,
              first: rec.first || '',
              last: rec.last || '',
              hits: Number(rec.hits || 1),
              source: sourceFlag
            };
          } else {
            if (rec.first && (!prev.first || rec.first < prev.first)) prev.first = rec.first;
            if (rec.last && (!prev.last || rec.last > prev.last)) prev.last = rec.last;
            prev.hits = Math.max(prev.hits, Number(rec.hits || 1));
            if (prev.source !== sourceFlag) prev.source = 'both';
          }
        }
      }
    };

    mergeFrom(remoteDoc, 'remote');
    mergeFrom(localDoc, 'local');

    return {
      date: dateStr,
      hasRemote: Boolean(remoteDoc),
      hasLocal: Boolean(localDoc),
      remoteRuns: remoteDoc ? Number(remoteDoc.runs || 0) : 0,
      localRuns: localDoc ? Number(localDoc.runs || 0) : 0,
      updatedAt: (remoteDoc && remoteDoc.updatedAt) || (localDoc && localDoc.updatedAt) || '',
      routes
    };
  }

  function enrichPlate(plaka, hat) {
    const isRail = String(hat || '').toUpperCase() === 'AYBAN';
    const matched = !isRail && window.ATOSIS ? window.ATOSIS.findByPlate(plaka) : null;
    const tip = isRail ? 'Banliyö Treni (AYBAN)' : (matched ? (matched.tip || matched.sinif) : 'Kayıtsız Araç');
    const color = isRail ? '#e11d48' : (window.ATOSIS ? window.ATOSIS.getTypeColor(tip) : '#475569');
    return {
      isRail,
      plaka: matched ? matched.plaka : plaka,
      marka: isRail ? 'TCDD Taşımacılık' : (matched ? matched.marka : 'ATOSİS Kaydı Yok'),
      model: isRail ? 'AYBAN Banliyö Treni' : (matched ? matched.model : 'Plaka listede yok'),
      tip,
      typeKey: getTypeKey(tip),
      yil: matched ? matched.yil : null,
      color,
      matched: Boolean(matched)
    };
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

  function getRouteMeta(code) {
    if (typeof AYDIN_HATLARI === 'undefined') return null;
    return AYDIN_HATLARI.find(r => r.code === code) || null;
  }

  function getRouteSortOrder(code) {
    if (code === 'AYBAN') return -1;
    if (typeof AYDIN_HATLARI !== 'undefined') {
      const idx = AYDIN_HATLARI.findIndex(r => r.code === code);
      if (idx >= 0) return idx;
    }
    const n = Number(code);
    return Number.isFinite(n) ? 1000 + n : 9999;
  }

  function setBanner(type, title, desc) {
    if (!dailyBanner) return;
    dailyBanner.className = `live-banner ${type}`;
    if (dailyModeTitle) dailyModeTitle.textContent = title;
    if (dailyModeDesc) dailyModeDesc.textContent = desc;
  }

  function populateDateSelect() {
    const localStore = loadLocalStore();
    const today = getTodayStr();
    const dateSet = new Set([today]);

    if (remoteIndex && Array.isArray(remoteIndex.dates)) {
      remoteIndex.dates.forEach(d => dateSet.add(d));
    }
    Object.keys(localStore).forEach(d => dateSet.add(d));

    const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
    if (!dateSet.has(selectedDate)) selectedDate = sortedDates[0] || today;

    dailyDateSelect.innerHTML = sortedDates.map(d =>
      `<option value="${escapeHtml(d)}"${d === selectedDate ? ' selected' : ''}>${escapeHtml(formatDateDisplay(d))}</option>`
    ).join('');
    dailyDateSelect.value = selectedDate;
  }

  async function fetchRemoteIndex(force = false) {
    const base = getRawLogsBase();
    if (!base) {
      remoteIndex = null;
      return null;
    }
    if (remoteIndex && !force) return remoteIndex;

    try {
      const resp = await fetch(`${base}/index.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) {
        remoteIndex = null;
        return null;
      }
      const data = await resp.json();
      if (data && Array.isArray(data.dates)) {
        remoteIndex = data;
        return remoteIndex;
      }
    } catch (_) {}
    remoteIndex = null;
    return null;
  }

  async function fetchRemoteDay(dateStr, force = false) {
    const base = getRawLogsBase();
    if (!base) return null;
    if (!force && remoteDayCache.has(dateStr)) return remoteDayCache.get(dateStr);

    try {
      const resp = await fetch(`${base}/${encodeURIComponent(dateStr)}.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) {
        remoteDayCache.set(dateStr, null);
        return null;
      }
      const data = await resp.json();
      if (data && data.routes) {
        remoteDayCache.set(dateStr, data);
        return data;
      }
    } catch (_) {}
    remoteDayCache.set(dateStr, null);
    return null;
  }

  function updateRouteFilterDropdown(doc) {
    if (!dailyRouteFilter) return;
    const prevVal = dailyRouteFilter.value;
    const codes = Object.keys(doc.routes || {}).sort((a, b) => getRouteSortOrder(a) - getRouteSortOrder(b));

    const opts = [
      `<option value="">Tüm Hatlar (${codes.length})</option>`,
      ...codes.map(c => {
        const cnt = Object.keys(doc.routes[c] || {}).length;
        const meta = getRouteMeta(c);
        const shortLabel = meta ? meta.name : `Hat ${c}`;
        const truncated = shortLabel.length > 36 ? shortLabel.slice(0, 35) + '…' : shortLabel;
        return `<option value="${escapeHtml(c)}">${escapeHtml(truncated)} (${cnt})</option>`;
      })
    ];
    dailyRouteFilter.innerHTML = opts.join('');
    dailyRouteFilter.value = codes.includes(prevVal) ? prevVal : '';
  }

  function buildFilteredEntries(doc) {
    const q = normText((dailySearchInput ? dailySearchInput.value : '').trim());
    const hatFilter = dailyRouteFilter ? dailyRouteFilter.value : '';
    const typeFilter = dailyTypeFilter ? dailyTypeFilter.value : '';

    const entries = [];
    const routeCodes = Object.keys(doc.routes || {}).sort((a, b) => getRouteSortOrder(a) - getRouteSortOrder(b));

    for (const hat of routeCodes) {
      if (hatFilter && hat !== hatFilter) continue;
      const meta = getRouteMeta(hat);
      const hatName = meta ? meta.name : `Hat ${hat}`;
      const vehMap = doc.routes[hat] || {};

      for (const [normKey, rec] of Object.entries(vehMap)) {
        const info = enrichPlate(rec.plaka, hat);
        if (typeFilter && info.typeKey !== typeFilter) continue;

        if (q) {
          const hay = normText(`${hat} ${hatName} ${info.plaka} ${info.marka} ${info.model} ${info.tip} ${info.yil || ''}`);
          if (!hay.includes(q)) continue;
        }

        entries.push({
          hat,
          hatName,
          norm: normKey,
          plaka: info.plaka,
          marka: info.marka,
          model: info.model,
          tip: info.tip,
          typeKey: info.typeKey,
          yil: info.yil,
          color: info.color,
          isRail: info.isRail,
          matched: info.matched,
          first: rec.first || '-',
          last: rec.last || '-',
          hits: rec.hits || 1,
          source: rec.source
        });
      }
    }
    return entries;
  }

  function renderDailyView(doc) {
    lastMergedDoc = doc;
    updateRouteFilterDropdown(doc);

    const allRouteCodes = Object.keys(doc.routes || {});
    const allUniquePlates = new Set();
    allRouteCodes.forEach(c => Object.keys(doc.routes[c] || {}).forEach(k => allUniquePlates.add(k)));

    if (dailyKpiRoutes) dailyKpiRoutes.textContent = String(allRouteCodes.length);
    if (dailyKpiVehicles) dailyKpiVehicles.textContent = String(allUniquePlates.size);
    if (dailyKpiRuns) {
      const totalRuns = doc.remoteRuns > 0 ? doc.remoteRuns : doc.localRuns;
      dailyKpiRuns.textContent = totalRuns > 0 ? `${totalRuns} tarama` : '-';
    }

    const entries = buildFilteredEntries(doc);

    if (entries.length === 0) {
      const hasAnyData = allUniquePlates.size > 0;
      if (hasAnyData) {
        dailyContent.innerHTML = `<div class="card empty-state">Filtrelerinize uyan araç veya hat kaydı bulunamadı.</div>`;
      } else {
        const repo = detectGitHubRepo();
        const hint = repo
          ? `Otomatik arşiv (<code>${escapeHtml(repo)}</code> • <code>logs-data</code>) henüz bu tarih için veri oluşturmamış. GitHub Actions'ı ilk kez çalıştırdıktan veya Canlı Takip sekmesini açtıktan sonra liste burada dolacaktır.`
          : `Bu tarih için henüz kayıt yok. Canlı Takip sekmesini açtığınızda gördüğünüz araçlar burada otomatik birikir; 7/24 otomatik arşiv için GitHub Actions kurulumunu yapabilirsiniz.`;
        dailyContent.innerHTML = `<div class="card empty-state">${hint}</div>`;
      }
      return;
    }

    if (viewMode === 'route') {
      const byRoute = new Map();
      entries.forEach(e => {
        if (!byRoute.has(e.hat)) byRoute.set(e.hat, { hat: e.hat, hatName: e.hatName, items: [] });
        byRoute.get(e.hat).items.push(e);
      });

      const html = Array.from(byRoute.values()).map(group => {
        group.items.sort((a, b) => a.first.localeCompare(b.first) || a.plaka.localeCompare(b.plaka, 'tr'));
        const isAyban = group.hat === 'AYBAN';
        const rowsHtml = group.items.map(v => {
          const timeText = v.first === v.last ? v.first : `${v.first} – ${v.last}`;
          return `
            <button type="button" class="daily-veh-row" data-open-plate="${escapeHtml(v.plaka)}" title="Plaka Sorguda Aç">
              <div class="daily-veh-left">
                <i class="dot" style="background:${v.color}"></i>
                <span class="daily-plate">${escapeHtml(v.plaka)}</span>
                <span class="daily-model">${escapeHtml(v.marka)} ${escapeHtml(v.model)}${v.yil ? ` (${v.yil})` : ''}</span>
              </div>
              <div class="daily-veh-right">
                <span class="daily-time">${escapeHtml(timeText)}</span>
              </div>
            </button>
          `;
        }).join('');

        return `
          <article class="daily-group-card${isAyban ? ' is-ayban' : ''}">
            <div class="daily-group-head">
              <div class="daily-group-title-wrap">
                <span class="daily-route-code${isAyban ? ' is-ayban' : ''}">${isAyban ? '🚆 AYBAN' : escapeHtml(group.hat)}</span>
                <strong class="daily-group-name">${escapeHtml(group.hatName.replace(new RegExp(`^${group.hat}[\\s–-]*`), ''))}</strong>
              </div>
              <span class="daily-count-pill">${group.items.length} araç</span>
            </div>
            <div class="daily-veh-list">${rowsHtml}</div>
          </article>
        `;
      }).join('');

      dailyContent.innerHTML = html;
    } else {
      // Plakaya Göre görünüm
      const byPlate = new Map();
      entries.forEach(e => {
        if (!byPlate.has(e.norm)) {
          byPlate.set(e.norm, {
            plaka: e.plaka,
            marka: e.marka,
            model: e.model,
            tip: e.tip,
            yil: e.yil,
            color: e.color,
            isRail: e.isRail,
            duties: []
          });
        }
        byPlate.get(e.norm).duties.push({
          hat: e.hat,
          first: e.first,
          last: e.last,
          hits: e.hits
        });
      });

      const list = Array.from(byPlate.values()).sort((a, b) => {
        if (b.duties.length !== a.duties.length) return b.duties.length - a.duties.length;
        return a.plaka.localeCompare(b.plaka, 'tr');
      });

      dailyContent.innerHTML = list.map(v => {
        v.duties.sort((a, b) => a.first.localeCompare(b.first));
        const multiBadge = v.duties.length > 1
          ? `<span class="daily-multi-pill">${v.duties.length} farklı hat</span>`
          : '';
        const dutyPills = v.duties.map(d => {
          const t = d.first === d.last ? d.first : `${d.first}–${d.last}`;
          return `<span class="daily-duty-pill${d.hat === 'AYBAN' ? ' is-ayban' : ''}"><strong>${d.hat === 'AYBAN' ? '🚆 AYBAN' : 'Hat ' + escapeHtml(d.hat)}</strong> <span>${escapeHtml(t)}</span></span>`;
        }).join('');

        return `
          <article class="daily-plate-card">
            <button type="button" class="daily-plate-head" data-open-plate="${escapeHtml(v.plaka)}" title="Plaka Sorguda Aç">
              <div class="daily-plate-main">
                <span class="daily-plate-big">${escapeHtml(v.plaka)}</span>
                <span class="type-badge" style="background:${v.color}">${escapeHtml(v.tip)}</span>
                ${multiBadge}
              </div>
              <div class="daily-plate-meta">
                <div class="item-brand">${escapeHtml(v.marka)} ${escapeHtml(v.model)}</div>
                <div class="item-sub">${v.isRail ? 'Raylı Sistem' : (v.yil ? v.yil : 'Yeni/Diğer')}</div>
              </div>
            </button>
            <div class="daily-duty-row">${dutyPills}</div>
          </article>
        `;
      }).join('');
    }

    dailyContent.querySelectorAll('[data-open-plate]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.ATOSIS && btn.dataset.openPlate) {
          window.ATOSIS.openPlateInLookup(btn.dataset.openPlate);
        }
      });
    });
  }

  async function renderMergedForDate(dateStr, forceRemote = false) {
    const localStore = loadLocalStore();
    const localDoc = localStore[dateStr] || null;
    const remoteDoc = await fetchRemoteDay(dateStr, forceRemote);
    const merged = mergeDayDocs(remoteDoc, localDoc, dateStr);

    const repo = detectGitHubRepo();
    if (merged.hasRemote) {
      const hhmm = merged.updatedAt ? merged.updatedAt.slice(11, 16) : '';
      const extra = merged.hasLocal ? ' + cihaz kaydı birleştirildi' : '';
      setBanner('live', 'Otomatik Günlük Arşiv Aktif', `GitHub Actions (${repo}) • Son güncelleme: ${hhmm || '-'} (${merged.remoteRuns} tarama)${extra}`);
    } else if (merged.hasLocal) {
      setBanner('demo', 'Bu Cihazdaki Canlı Kayıtlar', `Canlı Takip açıkken yakalanan araçlar gösteriliyor.${repo ? ` (${repo} logs-data dalı henüz boş)` : ''}`);
    } else if (repo) {
      setBanner('demo', 'Otomatik Arşiv Hazırlanıyor', `Depo: ${repo} (logs-data dalında bu tarih için henüz kayıt yok)`);
    } else {
      setBanner('demo', 'Yerel Mod (Depo Adı Girilmedi)', 'Otomatik arşive bağlanmak için Ayarlar kısmından GitHub depo adını (kullanici/depo) girin.');
    }

    renderDailyView(merged);
  }

  async function refreshDailyTab(forceRemote = false) {
    if (dailyContent && !lastMergedDoc) {
      dailyContent.innerHTML = `<div class="card empty-state">Günlük araç kayıtları yükleniyor...</div>`;
    }
    await fetchRemoteIndex(forceRemote);
    populateDateSelect();
    await renderMergedForDate(selectedDate, forceRemote);
  }

  function showExportFeedback(msg) {
    if (!dailyExportMsg) return;
    dailyExportMsg.textContent = msg;
    setTimeout(() => {
      if (dailyExportMsg.textContent === msg) dailyExportMsg.textContent = '';
    }, 3000);
  }

  function copySummaryText() {
    if (!lastMergedDoc) return;
    const entries = buildFilteredEntries(lastMergedDoc);
    if (entries.length === 0) {
      showExportFeedback('Kopyalanacak kayıt yok.');
      return;
    }

    const lines = [`ATOSİS Günlük Çalışma Listesi — ${formatDateDisplay(lastMergedDoc.date)}`, ''];
    const byRoute = new Map();
    entries.forEach(e => {
      if (!byRoute.has(e.hat)) byRoute.set(e.hat, []);
      byRoute.get(e.hat).push(e);
    });

    for (const [hat, items] of byRoute.entries()) {
      items.sort((a, b) => a.first.localeCompare(b.first));
      const vehStr = items
        .map(v => `${v.plaka} (${v.marka} ${v.model}, ${v.first === v.last ? v.first : `${v.first}-${v.last}`})`)
        .join(' | ');
      lines.push(`${hat}: ${vehStr}`);
    }

    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showExportFeedback('✓ Liste panoya kopyalandı'))
        .catch(() => showExportFeedback('Kopyalama izni alınamadı'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showExportFeedback('✓ Liste panoya kopyalandı'); } catch (_) {}
      ta.remove();
    }
  }

  function downloadCsv() {
    if (!lastMergedDoc) return;
    const entries = buildFilteredEntries(lastMergedDoc);
    if (entries.length === 0) {
      showExportFeedback('İndirilecek kayıt yok.');
      return;
    }

    const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Tarih', 'Hat', 'Hat Adı', 'Plaka', 'Marka', 'Model', 'Araç Tipi', 'Yıl', 'İlk Görülme', 'Son Görülme', 'Görülme Sayısı'];
    const rows = entries.map(e => [
      lastMergedDoc.date, e.hat, e.hatName, e.plaka, e.marka, e.model, e.tip, e.yil || '', e.first, e.last, e.hits
    ].map(esc).join(';'));

    const csv = '\uFEFF' + [header.map(esc).join(';'), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atosis-gunluk-${lastMergedDoc.date}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showExportFeedback('✓ CSV indirildi');
  }

  // --- Event bindings ---
  if (dailySettingsToggleBtn && dailyRepoSettings) {
    dailySettingsToggleBtn.addEventListener('click', () => {
      dailyRepoSettings.classList.toggle('open');
      if (dailyRepoInput) dailyRepoInput.value = detectGitHubRepo();
      if (dailyRepoSaveMsg) dailyRepoSaveMsg.textContent = '';
    });
  }

  if (saveDailyRepoBtn && dailyRepoInput) {
    saveDailyRepoBtn.addEventListener('click', () => {
      const val = dailyRepoInput.value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
      try {
        if (val) localStorage.setItem(REPO_STORAGE_KEY, val);
        else localStorage.removeItem(REPO_STORAGE_KEY);
      } catch (_) {}
      remoteIndex = null;
      remoteDayCache.clear();
      if (dailyRepoSaveMsg) dailyRepoSaveMsg.textContent = val ? 'Kaydedildi, yenileniyor...' : 'Otomatik algılamaya dönüldü.';
      refreshDailyTab(true);
    });
  }

  if (resetDailyRepoBtn) {
    resetDailyRepoBtn.addEventListener('click', () => {
      try { localStorage.removeItem(REPO_STORAGE_KEY); } catch (_) {}
      if (dailyRepoInput) dailyRepoInput.value = detectGitHubRepo();
      remoteIndex = null;
      remoteDayCache.clear();
      if (dailyRepoSaveMsg) dailyRepoSaveMsg.textContent = 'Otomatik algılamaya dönüldü.';
      refreshDailyTab(true);
    });
  }

  dailyDateSelect.addEventListener('change', () => {
    selectedDate = dailyDateSelect.value;
    renderMergedForDate(selectedDate, false);
  });

  if (dailyRefreshBtn) {
    dailyRefreshBtn.addEventListener('click', () => refreshDailyTab(true));
  }

  function setViewMode(mode) {
    viewMode = mode;
    if (dailyViewByRouteBtn) {
      dailyViewByRouteBtn.classList.toggle('active', mode === 'route');
      dailyViewByRouteBtn.setAttribute('aria-pressed', String(mode === 'route'));
    }
    if (dailyViewByPlateBtn) {
      dailyViewByPlateBtn.classList.toggle('active', mode === 'plate');
      dailyViewByPlateBtn.setAttribute('aria-pressed', String(mode === 'plate'));
    }
    if (lastMergedDoc) renderDailyView(lastMergedDoc);
  }

  if (dailyViewByRouteBtn) dailyViewByRouteBtn.addEventListener('click', () => setViewMode('route'));
  if (dailyViewByPlateBtn) dailyViewByPlateBtn.addEventListener('click', () => setViewMode('plate'));

  if (dailySearchInput) {
    dailySearchInput.addEventListener('input', () => {
      if (lastMergedDoc) renderDailyView(lastMergedDoc);
    });
  }

  if (dailyRouteFilter) {
    dailyRouteFilter.addEventListener('change', () => {
      if (lastMergedDoc) renderDailyView(lastMergedDoc);
    });
  }

  if (dailyTypeFilter) {
    dailyTypeFilter.addEventListener('change', () => {
      if (lastMergedDoc) renderDailyView(lastMergedDoc);
    });
  }

  if (dailyCopyBtn) dailyCopyBtn.addEventListener('click', copySummaryText);
  if (dailyCsvBtn) dailyCsvBtn.addEventListener('click', downloadCsv);

  // Canlı Takip'ten gelen gerçek araçları pasif olarak günlük cihaz kaydına ekle
  document.addEventListener('atosis:live-vehicles', (e) => {
    const vehicles = e.detail && Array.isArray(e.detail.vehicles) ? e.detail.vehicles : [];
    recordLiveVehiclesLocally(vehicles);
  });

  document.addEventListener('atosis:tab-daily', () => {
    isDailyTabActive = true;
    if (appShell) appShell.classList.add('is-daily-view');
    refreshDailyTab(false);
  });

  ['atosis:tab-lookup', 'atosis:tab-live', 'atosis:tab-routes'].forEach(ev => {
    document.addEventListener(ev, () => {
      isDailyTabActive = false;
      if (appShell) appShell.classList.remove('is-daily-view');
    });
  });

  document.addEventListener('atosis:fleet-updated', () => {
    if (lastMergedDoc) renderDailyView(lastMergedDoc);
  });
})();
