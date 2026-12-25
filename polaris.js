// ATOSİS v2 — Polaris 144×19 LED Ön Hat & Durak Tabelası Simülasyonu
(() => {
  const PRESET_STORAGE_KEY = 'atosis_polaris_preset_v1';

  const PRESETS = {
    amber: {
      id: 'amber',
      label: 'Amber',
      numColor: '#ff9e00',
      numCore: '#ffd670',
      textColor: '#ff9e00',
      textCore: '#ffd670',
      railColor: '#ff3b5c',
      railCore: '#ff9eb0'
    },
    'dual-white': {
      id: 'dual-white',
      label: 'Beyaz + Amber',
      numColor: '#e2f1ff',
      numCore: '#ffffff',
      textColor: '#ff9e00',
      textCore: '#ffd670',
      railColor: '#ff3b5c',
      railCore: '#ff9eb0'
    },
    'dual-green': {
      id: 'dual-green',
      label: 'Yeşil + Amber',
      numColor: '#22c55e',
      numCore: '#bbf7d0',
      textColor: '#ff9e00',
      textCore: '#ffd670',
      railColor: '#ff3b5c',
      railCore: '#ff9eb0'
    },
    white: {
      id: 'white',
      label: 'Tam Beyaz',
      numColor: '#e2f1ff',
      numCore: '#ffffff',
      textColor: '#e2f1ff',
      textCore: '#ffffff',
      railColor: '#ff3b5c',
      railCore: '#ff9eb0'
    }
  };

  // Özel 5×7 Türkçe destekli LED bitmap yazı tipi
  const FONT_5x7 = {
    ' ': ['00000','00000','00000','00000','00000','00000','00000'],
    'A': ['01110','10001','10001','11111','10001','10001','10001'],
    'B': ['11110','10001','10001','11110','10001','10001','11110'],
    'C': ['01110','10001','10000','10000','10000','10001','01110'],
    'Ç': ['01110','10001','10000','10000','10001','01110','00100'],
    'D': ['11110','10001','10001','10001','10001','10001','11110'],
    'E': ['11111','10000','10000','11110','10000','10000','11111'],
    'F': ['11111','10000','10000','11110','10000','10000','10000'],
    'G': ['01110','10001','10000','10111','10001','10001','01110'],
    'Ğ': ['01110','00000','01110','10000','10111','10001','01110'],
    'H': ['10001','10001','10001','11111','10001','10001','10001'],
    'I': ['01110','00100','00100','00100','00100','00100','01110'],
    'İ': ['00100','00000','01110','00100','00100','00100','01110'],
    'J': ['00111','00010','00010','00010','10010','10010','01100'],
    'K': ['10001','10010','10100','11000','10100','10010','10001'],
    'L': ['10000','10000','10000','10000','10000','10000','11111'],
    'M': ['10001','11011','10101','10101','10001','10001','10001'],
    'N': ['10001','11001','10101','10011','10001','10001','10001'],
    'O': ['01110','10001','10001','10001','10001','10001','01110'],
    'Ö': ['01010','00000','01110','10001','10001','10001','01110'],
    'P': ['11110','10001','10001','11110','10000','10000','10000'],
    'Q': ['01110','10001','10001','10001','10101','10010','01101'],
    'R': ['11110','10001','10001','11110','10100','10010','10001'],
    'S': ['01111','10000','10000','01110','00001','00001','11110'],
    'Ş': ['01111','10000','01110','00001','11110','00100','01000'],
    'T': ['11111','00100','00100','00100','00100','00100','00100'],
    'U': ['10001','10001','10001','10001','10001','10001','01110'],
    'Ü': ['01010','00000','10001','10001','10001','10001','01110'],
    'V': ['10001','10001','10001','10001','10001','01010','00100'],
    'W': ['10001','10001','10001','10101','10101','11011','10001'],
    'X': ['10001','10001','01010','00100','01010','10001','10001'],
    'Y': ['10001','10001','01010','00100','00100','00100','00100'],
    'Z': ['11111','00001','00010','00100','01000','10000','11111'],
    '0': ['01110','10001','10011','10101','11001','10001','01110'],
    '1': ['00100','01100','00100','00100','00100','00100','01110'],
    '2': ['01110','10001','00001','00110','01000','10000','11111'],
    '3': ['11110','00001','00001','01110','00001','00001','11110'],
    '4': ['00010','00110','01010','10010','11111','00010','00010'],
    '5': ['11111','10000','11110','00001','00001','10001','01110'],
    '6': ['01110','10000','11110','10001','10001','10001','01110'],
    '7': ['11111','00001','00010','00100','01000','01000','01000'],
    '8': ['01110','10001','10001','01110','10001','10001','01110'],
    '9': ['01110','10001','10001','01111','00001','00010','01100'],
    '-': ['00000','00000','00000','11111','00000','00000','00000'],
    '.': ['00000','00000','00000','00000','00000','01100','01100'],
    ',': ['00000','00000','00000','00000','00100','00100','01000'],
    ':': ['00000','00100','00100','00000','00100','00100','00000'],
    '/': ['00001','00010','00010','00100','01000','01000','10000'],
    '(': ['00010','00100','01000','01000','01000','00100','00010'],
    ')': ['01000','00100','00010','00010','00010','00100','01000'],
    '&': ['01100','10010','10100','01000','10101','10010','01101'],
    '+': ['00000','00100','00100','11111','00100','00100','00000'],
    '!': ['00100','00100','00100','00100','00100','00000','00100'],
    '>': ['10000','01000','00100','00010','00100','01000','10000'],
    '•': ['00000','00000','01110','01110','01110','00000','00000'],
    '→': ['00000','00100','00010','11111','00010','00100','00000']
  };

  // Sol hat numarası bloğu için kalın 7×13 LED rakamları (gerçek Polaris ön tabela oranı)
  const FONT_NUM_7x13 = {
    '0': [
      '0111110','1111111','1100011','1100011','1100011','1100111',
      '1101011','1110011','1100011','1100011','1100011','1111111','0111110'
    ],
    '1': [
      '0001100','0011100','0111100','1101100','0001100','0001100',
      '0001100','0001100','0001100','0001100','0001100','1111111','1111111'
    ],
    '2': [
      '0111110','1111111','1100011','0000011','0000011','0000110',
      '0001100','0011000','0110000','1100000','1100000','1111111','1111111'
    ],
    '3': [
      '0111110','1111111','1100011','0000011','0000011','0011110',
      '0011110','0000011','0000011','0000011','1100011','1111111','0111110'
    ],
    '4': [
      '0000110','0001110','0011110','0110110','1100110','1100110',
      '1100110','1111111','1111111','0000110','0000110','0000110','0000110'
    ],
    '5': [
      '1111111','1111111','1100000','1100000','1100000','1111110',
      '1111111','0000011','0000011','0000011','1100011','1111111','0111110'
    ],
    '6': [
      '0111110','1111111','1100000','1100000','1100000','1111110',
      '1111111','1100011','1100011','1100011','1100011','1111111','0111110'
    ],
    '7': [
      '1111111','1111111','0000011','0000110','0000110','0001100',
      '0001100','0011000','0011000','0011000','0011000','0011000','0011000'
    ],
    '8': [
      '0111110','1111111','1100011','1100011','1100011','0111110',
      '0111110','1100011','1100011','1100011','1100011','1111111','0111110'
    ],
    '9': [
      '0111110','1111111','1100011','1100011','1100011','1111111',
      '0111111','0000011','0000011','0000011','1100011','1111111','0111110'
    ]
  };

  // Satır içi piksel ikonları (7 satır yüksekliğinde)
  const ICONS_7 = {
    TRAIN: [
      '001111100',
      '011010110',
      '011111110',
      '010111010',
      '011111110',
      '001000100',
      '010000010'
    ],
    HOSP: [
      '0011100',
      '0011100',
      '1111111',
      '1111111',
      '1111111',
      '0011100',
      '0011100'
    ],
    BUS: [
      '011111110',
      '110101011',
      '111111111',
      '101111101',
      '111111111',
      '010000010',
      '000000000'
    ]
  };

  function toLedUpper(str) {
    return String(str || '')
      .replace(/[–—]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .toLocaleUpperCase('tr-TR');
  }

  // Metin + [TREN]/[TRAIN]/[HASTANE]/[HOSP]/[OTOBUS]/[BUS] ikonlarını piksel matrisine (7 satır) çevir
  function rasterizeLine5x7(rawText) {
    const text = toLedUpper(rawText);
    const tokenRe = /\[(TRAIN|TREN|AYBAN|HOSP|HASTANE|BUS|OTOBÜS|OTOBUS)\]/g;
    const segments = [];
    let lastIdx = 0;
    let match;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIdx) {
        segments.push({ type: 'text', value: text.slice(lastIdx, match.index) });
      }
      const key = match[1];
      let iconName = 'TRAIN';
      if (key === 'HOSP' || key === 'HASTANE') iconName = 'HOSP';
      else if (key === 'BUS' || key === 'OTOBÜS' || key === 'OTOBUS') iconName = 'BUS';
      segments.push({ type: 'icon', value: iconName });
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < text.length) {
      segments.push({ type: 'text', value: text.slice(lastIdx) });
    }

    const cols = []; // her eleman 7-bit mask (row 0..6) veya array
    const pushGap = (n = 1) => {
      for (let i = 0; i < n; i++) cols.push(0);
    };
    const pushBitmap = (rows) => {
      const w = rows[0].length;
      for (let x = 0; x < w; x++) {
        let mask = 0;
        for (let y = 0; y < rows.length; y++) {
          if (rows[y][x] === '1') mask |= (1 << y);
        }
        cols.push(mask);
      }
    };

    segments.forEach((seg, sIdx) => {
      if (sIdx > 0 && cols.length > 0 && cols[cols.length - 1] !== 0) pushGap(1);
      if (seg.type === 'icon') {
        const bmp = ICONS_7[seg.value];
        if (bmp) {
          pushBitmap(bmp);
          pushGap(1);
        }
      } else {
        for (let i = 0; i < seg.value.length; i++) {
          const ch = seg.value[i];
          if (ch === ' ') {
            pushGap(3);
            continue;
          }
          const glyph = FONT_5x7[ch] || FONT_5x7[ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] || FONT_5x7[' '];
          pushBitmap(glyph);
          pushGap(1);
        }
      }
    });

    while (cols.length > 0 && cols[cols.length - 1] === 0) cols.pop();
    return cols;
  }

  class PolarisFrontSign {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.cols = options.cols || 144;
      this.rows = options.rows || 19;
      this.pitch = options.pitch || 6; // her LED hücresi px (iç çözünürlük: 864 × 114)
      this.padX = options.padX || 8;
      this.padY = options.padY || 8;
      this.numZoneEnd = 33; // 0..32 sol hat numarası bloğu, 34..143 sağ metin bloğu
      this.textZoneStart = 35;
      this.textZoneWidth = this.cols - this.textZoneStart - 1; // 108 LED sütunu

      this.presetId = options.preset || 'amber';
      this.code = 'AYBAN';
      this.isRail = true;
      this.topText = '[TREN] KÖŞK GAR';
      this.bottomText = 'İNCİRLİOVA - AYDIN GAR';
      this.topCols = [];
      this.bottomCols = [];
      this.paused = false;
      this.visible = true;

      this.scrollTop = 0;
      this.scrollBottom = 0;
      this.topHoldUntil = 0;
      this.bottomHoldUntil = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      this.sprites = {};
      this.bgCanvas = null;

      this._initCanvas();
      this._buildSprites();
      this._buildBackground();
      this.setContent({
        code: this.code,
        isRail: this.isRail,
        topText: this.topText,
        bottomText: this.bottomText
      });
      this.start();
    }

    _initCanvas() {
      this.w = this.cols * this.pitch + this.padX * 2;
      this.h = this.rows * this.pitch + this.padY * 2;
      this.canvas.width = this.w;
      this.canvas.height = this.h;
    }

    _makeDotSprite(color, coreColor) {
      const size = this.pitch * 3;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const cx = size / 2;
      const cy = size / 2;
      const r = this.pitch * 0.38;

      // Yumuşak LED ışıma halesi
      const glow = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, this.pitch * 1.25);
      glow.addColorStop(0, color);
      glow.addColorStop(0.35, color + 'bb');
      glow.addColorStop(0.7, color + '33');
      glow.addColorStop(1, color + '00');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(cx, cy, this.pitch * 1.25, 0, Math.PI * 2);
      g.fill();

      // LED diyot gövdesi
      g.fillStyle = color;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();

      // Parlak merkez çekirdek
      g.fillStyle = coreColor;
      g.beginPath();
      g.arc(cx - r * 0.15, cy - r * 0.15, r * 0.45, 0, Math.PI * 2);
      g.fill();

      return c;
    }

    _buildSprites() {
      const p = PRESETS[this.presetId] || PRESETS.amber;
      this.sprites = {
        num: this._makeDotSprite(p.numColor, p.numCore),
        text: this._makeDotSprite(p.textColor, p.textCore),
        rail: this._makeDotSprite(p.railColor, p.railCore)
      };
    }

    _buildBackground() {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      const g = c.getContext('2d', { alpha: false });

      // Koyu Polaris kasa zemini (#07080a)
      g.fillStyle = '#07080a';
      g.fillRect(0, 0, this.w, this.h);

      // Hafif iç çerçeve
      g.strokeStyle = '#14171c';
      g.lineWidth = 1;
      g.strokeRect(0.5, 0.5, this.w - 1, this.h - 1);

      // Sönük 144×19 LED diyot ızgarası
      const r = this.pitch * 0.34;
      g.fillStyle = '#16191f';
      for (let row = 0; row < this.rows; row++) {
        const cy = this.padY + row * this.pitch + this.pitch / 2;
        for (let col = 0; col < this.cols; col++) {
          const cx = this.padX + col * this.pitch + this.pitch / 2;
          g.beginPath();
          g.arc(cx, cy, r, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Sol hat numarası ile sağ güzergâh bloğu arasında ince mat ayrım çizgisi
      const divX = this.padX + (this.numZoneEnd + 0.5) * this.pitch;
      g.strokeStyle = 'rgba(255,255,255,0.035)';
      g.beginPath();
      g.moveTo(divX, this.padY);
      g.lineTo(divX, this.h - this.padY);
      g.stroke();

      this.bgCanvas = c;
    }

    setPreset(presetId) {
      if (!PRESETS[presetId]) return;
      this.presetId = presetId;
      this._buildSprites();
      this.renderFrame();
    }

    setPaused(paused) {
      this.paused = Boolean(paused);
      this.lastFrameTime = performance.now();
    }

    setVisible(visible) {
      this.visible = Boolean(visible);
      if (this.visible) {
        this.lastFrameTime = performance.now();
        this.renderFrame();
        if (!this.rafId) this.start();
      } else if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setContent({ code, isRail, topText, bottomText }) {
      const nextCode = toLedUpper(code || '');
      const nextTop = toLedUpper(topText || '');
      const nextBottom = toLedUpper(bottomText || '');
      const nextRail = Boolean(isRail) || nextCode === 'AYBAN';

      const changedTop = nextTop !== this.topText;
      const changedBottom = nextBottom !== this.bottomText;

      this.code = nextCode;
      this.isRail = nextRail;
      this.topText = nextTop;
      this.bottomText = nextBottom;

      if (changedTop || this.topCols.length === 0) {
        this.topCols = rasterizeLine5x7(nextTop);
        this.scrollTop = 0;
        this.topHoldUntil = performance.now() + 1400;
      }
      if (changedBottom || this.bottomCols.length === 0) {
        this.bottomCols = rasterizeLine5x7(nextBottom);
        this.scrollBottom = 0;
        this.bottomHoldUntil = performance.now() + 1600;
      }

      this.renderFrame();
    }

    _drawLed(col, row, sprite) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return;
      const x = this.padX + col * this.pitch - this.pitch;
      const y = this.padY + row * this.pitch - this.pitch;
      this.ctx.drawImage(sprite, x, y);
    }

    _renderCodeBlock() {
      const code = this.code || '';
      if (!code) return;

      const zoneWidth = this.numZoneEnd - 1; // cols 1..32 -> 32 sütun
      const sprite = this.isRail ? this.sprites.rail : this.sprites.num;

      // AYBAN özel görünümü: üstte tren ikonu, altta AYBAN (5×7)
      if (code === 'AYBAN') {
        const trainBmp = ICONS_7.TRAIN;
        const iconStartX = 1 + Math.floor((zoneWidth - trainBmp[0].length) / 2);
        for (let r = 0; r < trainBmp.length; r++) {
          for (let c = 0; c < trainBmp[r].length; c++) {
            if (trainBmp[r][c] === '1') this._drawLed(iconStartX + c, 2 + r, sprite);
          }
        }
        const labelCols = rasterizeLine5x7('AYBAN'); // 29 sütun
        const textStartX = 1 + Math.max(0, Math.floor((zoneWidth - labelCols.length) / 2));
        for (let i = 0; i < labelCols.length && textStartX + i < this.numZoneEnd; i++) {
          const mask = labelCols[i];
          for (let r = 0; r < 7; r++) {
            if (mask & (1 << r)) this._drawLed(textStartX + i, 11 + r, sprite);
          }
        }
        return;
      }

      // 1-3 haneli saf rakam hat kodları (101, 403, 607 vb.) -> büyük kalın 7×13 rakam
      if (/^\d{1,3}$/.test(code)) {
        const charW = 7;
        const gap = code.length === 3 ? 2 : 3;
        const totalW = code.length * charW + (code.length - 1) * gap;
        let startX = 1 + Math.max(0, Math.floor((zoneWidth - totalW) / 2));
        const startY = 3; // 13 satır -> 3..15 (19 satırda tam ortalı)

        for (let i = 0; i < code.length; i++) {
          const bmp = FONT_NUM_7x13[code[i]];
          if (bmp) {
            for (let r = 0; r < bmp.length; r++) {
              for (let c = 0; c < bmp[r].length; c++) {
                if (bmp[r][c] === '1') this._drawLed(startX + c, startY + r, sprite);
              }
            }
          }
          startX += charW + gap;
        }
        return;
      }

      // Diğer alfanümerik hat kodları -> 5×7 ortalanmış
      const cols = rasterizeLine5x7(code.slice(0, 5));
      const startX = 1 + Math.max(0, Math.floor((zoneWidth - cols.length) / 2));
      const startY = 6;
      for (let i = 0; i < cols.length && startX + i < this.numZoneEnd; i++) {
        const mask = cols[i];
        for (let r = 0; r < 7; r++) {
          if (mask & (1 << r)) this._drawLed(startX + i, startY + r, sprite);
        }
      }
    }

    _renderTextLine(cols, startRow, scrollOffset, sprite) {
      if (!cols || cols.length === 0) return;
      const avail = this.textZoneWidth;
      const baseCol = this.textZoneStart;

      if (cols.length <= avail) {
        // Sığıyorsa yatayda ortala
        const padLeft = Math.floor((avail - cols.length) / 2);
        for (let i = 0; i < cols.length; i++) {
          const mask = cols[i];
          if (!mask) continue;
          for (let r = 0; r < 7; r++) {
            if (mask & (1 << r)) this._drawLed(baseCol + padLeft + i, startRow + r, sprite);
          }
        }
      } else {
        // Taşıyorsa pürüzsüz sonsuz kayan yazı (arada 18 sütun boşlukla döngü)
        const loopGap = 18;
        const cycleLen = cols.length + loopGap;
        const offset = Math.floor(scrollOffset) % cycleLen;
        for (let x = 0; x < avail; x++) {
          const srcIdx = (offset + x) % cycleLen;
          if (srcIdx >= cols.length) continue;
          const mask = cols[srcIdx];
          if (!mask) continue;
          for (let r = 0; r < 7; r++) {
            if (mask & (1 << r)) this._drawLed(baseCol + x, startRow + r, sprite);
          }
        }
      }
    }

    renderFrame() {
      this.ctx.drawImage(this.bgCanvas, 0, 0);
      this._renderCodeBlock();

      const hasBottom = this.bottomCols && this.bottomCols.length > 0;
      const textSprite = this.sprites.text;

      if (hasBottom) {
        this._renderTextLine(this.topCols, 2, this.scrollTop, textSprite);
        this._renderTextLine(this.bottomCols, 11, this.scrollBottom, textSprite);
      } else {
        // Tek satır varsa dikeyde ortala
        this._renderTextLine(this.topCols, 6, this.scrollTop, textSprite);
      }
    }

    _tick(now) {
      if (!this.visible) {
        this.rafId = null;
        return;
      }

      if (!document.hidden && !this.paused) {
        const dt = Math.min(0.08, Math.max(0, (now - (this.lastFrameTime || now)) / 1000));
        this.lastFrameTime = now;

        const speed = 15; // LED sütunu / saniye (gerçek Polaris kayma hızı)
        let dirty = false;

        if (this.topCols.length > this.textZoneWidth && now >= this.topHoldUntil) {
          const prev = Math.floor(this.scrollTop);
          const cycle = this.topCols.length + 18;
          this.scrollTop = (this.scrollTop + speed * dt) % cycle;
          if (Math.floor(this.scrollTop) !== prev) {
            dirty = true;
            if (Math.floor(this.scrollTop) === 0) this.topHoldUntil = now + 1500;
          }
        }

        if (this.bottomCols.length > this.textZoneWidth && now >= this.bottomHoldUntil) {
          const prev = Math.floor(this.scrollBottom);
          const cycle = this.bottomCols.length + 18;
          this.scrollBottom = (this.scrollBottom + speed * dt) % cycle;
          if (Math.floor(this.scrollBottom) !== prev) {
            dirty = true;
            if (Math.floor(this.scrollBottom) === 0) this.bottomHoldUntil = now + 1500;
          }
        }

        if (dirty) this.renderFrame();
      } else {
        this.lastFrameTime = now;
      }

      this.rafId = requestAnimationFrame(t => this._tick(t));
    }

    start() {
      if (this.rafId) return;
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(t => this._tick(t));
    }
  }

  window.PolarisFrontSign = PolarisFrontSign;

  // ---------------------------------------------------------------------------
  // ATOSİS Entegrasyon Yöneticisi (Hatlar Sekmesi + Canlı Takip Mini Tabela)
  // ---------------------------------------------------------------------------
  function loadSavedPreset() {
    try {
      const saved = localStorage.getItem(PRESET_STORAGE_KEY);
      if (saved && PRESETS[saved]) return saved;
    } catch (_) {}
    return 'amber';
  }

  function savePreset(id) {
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, id);
    } catch (_) {}
  }

  function decorateDestination(text, isRail = false) {
    const up = toLedUpper(text);
    if (!up) return '';
    if (isRail) return `[TREN] ${up}`;
    if (up.includes('HASTANE')) return `[HASTANE] ${up}`;
    if (up.includes('OTOGAR')) return `[OTOBÜS] ${up}`;
    return up;
  }

  function parseRouteForSign(code, name, dirIndex = 0, stops = []) {
    const meta = (typeof AYDIN_HATLARI !== 'undefined')
      ? AYDIN_HATLARI.find(r => r.code === code)
      : null;

    const isRail = code === 'AYBAN' || Boolean(meta && meta.isRail);
    const isReturn = Number(dirIndex) === 1;

    // Hat adından başındaki kodu ve sembolleri temizleyip ara noktaları çıkar
    const cleanName = String((meta && meta.name) || name || '')
      .replace(/^🚆\s*/, '')
      .replace(/^AYBAN\s*[•–-]\s*/i, '')
      .replace(new RegExp(`^${String(code).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s–-]+`), '')
      .replace(/\bBANLİYÖ\b/gi, '')
      .trim();

    const parts = cleanName
      .split(/\s*[–-]\s*/)
      .map(s => s.trim())
      .filter(Boolean);

    if (isRail) {
      const top = isReturn ? '[TREN] İNCİRLİOVA GAR' : '[TREN] KÖŞK GAR';
      const bottom = isReturn
        ? 'UMURLU - ASTİM - AYDIN GAR - ŞEHİR HAST.'
        : 'ŞEHİR HAST. - AYDIN GAR - ASTİM - UMURLU';
      return { code: 'AYBAN', isRail: true, topText: top, bottomText: bottom, hasAybanTransfer: true };
    }

    if (meta && meta.ring) {
      return {
        code,
        isRail: false,
        topText: decorateDestination(meta.to || cleanName || 'RİNG HATTI', false),
        bottomText: 'RİNG SEFERİ • AYDIN BÜYÜKŞEHİR',
        hasAybanTransfer: false
      };
    }

    const ordered = isReturn ? [...parts].reverse() : [...parts];
    let dest = '';
    let viaList = [];

    if (ordered.length >= 2) {
      dest = ordered[ordered.length - 1];
      viaList = ordered.slice(0, ordered.length - 1);
    } else if (meta && meta.from && meta.to) {
      dest = isReturn ? meta.from : meta.to;
      viaList = [isReturn ? meta.to : meta.from];
    } else {
      dest = cleanName || `HAT ${code}`;
    }

    // Yüklenen duraklar içinde AYBAN aktarması varsa yakala
    const aybanStations = [];
    if (Array.isArray(stops)) {
      const seen = new Set();
      stops.forEach(st => {
        if (st && st.aybanTransfer && st.aybanTransfer.station) {
          const sn = st.aybanTransfer.station.shortName || st.aybanTransfer.station.name;
          if (sn && !seen.has(sn)) {
            seen.add(sn);
            aybanStations.push(sn);
          }
        }
      });
    }

    const topText = decorateDestination(dest, false);
    let bottomText = viaList.join(' - ');
    if (aybanStations.length > 0) {
      const transferTag = `[TREN] AYBAN AKTARMA (${aybanStations.slice(0, 2).join(', ')})`;
      bottomText = bottomText ? `${bottomText}  •  ${transferTag}` : transferTag;
    } else if (!bottomText) {
      bottomText = isReturn ? 'DÖNÜŞ GÜZERGAHI' : 'GİDİŞ GÜZERGAHI';
    }

    return {
      code,
      isRail: false,
      topText,
      bottomText,
      hasAybanTransfer: aybanStations.length > 0,
      aybanStations
    };
  }

  let activePreset = loadSavedPreset();
  let guideSign = null;
  let liveSign = null;
  let guideMode = 'route'; // 'route' | 'stops' | 'custom'
  let guideRouteCtx = null; // { code, name, dirIndex, stops }
  let stopCycleTimer = null;
  let stopCycleIdx = 0;
  let tempStopTimeout = null;

  const guideCanvas = document.getElementById('polarisGuideCanvas');
  const guidePresetRow = document.getElementById('polarisPresetRow');
  const guideModeRow = document.getElementById('polarisModeRow');
  const guidePauseBtn = document.getElementById('polarisPauseBtn');
  const guideMetaBadge = document.getElementById('polarisMetaBadge');
  const guideCustomBox = document.getElementById('polarisCustomBox');
  const customCodeInput = document.getElementById('polarisCustomCode');
  const customTopInput = document.getElementById('polarisCustomTop');
  const customBottomInput = document.getElementById('polarisCustomBottom');

  const liveWrap = document.getElementById('livePolarisWrap');
  const liveCanvas = document.getElementById('polarisLiveCanvas');

  function syncPresetButtons() {
    if (!guidePresetRow) return;
    guidePresetRow.querySelectorAll('[data-polaris-preset]').forEach(btn => {
      const active = btn.dataset.polarisPreset === activePreset;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function applyPreset(presetId) {
    if (!PRESETS[presetId]) return;
    activePreset = presetId;
    savePreset(presetId);
    if (guideSign) guideSign.setPreset(presetId);
    if (liveSign) liveSign.setPreset(presetId);
    syncPresetButtons();
  }

  function stopAnnouncementCycle() {
    if (stopCycleTimer) {
      clearInterval(stopCycleTimer);
      stopCycleTimer = null;
    }
    if (tempStopTimeout) {
      clearTimeout(tempStopTimeout);
      tempStopTimeout = null;
    }
  }

  function renderStopToGuideSign(stop, idx, total) {
    if (!guideSign || !guideRouteCtx || !stop) return;
    const isRail = guideRouteCtx.code === 'AYBAN';
    const numStr = `${idx + 1}/${total}`;
    let topText = `${isRail ? '[TREN] ' : ''}DURAK ${numStr}: ${stop.name}`;
    let bottomText = '';

    if (stop.aybanTransfer && stop.aybanTransfer.station) {
      bottomText = `[TREN] AYBAN AKTARMA: ${stop.aybanTransfer.station.name} (${stop.aybanTransfer.distance}M)`;
    } else if (stop.mainlineTransfer) {
      bottomText = '[TREN] TCDD ANAHAT & BÖLGESEL TREN AKTARMA';
    } else if (isRail && Array.isArray(stop.times) && window.AYBAN_DATA) {
      const next = window.AYBAN_DATA.getNextDeparture(stop.times);
      bottomText = next
        ? (next.tomorrow
            ? `İLK SEFER YARIN ${next.time.replace('*', '')}`
            : `SONRAKİ TREN: ${next.time.replace('*', '')} (${next.diffMin} DK)`)
        : (stop.note || 'AYBAN BANLİYÖ İSTASYONU');
    } else {
      const parsed = parseRouteForSign(guideRouteCtx.code, guideRouteCtx.name, guideRouteCtx.dirIndex, []);
      bottomText = `YÖN: ${parsed.topText.replace(/\[[^\]]+\]\s*/g, '')}`;
    }

    guideSign.setContent({
      code: guideRouteCtx.code,
      isRail,
      topText,
      bottomText
    });
    if (guideMetaBadge) {
      guideMetaBadge.textContent = `Durak Anonsu • ${numStr}`;
    }
  }

  function refreshGuideDisplay() {
    if (!guideSign) return;
    stopAnnouncementCycle();

    if (guideMode === 'custom') {
      const code = (customCodeInput ? customCodeInput.value : '101') || '101';
      const top = (customTopInput ? customTopInput.value : '') || 'AYDIN BÜYÜKŞEHİR';
      const bottom = customBottomInput ? customBottomInput.value : '';
      guideSign.setContent({
        code,
        isRail: toLedUpper(code) === 'AYBAN',
        topText: top,
        bottomText: bottom
      });
      if (guideMetaBadge) guideMetaBadge.textContent = 'Özel Tabela • 144×19';
      return;
    }

    if (!guideRouteCtx) return;
    const { code, name, dirIndex, stops } = guideRouteCtx;

    if (guideMode === 'stops' && Array.isArray(stops) && stops.length > 0) {
      stopCycleIdx = stopCycleIdx % stops.length;
      renderStopToGuideSign(stops[stopCycleIdx], stopCycleIdx, stops.length);
      stopCycleTimer = setInterval(() => {
        if (!guideSign || guideSign.paused || !guideSign.visible || guideMode !== 'stops') return;
        if (!guideRouteCtx || !Array.isArray(guideRouteCtx.stops) || guideRouteCtx.stops.length === 0) return;
        stopCycleIdx = (stopCycleIdx + 1) % guideRouteCtx.stops.length;
        renderStopToGuideSign(guideRouteCtx.stops[stopCycleIdx], stopCycleIdx, guideRouteCtx.stops.length);
      }, 4200);
      return;
    }

    const parsed = parseRouteForSign(code, name, dirIndex, stops);
    guideSign.setContent(parsed);
    if (guideMetaBadge) {
      const dirText = code === 'AYBAN'
        ? (dirIndex === 1 ? 'Köşk → İncirliova' : 'İncirliova → Köşk')
        : (dirIndex === 1 ? 'Dönüş' : 'Gidiş');
      guideMetaBadge.textContent = `Polaris 144×19 • ${dirText}`;
    }
  }

  function setGuideMode(mode) {
    guideMode = mode;
    if (guideModeRow) {
      guideModeRow.querySelectorAll('[data-polaris-mode]').forEach(btn => {
        const active = btn.dataset.polarisMode === mode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    if (guideCustomBox) {
      guideCustomBox.hidden = mode !== 'custom';
    }
    if (mode === 'custom' && guideRouteCtx && customCodeInput && !customCodeInput.dataset.dirty) {
      const parsed = parseRouteForSign(guideRouteCtx.code, guideRouteCtx.name, guideRouteCtx.dirIndex, guideRouteCtx.stops);
      customCodeInput.value = parsed.code;
      if (customTopInput) customTopInput.value = parsed.topText;
      if (customBottomInput) customBottomInput.value = parsed.bottomText;
    }
    refreshGuideDisplay();
  }

  // Başlatma
  if (guideCanvas) {
    guideSign = new PolarisFrontSign(guideCanvas, { preset: activePreset });
    guideSign.setVisible(false); // Hatlar sekmesi açılınca aktif olur
  }

  if (liveCanvas) {
    liveSign = new PolarisFrontSign(liveCanvas, { preset: activePreset });
    liveSign.setVisible(false); // Tek hat seçilince aktif olur
  }

  syncPresetButtons();

  if (guidePresetRow) {
    guidePresetRow.querySelectorAll('[data-polaris-preset]').forEach(btn => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.polarisPreset));
    });
  }

  if (guideModeRow) {
    guideModeRow.querySelectorAll('[data-polaris-mode]').forEach(btn => {
      btn.addEventListener('click', () => setGuideMode(btn.dataset.polarisMode));
    });
  }

  if (guidePauseBtn) {
    guidePauseBtn.addEventListener('click', () => {
      if (!guideSign) return;
      const next = !guideSign.paused;
      guideSign.setPaused(next);
      guidePauseBtn.textContent = next ? '▶ Devam' : '⏸ Duraklat';
      guidePauseBtn.setAttribute('aria-pressed', String(next));
    });
  }

  [customCodeInput, customTopInput, customBottomInput].forEach(inp => {
    if (!inp) return;
    inp.addEventListener('input', () => {
      inp.dataset.dirty = '1';
      if (guideMode === 'custom') refreshGuideDisplay();
    });
  });

  if (guideCustomBox) {
    guideCustomBox.querySelectorAll('[data-insert-icon]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!customTopInput) return;
        const token = btn.dataset.insertIcon;
        customTopInput.value = `${token} ${customTopInput.value.replace(/^\[(TREN|HASTANE|OTOBÜS)\]\s*/i, '')}`.trim();
        customTopInput.dataset.dirty = '1';
        if (guideMode === 'custom') refreshGuideDisplay();
      });
    });
  }

  // Sekme yaşam döngüsü (görünmeyen sekmede CPU tüketmesin)
  document.addEventListener('atosis:tab-routes', () => {
    if (guideSign) guideSign.setVisible(true);
    if (liveSign) liveSign.setVisible(false);
  });

  document.addEventListener('atosis:tab-live', () => {
    if (guideSign) guideSign.setVisible(false);
    if (liveSign && liveWrap && !liveWrap.hidden) liveSign.setVisible(true);
  });

  ['atosis:tab-lookup', 'atosis:tab-daily'].forEach(ev => {
    document.addEventListener(ev, () => {
      if (guideSign) guideSign.setVisible(false);
      if (liveSign) liveSign.setVisible(false);
    });
  });

  window.ATOSIS_POLARIS = {
    updateGuideRoute({ code, name, dirIndex = 0, stops = [] }) {
      const sameRoute = guideRouteCtx && guideRouteCtx.code === code && guideRouteCtx.dirIndex === dirIndex;
      guideRouteCtx = { code, name, dirIndex, stops };
      if (!sameRoute) stopCycleIdx = 0;

      // Durak listesi boşsa "Durak Anonsu" modunu otomatik Hat Tabelası'na çekme, sadece mevcut veriyi yenile
      if (guideMode !== 'custom') {
        refreshGuideDisplay();
      }
    },

    announceStop(stop, idx, total) {
      if (!guideSign || !guideRouteCtx || !stop) return;
      if (guideMode === 'custom') return;
      stopAnnouncementCycle();
      stopCycleIdx = idx;
      renderStopToGuideSign(stop, idx, total);

      // "Hat Tabelası" modundaysa 7 saniye durak anonsu gösterip tekrar hat tabelasına dön
      if (guideMode === 'route') {
        tempStopTimeout = setTimeout(() => {
          if (guideMode === 'route') refreshGuideDisplay();
        }, 7000);
      } else if (guideMode === 'stops') {
        // Durak anonsu modundaysa bu duraktan devam et
        stopCycleTimer = setInterval(() => {
          if (!guideSign || guideSign.paused || !guideSign.visible || guideMode !== 'stops') return;
          if (!guideRouteCtx || !Array.isArray(guideRouteCtx.stops) || guideRouteCtx.stops.length === 0) return;
          stopCycleIdx = (stopCycleIdx + 1) % guideRouteCtx.stops.length;
          renderStopToGuideSign(guideRouteCtx.stops[stopCycleIdx], stopCycleIdx, guideRouteCtx.stops.length);
        }, 4200);
      }
    },

    updateLiveRoute(hatCode) {
      if (!liveWrap || !liveSign) return;
      const isSingle = Boolean(hatCode && hatCode !== 'all' && hatCode !== 'efeler');
      liveWrap.hidden = !isSingle;
      if (!isSingle) {
        liveSign.setVisible(false);
        return;
      }
      const parsed = parseRouteForSign(hatCode, '', 0, []);
      liveSign.setContent(parsed);
      liveSign.setVisible(true);
    },

    setPreset: applyPreset,
    PRESETS
  };
})();
