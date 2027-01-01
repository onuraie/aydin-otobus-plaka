// ATOSİS v2 — Tercihler, Görünüm, Önbellek ve Merkezi Yönetici Ayarları (v29)
(() => {
  const PREFS_KEY = 'atosis_prefs_v1';
  const POLARIS_KEY = 'atosis_polaris_preset_v1';
  const LOCAL_LOG_KEY = 'atosis_local_daily_log_v1';
  const PENDING_SYNC_KEY = 'atosis_synced_patches_v2';
  const APP_VERSION_LABEL = 'ATOSİS v2 • Yapı v29';

  const DEFAULTS = {
    theme: 'system',           // 'system' | 'light' | 'dark'
    uiMode: 'auto',            // 'auto' | 'desktop' | 'mobile'
    startTab: 'lookup',        // 'lookup' | 'live' | 'routes' | 'daily'
    polarisPreset: 'amber',    // 'amber' | 'dual-white' | 'dual-green' | 'white'
    showLivePolaris: true,
    defaultLiveHat: 'all',     // 'all' | 'efeler' | 'AYBAN' | hat kodu
    refreshIntervalMs: 12000,  // 8000 | 12000 | 20000 | 30000 | 0
    defaultMapLayer: 'google', // 'google' | 'hybrid' | 'osm' | 'esri'
    defaultTrafficOn: false,
    showDestTags: true
  };

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function loadPrefs() {
    const saved = safeReadJson(PREFS_KEY, {});
    let polPreset = saved.polarisPreset;
    if (!polPreset) {
      try {
        const legacyPol = localStorage.getItem(POLARIS_KEY);
        if (legacyPol) polPreset = legacyPol;
      } catch (_) {}
    }
    const validThemes = ['system', 'light', 'dark'];
    const validUiModes = ['auto', 'desktop', 'mobile'];
    const validTabs = ['lookup', 'live', 'routes', 'daily'];
    const validPresets = ['amber', 'dual-white', 'dual-green', 'white'];
    const validLayers = ['google', 'hybrid', 'osm', 'esri'];
    const validIntervals = [0, 8000, 12000, 20000, 30000];

    const intervalNum = Number(saved.refreshIntervalMs);
    return {
      theme: validThemes.includes(saved.theme) ? saved.theme : DEFAULTS.theme,
      uiMode: validUiModes.includes(saved.uiMode) ? saved.uiMode : DEFAULTS.uiMode,
      startTab: validTabs.includes(saved.startTab) ? saved.startTab : DEFAULTS.startTab,
      polarisPreset: validPresets.includes(polPreset) ? polPreset : DEFAULTS.polarisPreset,
      showLivePolaris: typeof saved.showLivePolaris === 'boolean' ? saved.showLivePolaris : DEFAULTS.showLivePolaris,
      defaultLiveHat: (typeof saved.defaultLiveHat === 'string' && saved.defaultLiveHat.trim()) ? saved.defaultLiveHat.trim() : DEFAULTS.defaultLiveHat,
      refreshIntervalMs: validIntervals.includes(intervalNum) ? intervalNum : DEFAULTS.refreshIntervalMs,
      defaultMapLayer: validLayers.includes(saved.defaultMapLayer) ? saved.defaultMapLayer : DEFAULTS.defaultMapLayer,
      defaultTrafficOn: typeof saved.defaultTrafficOn === 'boolean' ? saved.defaultTrafficOn : DEFAULTS.defaultTrafficOn,
      showDestTags: typeof saved.showDestTags === 'boolean' ? saved.showDestTags : DEFAULTS.showDestTags
    };
  }

  let currentPrefs = loadPrefs();

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(currentPrefs));
      localStorage.setItem(POLARIS_KEY, currentPrefs.polarisPreset);
    } catch (_) {}
  }

  function applyTheme(theme) {
    const t = (theme === 'light' || theme === 'dark') ? theme : 'system';
    if (t === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', t);
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = t === 'dark' || (t === 'system' && prefersDark);
      metaTheme.setAttribute('content', isDark ? '#070b14' : '#f1f5f9');
    }
  }

  // Tema ve arayüz düzenini hemen uygula
  applyTheme(currentPrefs.theme);
  let effectiveUiMode = 'mobile';

  function computeEffectiveUiMode(mode) {
    if (mode === 'desktop' || mode === 'mobile') return mode;
    return window.innerWidth >= 960 ? 'desktop' : 'mobile';
  }

  function applyUiMode(mode, emitEvent = true) {
    const next = computeEffectiveUiMode(mode);
    const prev = document.documentElement.getAttribute('data-ui');
    effectiveUiMode = next;
    document.documentElement.setAttribute('data-ui', next);
    if (emitEvent && prev && prev !== next) {
      document.dispatchEvent(new CustomEvent('atosis:layout-changed', {
        detail: { uiMode: next, prefMode: currentPrefs.uiMode }
      }));
    }
    return next;
  }

  applyUiMode(currentPrefs.uiMode, false);
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (currentPrefs.uiMode !== 'auto') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => applyUiMode('auto', true), 120);
  });

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (currentPrefs.theme === 'system') applyTheme('system');
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
    else if (mq.addListener) mq.addListener(onSystemChange);
  }

  function setPrefs(partial, silent = false) {
    if (!partial || typeof partial !== 'object') return currentPrefs;
    const changedKeys = [];
    for (const [k, v] of Object.entries(partial)) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k) && currentPrefs[k] !== v) {
        currentPrefs[k] = v;
        changedKeys.push(k);
      }
    }
    savePrefs();
    if (changedKeys.includes('theme')) {
      applyTheme(currentPrefs.theme);
    }
    if (changedKeys.includes('uiMode')) {
      applyUiMode(currentPrefs.uiMode, true);
    }
    if (!silent && changedKeys.length > 0) {
      document.dispatchEvent(new CustomEvent('atosis:prefs-changed', {
        detail: { prefs: { ...currentPrefs }, changedKeys }
      }));
    }
    return { ...currentPrefs };
  }

  function resetPrefs() {
    currentPrefs = { ...DEFAULTS };
    savePrefs();
    applyTheme(currentPrefs.theme);
    applyUiMode(currentPrefs.uiMode, true);
    document.dispatchEvent(new CustomEvent('atosis:prefs-changed', {
      detail: { prefs: { ...currentPrefs }, changedKeys: Object.keys(DEFAULTS) }
    }));
  }

  // UI bağlama (DOM hazır olduğunda)
  function initUi() {
    const openBtn = document.getElementById('settingsFooterBtn');
    const modal = document.getElementById('settingsModal');
    const closeBtn = document.getElementById('settingsModalCloseBtn');
    const bodyEl = document.getElementById('settingsModalBody');
    const adminSection = document.getElementById('settingsAdminSection');

    // Bölüm 1: Görünüm ve Başlangıç
    const themeGroup = document.getElementById('prefThemeGroup');
    const uiModeGroup = document.getElementById('prefUiModeGroup');
    const startTabSelect = document.getElementById('prefStartTab');
    const polarisGroup = document.getElementById('prefPolarisGroup');
    const showLivePolarisToggle = document.getElementById('prefShowLivePolaris');

    // Bölüm 2: Canlı Takip ve Harita
    const defaultHatSelect = document.getElementById('prefDefaultHat');
    const refreshIntervalSelect = document.getElementById('prefRefreshInterval');
    const defaultMapLayerSelect = document.getElementById('prefDefaultMapLayer');
    const defaultTrafficToggle = document.getElementById('prefDefaultTraffic');
    const showDestTagsToggle = document.getElementById('prefShowDestTags');

    // Bölüm 3: Önbellek ve Çevrimdışı Veri
    const infoVersionEl = document.getElementById('settingsInfoVersion');
    const infoFleetEl = document.getElementById('settingsInfoFleet');
    const infoLogsEl = document.getElementById('settingsInfoLogs');
    const infoSwEl = document.getElementById('settingsInfoSw');
    const clearCacheBtn = document.getElementById('settingsClearCacheBtn');
    const clearLocalBtn = document.getElementById('settingsClearLocalBtn');
    const cacheMsgEl = document.getElementById('settingsCacheMsg');

    // Bölüm 4: Yönetici Teknik Ayarları
    const workerInput = document.getElementById('settingsWorkerUrlInput');
    const workerSaveBtn = document.getElementById('settingsSaveWorkerBtn');
    const workerTestBtn = document.getElementById('settingsTestWorkerBtn');
    const workerResetBtn = document.getElementById('settingsResetWorkerBtn');
    const workerMsgEl = document.getElementById('settingsWorkerMsg');

    const repoInput = document.getElementById('settingsLogsRepoInput');
    const repoSaveBtn = document.getElementById('settingsSaveRepoBtn');
    const repoResetBtn = document.getElementById('settingsResetRepoBtn');
    const repoMsgEl = document.getElementById('settingsRepoMsg');

    const quickAddBtn = document.getElementById('settingsQuickAddPlateBtn');
    const exportDataBtn = document.getElementById('settingsExportDataBtn');

    if (!modal) return;

    // Varsayılan Hat dropdown'ını routes.js verisinden doldur
    function populateDefaultHatOptions() {
      if (!defaultHatSelect) return;
      defaultHatSelect.innerHTML = '';
      const baseOpts = [
        { value: 'all', label: 'Tüm Aydın (39 Otobüs + AYBAN)' },
        { value: 'efeler', label: 'Efeler Şehir İçi (101–112)' }
      ];
      baseOpts.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.value;
        opt.textContent = o.label;
        defaultHatSelect.appendChild(opt);
      });

      if (typeof AYDIN_HATLARI !== 'undefined' && Array.isArray(AYDIN_HATLARI)) {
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
          defaultHatSelect.appendChild(og);
        });
      }
    }
    populateDefaultHatOptions();

    function syncInfoPanel() {
      if (infoVersionEl) infoVersionEl.textContent = APP_VERSION_LABEL;

      if (infoFleetEl) {
        if (window.ATOSIS_ADMIN && typeof window.ATOSIS_ADMIN.getFleetStats === 'function') {
          const st = window.ATOSIS_ADMIN.getFleetStats();
          infoFleetEl.textContent = `${st.totalVehicles} araç (${st.platedCount} plakalı, ${st.unplatedCount} plakasız)`;
        } else if (typeof ARACLAR !== 'undefined' && Array.isArray(ARACLAR)) {
          const total = ARACLAR.reduce((s, v) => s + (v.adet || 1), 0);
          const plated = ARACLAR.filter(v => v.plakaBelli !== false).length;
          infoFleetEl.textContent = `${total} araç (${plated} plakalı, ${total - plated} plakasız)`;
        } else {
          infoFleetEl.textContent = '-';
        }
      }

      if (infoLogsEl) {
        const localStore = safeReadJson(LOCAL_LOG_KEY, {});
        const days = Object.keys(localStore);
        const plates = new Set();
        days.forEach(d => {
          const routes = localStore[d] && localStore[d].routes;
          if (!routes || typeof routes !== 'object') return;
          Object.values(routes).forEach(vMap => {
            if (vMap && typeof vMap === 'object') {
              Object.keys(vMap).forEach(k => plates.add(k));
            }
          });
        });
        infoLogsEl.textContent = days.length > 0
          ? `${days.length} gün • ${plates.size} araç`
          : 'Kayıt yok';
      }

      if (infoSwEl) {
        if (!('serviceWorker' in navigator)) {
          infoSwEl.textContent = 'Desteklenmiyor';
        } else if (!location.protocol.startsWith('http')) {
          infoSwEl.textContent = 'Yerel dosya';
        } else {
          navigator.serviceWorker.getRegistration().then(reg => {
            if (infoSwEl) infoSwEl.textContent = reg && reg.active ? 'Aktif (çevrimdışı hazır)' : 'Pasif';
          }).catch(() => {
            if (infoSwEl) infoSwEl.textContent = 'Bilinmiyor';
          });
        }
      }
    }

    function syncFormFromPrefs() {
      if (themeGroup) {
        themeGroup.querySelectorAll('[data-pref-theme]').forEach(btn => {
          const active = btn.dataset.prefTheme === currentPrefs.theme;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      }
      if (uiModeGroup) {
        uiModeGroup.querySelectorAll('[data-pref-uimode]').forEach(btn => {
          const active = btn.dataset.prefUimode === currentPrefs.uiMode;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      }
      if (startTabSelect) startTabSelect.value = currentPrefs.startTab;
      if (polarisGroup) {
        polarisGroup.querySelectorAll('[data-pref-polaris]').forEach(btn => {
          const active = btn.dataset.prefPolaris === currentPrefs.polarisPreset;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      }
      if (showLivePolarisToggle) showLivePolarisToggle.checked = currentPrefs.showLivePolaris;
      if (defaultHatSelect) defaultHatSelect.value = currentPrefs.defaultLiveHat;
      if (refreshIntervalSelect) refreshIntervalSelect.value = String(currentPrefs.refreshIntervalMs);
      if (defaultMapLayerSelect) defaultMapLayerSelect.value = currentPrefs.defaultMapLayer;
      if (defaultTrafficToggle) defaultTrafficToggle.checked = currentPrefs.defaultTrafficOn;
      if (showDestTagsToggle) showDestTagsToggle.checked = currentPrefs.showDestTags;

      if (workerInput && window.ATOSIS_LIVE) {
        workerInput.value = window.ATOSIS_LIVE.getWorkerUrl();
      }
      if (repoInput && window.ATOSIS_DAILY) {
        repoInput.value = window.ATOSIS_DAILY.getRepo();
      }
      syncInfoPanel();
    }

    let localConfirmPending = false;
    function resetLocalConfirmBtn() {
      localConfirmPending = false;
      if (clearLocalBtn) {
        clearLocalBtn.textContent = 'Yerel Kayıtları Temizle';
        clearLocalBtn.classList.remove('is-confirm');
      }
    }

    function openModal(focusAdmin = false) {
      if (cacheMsgEl) cacheMsgEl.textContent = '';
      if (workerMsgEl) workerMsgEl.textContent = '';
      if (repoMsgEl) repoMsgEl.textContent = '';
      resetLocalConfirmBtn();
      syncFormFromPrefs();
      modal.hidden = false;
      document.body.classList.add('modal-open-lock');

      if (focusAdmin && adminSection && document.body.classList.contains('is-admin')) {
        setTimeout(() => {
          adminSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      } else if (bodyEl) {
        bodyEl.scrollTop = 0;
      }
    }

    function closeModal() {
      modal.hidden = true;
      document.body.classList.remove('modal-open-lock');
      resetLocalConfirmBtn();
    }

    if (openBtn) openBtn.addEventListener('click', () => openModal(false));
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    // Bölüm 1 olayları
    if (themeGroup) {
      themeGroup.querySelectorAll('[data-pref-theme]').forEach(btn => {
        btn.addEventListener('click', () => {
          setPrefs({ theme: btn.dataset.prefTheme });
          syncFormFromPrefs();
        });
      });
    }

    if (uiModeGroup) {
      uiModeGroup.querySelectorAll('[data-pref-uimode]').forEach(btn => {
        btn.addEventListener('click', () => {
          setPrefs({ uiMode: btn.dataset.prefUimode });
          syncFormFromPrefs();
        });
      });
    }

    if (startTabSelect) {
      startTabSelect.addEventListener('change', () => {
        setPrefs({ startTab: startTabSelect.value });
      });
    }

    if (polarisGroup) {
      polarisGroup.querySelectorAll('[data-pref-polaris]').forEach(btn => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.prefPolaris;
          setPrefs({ polarisPreset: preset });
          if (window.ATOSIS_POLARIS && typeof window.ATOSIS_POLARIS.setPreset === 'function') {
            window.ATOSIS_POLARIS.setPreset(preset);
          }
          syncFormFromPrefs();
        });
      });
    }

    if (showLivePolarisToggle) {
      showLivePolarisToggle.addEventListener('change', () => {
        setPrefs({ showLivePolaris: showLivePolarisToggle.checked });
      });
    }

    // Bölüm 2 olayları
    if (defaultHatSelect) {
      defaultHatSelect.addEventListener('change', () => {
        setPrefs({ defaultLiveHat: defaultHatSelect.value });
      });
    }

    if (refreshIntervalSelect) {
      refreshIntervalSelect.addEventListener('change', () => {
        setPrefs({ refreshIntervalMs: Number(refreshIntervalSelect.value) });
      });
    }

    if (defaultMapLayerSelect) {
      defaultMapLayerSelect.addEventListener('change', () => {
        setPrefs({ defaultMapLayer: defaultMapLayerSelect.value });
      });
    }

    if (defaultTrafficToggle) {
      defaultTrafficToggle.addEventListener('change', () => {
        setPrefs({ defaultTrafficOn: defaultTrafficToggle.checked });
      });
    }

    if (showDestTagsToggle) {
      showDestTagsToggle.addEventListener('change', () => {
        setPrefs({ showDestTags: showDestTagsToggle.checked });
      });
    }

    // Bölüm 3: Önbellek temizle & zorla yenile
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', async () => {
        clearCacheBtn.disabled = true;
        if (cacheMsgEl) cacheMsgEl.textContent = 'Önbellek temizleniyor...';
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.unregister()));
          }
          if (cacheMsgEl) cacheMsgEl.textContent = '✓ Önbellek temizlendi, sayfa yenileniyor...';
          setTimeout(() => {
            const sep = location.search ? '&' : '?';
            const cleanUrl = location.href.split('#')[0].replace(/([?&])_r=\d+&?/g, '$1').replace(/[?&]$/, '');
            location.replace(`${cleanUrl}${cleanUrl.includes('?') ? '&' : '?'}_r=${Date.now()}${location.hash}`);
          }, 450);
        } catch (err) {
          clearCacheBtn.disabled = false;
          if (cacheMsgEl) cacheMsgEl.textContent = `Temizleme hatası: ${err.message}`;
        }
      });
    }

    // Bölüm 3: Yerel kayıtları temizle (iki adımlı onay; yönetici oturumuna dokunmaz)
    if (clearLocalBtn) {
      clearLocalBtn.addEventListener('click', () => {
        if (!localConfirmPending) {
          localConfirmPending = true;
          clearLocalBtn.textContent = 'Temizlemeyi Onayla';
          clearLocalBtn.classList.add('is-confirm');
          return;
        }
        try {
          localStorage.removeItem(LOCAL_LOG_KEY);
          localStorage.removeItem(PENDING_SYNC_KEY);
          localStorage.removeItem(PREFS_KEY);
          localStorage.removeItem(POLARIS_KEY);
        } catch (_) {}
        resetPrefs();
        if (window.ATOSIS_POLARIS && typeof window.ATOSIS_POLARIS.setPreset === 'function') {
          window.ATOSIS_POLARIS.setPreset(DEFAULTS.polarisPreset);
        }
        if (window.ATOSIS_DAILY && typeof window.ATOSIS_DAILY.refresh === 'function') {
          window.ATOSIS_DAILY.refresh(false);
        }
        resetLocalConfirmBtn();
        syncFormFromPrefs();
        if (cacheMsgEl) cacheMsgEl.textContent = '✓ Yerel kayıtlar ve tercihler varsayılana sıfırlandı (yönetici oturumu korundu).';
      });
    }

    // Bölüm 4: Yönetici teknik ayarları
    if (workerSaveBtn && workerInput) {
      workerSaveBtn.addEventListener('click', () => {
        if (!window.ATOSIS_LIVE) return;
        const val = workerInput.value.trim().replace(/\/+$/, '');
        window.ATOSIS_LIVE.setWorkerUrl(val);
        if (workerMsgEl) workerMsgEl.textContent = val ? '✓ Kaydedildi, canlı bağlantı yenileniyor.' : 'Varsayılan adrese dönüldü.';
      });
    }

    if (workerTestBtn) {
      workerTestBtn.addEventListener('click', async () => {
        if (!window.ATOSIS_LIVE) return;
        const val = (workerInput ? workerInput.value.trim() : '') || window.ATOSIS_LIVE.getWorkerUrl();
        if (workerMsgEl) workerMsgEl.textContent = 'ASİS token test ediliyor...';
        const res = await window.ATOSIS_LIVE.testWorkerUrl(val);
        if (workerMsgEl) workerMsgEl.textContent = res.message;
      });
    }

    if (workerResetBtn) {
      workerResetBtn.addEventListener('click', () => {
        if (!window.ATOSIS_LIVE) return;
        window.ATOSIS_LIVE.resetWorkerUrl();
        if (workerInput) workerInput.value = window.ATOSIS_LIVE.getWorkerUrl();
        if (workerMsgEl) workerMsgEl.textContent = 'Varsayılan Vercel adresine dönüldü.';
      });
    }

    if (repoSaveBtn && repoInput) {
      repoSaveBtn.addEventListener('click', () => {
        if (!window.ATOSIS_DAILY) return;
        const val = repoInput.value.trim();
        window.ATOSIS_DAILY.setRepo(val);
        if (repoMsgEl) repoMsgEl.textContent = val ? '✓ Kaydedildi, günlük arşiv yenileniyor.' : 'Otomatik algılamaya dönüldü.';
      });
    }

    if (repoResetBtn) {
      repoResetBtn.addEventListener('click', () => {
        if (!window.ATOSIS_DAILY) return;
        window.ATOSIS_DAILY.resetRepo();
        if (repoInput) repoInput.value = window.ATOSIS_DAILY.getRepo();
        if (repoMsgEl) repoMsgEl.textContent = 'Otomatik algılamaya dönüldü.';
      });
    }

    if (quickAddBtn) {
      quickAddBtn.addEventListener('click', () => {
        closeModal();
        if (window.ATOSIS_ADMIN && typeof window.ATOSIS_ADMIN.openAddPlate === 'function') {
          window.ATOSIS_ADMIN.openAddPlate();
        }
      });
    }

    if (exportDataBtn) {
      exportDataBtn.addEventListener('click', () => {
        if (window.ATOSIS_ADMIN && typeof window.ATOSIS_ADMIN.downloadDataJs === 'function') {
          window.ATOSIS_ADMIN.downloadDataJs();
          if (cacheMsgEl) cacheMsgEl.textContent = '✓ data.js yedeği indirildi.';
        }
      });
    }

    // Dışarıdan prefs değiştiğinde (ör. Hatlar sekmesinde Polaris rengi) formu güncelle
    document.addEventListener('atosis:prefs-changed', () => {
      if (!modal.hidden) syncFormFromPrefs();
    });
    document.addEventListener('atosis:fleet-updated', () => {
      if (!modal.hidden) syncInfoPanel();
    });

    window.ATOSIS_PREFS.openSettingsModal = openModal;
    window.ATOSIS_PREFS.closeSettingsModal = closeModal;
  }

  window.ATOSIS_PREFS = {
    DEFAULTS: { ...DEFAULTS },
    get() { return { ...currentPrefs }; },
    set: setPrefs,
    reset: resetPrefs,
    applyTheme,
    getEffectiveUiMode() { return effectiveUiMode; },
    openSettingsModal() {},
    closeSettingsModal() {}
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUi);
  } else {
    initUi();
  }
})();
