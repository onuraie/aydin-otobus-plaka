// ATOSİS v2 — Polaris 144×19 Statik LED Ön Hat Tabelası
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

  // Orantılı 5×7 Türkçe destekli LED bitmap yazı tipi
  const FONT_5x7 = {
    ' ': ['00','00','00','00','00','00','00'],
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
    'I': ['111','010','010','010','010','010','111'],
    'İ': ['010','000','111','010','010','010','111'],
    'J': ['00111','00010','00010','00010','10010','10010','01100'],
    'K': ['10001','10010','10100','11000','10100','10010','10001'],
    'L': ['1000','1000','1000','1000','1000','1000','1111'],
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
    '1': ['010','110','010','010','010','010','111'],
    '2': ['01110','10001','00001','00110','01000','10000','11111'],
    '3': ['11110','00001','00001','01110','00001','00001','11110'],
    '4': ['0010','0110','1010','1010','1111','0010','0010'],
    '5': ['11111','10000','11110','00001','00001','10001','01110'],
    '6': ['01110','10000','11110','10001','10001','10001','01110'],
    '7': ['11111','00001','00010','00100','01000','01000','01000'],
    '8': ['01110','10001','10001','01110','10001','10001','01110'],
    '9': ['01110','10001','10001','01111','00001','00010','01100'],
    '-': ['000','000','000','111','000','000','000'],
    '.': ['0','0','0','0','0','1','1'],
    ',': ['00','00','00','00','01','01','10'],
    ':': ['0','1','1','0','1','1','0'],
    '/': ['001','010','010','010','010','100','100'],
    '(': ['01','10','10','10','10','10','01'],
    ')': ['10','01','01','01','01','01','10'],
    '&': ['01100','10010','10100','01000','10101','10010','01101'],
    '+': ['000','010','010','111','010','010','000'],
    '!': ['1','1','1','1','1','0','1'],
    '>': ['100','010','001','010','100','000','000'],
    '•': ['00','00','11','11','00','00','00'],
    '→': ['00000','00100','00010','11111','00010','00100','00000']
  };

  // Uzun statik satırlar için daraltılmış (4×7) Polaris yazı tipi
  const FONT_COND_4x7 = {
    ' ': ['00','00','00','00','00','00','00'],
    'A': ['0110','1001','1001','1111','1001','1001','1001'],
    'B': ['1110','1001','1001','1110','1001','1001','1110'],
    'C': ['0111','1000','1000','1000','1000','1000','0111'],
    'Ç': ['0111','1000','1000','1000','1000','0111','0010'],
    'D': ['1110','1001','1001','1001','1001','1001','1110'],
    'E': ['1111','1000','1000','1110','1000','1000','1111'],
    'F': ['1111','1000','1000','1110','1000','1000','1000'],
    'G': ['0111','1000','1000','1011','1001','1001','0111'],
    'Ğ': ['0110','0000','0111','1000','1011','1001','0111'],
    'H': ['1001','1001','1001','1111','1001','1001','1001'],
    'I': ['1','1','1','1','1','1','1'],
    'İ': ['1','0','1','1','1','1','1'],
    'J': ['0011','0001','0001','0001','1001','1001','0110'],
    'K': ['1001','1010','1100','1100','1010','1001','1001'],
    'L': ['100','100','100','100','100','100','111'],
    'M': ['10001','11011','10101','10001','10001','10001','10001'],
    'N': ['1001','1101','1101','1011','1011','1001','1001'],
    'O': ['0110','1001','1001','1001','1001','1001','0110'],
    'Ö': ['1001','0000','0110','1001','1001','1001','0110'],
    'P': ['1110','1001','1001','1110','1000','1000','1000'],
    'R': ['1110','1001','1001','1110','1010','1001','1001'],
    'S': ['0111','1000','1000','0110','0001','0001','1110'],
    'Ş': ['0111','1000','0110','0001','1110','0010','0100'],
    'T': ['111','010','010','010','010','010','010'],
    'U': ['1001','1001','1001','1001','1001','1001','0110'],
    'Ü': ['1001','0000','1001','1001','1001','1001','0110'],
    'V': ['1001','1001','1001','1001','1001','0110','0110'],
    'Y': ['101','101','101','010','010','010','010'],
    'Z': ['1111','0001','0010','0100','1000','1000','1111'],
    '-': ['00','00','00','11','00','00','00'],
    '.': ['0','0','0','0','0','1','1'],
    '/': ['001','010','010','010','100','100','000'],
    '•': ['00','00','11','11','00','00','00']
  };

  // Sol hat numarası bloğu için kalın 7×13 LED rakamları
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

  function rasterizeLine(rawText, condensed = false) {
    const font = condensed ? FONT_COND_4x7 : FONT_5x7;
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

    const cols = [];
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
          pushGap(condensed ? 1 : 2);
        }
      } else {
        for (let i = 0; i < seg.value.length; i++) {
          const ch = seg.value[i];
          if (ch === ' ') {
            pushGap(condensed ? 1 : 2);
            continue;
          }
          const baseCh = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const glyph = font[ch] || FONT_5x7[ch] || font[baseCh] || FONT_5x7[baseCh] || FONT_5x7[' '];
          pushBitmap(glyph);
          pushGap(1);
        }
      }
    });

    while (cols.length > 0 && cols[cols.length - 1] === 0) cols.pop();
    return cols;
  }

  // Statik sığdırma: önce normal 5×7, sığmazsa kısaltma adımları, gerekirse daraltılmış 4×7
  function fitStaticLine(rawText, maxCols) {
    const base = toLedUpper(rawText);
    if (!base) return [];

    const steps = [
      s => s,
      s => s.replace(/ MAHALLESİ/g, ' MAH.').replace(/ FAKÜLTESİ/g, ' FAK.').replace(/ HASTANESİ/g, ' HAST.'),
      s => s.replace(/\s*-\s*/g, '-'),
      s => s
        .replace(/ŞEHİR HAST\./g, 'Ş.HAST.')
        .replace(/DEVLET HAST\./g, 'D.HAST.')
        .replace(/VETERİNER FAK\./g, 'VET.FAK.')
        .replace(/MİMAR SİNAN/g, 'M.SİNAN')
        .replace(/FORUM AYDIN/g, 'FORUM')
        .replace(/YENİ OTOGAR/g, 'OTOGAR'),
      s => s.replace(/\s*MAH\./g, '').replace(/\s+/g, ' ').trim()
    ];

    let cur = base;
    for (const fn of steps) {
      cur = fn(cur);
      const cols = rasterizeLine(cur, false);
      if (cols.length <= maxCols) return cols;
    }

    cur = base;
    for (const fn of steps) {
      cur = fn(cur);
      const cols = rasterizeLine(cur, true);
      if (cols.length <= maxCols) return cols;
    }

    // Hâlâ sığmıyorsa (ör. çok uzun özel yazı) kırparak statik göster
    return rasterizeLine(cur, true).slice(0, maxCols);
  }

  class PolarisFrontSign {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.cols = options.cols || 144;
      this.rows = options.rows || 19;
      this.pitch = options.pitch || 6; // 880 × 130 iç çözünürlük
      this.padX = options.padX || 8;
      this.padY = options.padY || 8;
      this.numZoneEnd = 33; // 0..32 sol hat kodu bloğu
      this.textZoneStart = 35;
      this.textZoneWidth = this.cols - this.textZoneStart - 1; // 108 LED sütunu

      this.presetId = options.preset || 'amber';
      this.code = 'AYBAN';
      this.isRail = true;
      this.topText = '[TREN] KÖŞK GAR';
      this.bottomText = 'Ş.HAST. - AYDIN GAR - ASTİM';
      this.topCols = [];
      this.bottomCols = [];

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

      const glow = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, this.pitch * 1.25);
      glow.addColorStop(0, color);
      glow.addColorStop(0.35, color + 'bb');
      glow.addColorStop(0.7, color + '33');
      glow.addColorStop(1, color + '00');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(cx, cy, this.pitch * 1.25, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = color;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();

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

      g.fillStyle = '#07080a';
      g.fillRect(0, 0, this.w, this.h);

      g.strokeStyle = '#14171c';
      g.lineWidth = 1;
      g.strokeRect(0.5, 0.5, this.w - 1, this.h - 1);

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

    setContent({ code, isRail, topText, bottomText }) {
      this.code = toLedUpper(code || '');
      this.isRail = Boolean(isRail) || this.code === 'AYBAN';
      this.topText = toLedUpper(topText || '');
      this.bottomText = toLedUpper(bottomText || '');
      this.topCols = fitStaticLine(this.topText, this.textZoneWidth);
      this.bottomCols = fitStaticLine(this.bottomText, this.textZoneWidth);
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

      const zoneWidth = this.numZoneEnd - 1;
      const sprite = this.isRail ? this.sprites.rail : this.sprites.num;

      if (code === 'AYBAN') {
        const trainBmp = ICONS_7.TRAIN;
        const iconStartX = 1 + Math.floor((zoneWidth - trainBmp[0].length) / 2);
        for (let r = 0; r < trainBmp.length; r++) {
          for (let c = 0; c < trainBmp[r].length; c++) {
            if (trainBmp[r][c] === '1') this._drawLed(iconStartX + c, 2 + r, sprite);
          }
        }
        const labelCols = rasterizeLine('AYBAN', false);
        const textStartX = 1 + Math.max(0, Math.floor((zoneWidth - labelCols.length) / 2));
        for (let i = 0; i < labelCols.length && textStartX + i < this.numZoneEnd; i++) {
          const mask = labelCols[i];
          for (let r = 0; r < 7; r++) {
            if (mask & (1 << r)) this._drawLed(textStartX + i, 11 + r, sprite);
          }
        }
        return;
      }

      if (/^\d{1,3}$/.test(code)) {
        const charW = 7;
        const gap = code.length === 3 ? 2 : 3;
        const totalW = code.length * charW + (code.length - 1) * gap;
        let startX = 1 + Math.max(0, Math.floor((zoneWidth - totalW) / 2));
        const startY = 3;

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

      const cols = fitStaticLine(code.slice(0, 5), zoneWidth);
      const startX = 1 + Math.max(0, Math.floor((zoneWidth - cols.length) / 2));
      const startY = 6;
      for (let i = 0; i < cols.length && startX + i < this.numZoneEnd; i++) {
        const mask = cols[i];
        for (let r = 0; r < 7; r++) {
          if (mask & (1 << r)) this._drawLed(startX + i, startY + r, sprite);
        }
      }
    }

    _renderStaticLine(cols, startRow, sprite) {
      if (!cols || cols.length === 0) return;
      const avail = this.textZoneWidth;
      const baseCol = this.textZoneStart;
      const len = Math.min(cols.length, avail);
      const padLeft = Math.floor((avail - len) / 2);

      for (let i = 0; i < len; i++) {
        const mask = cols[i];
        if (!mask) continue;
        for (let r = 0; r < 7; r++) {
          if (mask & (1 << r)) this._drawLed(baseCol + padLeft + i, startRow + r, sprite);
        }
      }
    }

    renderFrame() {
      this.ctx.drawImage(this.bgCanvas, 0, 0);
      this._renderCodeBlock();

      const hasBottom = this.bottomCols && this.bottomCols.length > 0;
      const textSprite = this.sprites.text;

      if (hasBottom) {
        this._renderStaticLine(this.topCols, 2, textSprite);
        this._renderStaticLine(this.bottomCols, 11, textSprite);
      } else {
        this._renderStaticLine(this.topCols, 6, textSprite);
      }
    }
  }

  window.PolarisFrontSign = PolarisFrontSign;

  // ---------------------------------------------------------------------------
  // ATOSİS Entegrasyonu (Hatlar Sekmesi + Canlı Takip Kompakt Statik Tabela)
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

  function buildFittedViaText(viaList, maxCols = 108) {
    if (!Array.isArray(viaList) || viaList.length === 0) return '';
    let items = [...viaList];
    while (items.length > 1) {
      const candidate = items.join(' - ');
      const testCondensed = rasterizeLine(
        toLedUpper(candidate)
          .replace(/ MAHALLESİ/g, ' MAH.')
          .replace(/ FAKÜLTESİ/g, ' FAK.')
          .replace(/ HASTANESİ/g, ' HAST.')
          .replace(/\s*-\s*/g, '-')
          .replace(/ŞEHİR HAST\./g, 'Ş.HAST.')
          .replace(/DEVLET HAST\./g, 'D.HAST.')
          .replace(/VETERİNER FAK\./g, 'VET.FAK.')
          .replace(/MİMAR SİNAN/g, 'M.SİNAN')
          .replace(/FORUM AYDIN/g, 'FORUM')
          .replace(/YENİ OTOGAR/g, 'OTOGAR')
          .replace(/\s*MAH\./g, ''),
        true
      );
      if (testCondensed.length <= maxCols) return candidate;
      // En baştaki çıkış noktasını düşürüp ara güzergâh noktalarını koru
      items.shift();
    }
    return items[0] || '';
  }

  function parseRouteForSign(code, name, dirIndex = 0) {
    const meta = (typeof AYDIN_HATLARI !== 'undefined')
      ? AYDIN_HATLARI.find(r => r.code === code)
      : null;

    const isRail = code === 'AYBAN' || Boolean(meta && meta.isRail);
    const isReturn = Number(dirIndex) === 1;

    if (isRail) {
      return {
        code: 'AYBAN',
        isRail: true,
        topText: isReturn ? '[TREN] İNCİRLİOVA GAR' : '[TREN] KÖŞK GAR',
        bottomText: isReturn ? 'UMURLU - ASTİM - AYDIN GAR' : 'Ş.HAST. - AYDIN GAR - ASTİM'
      };
    }

    if (meta && meta.ring) {
      return {
        code,
        isRail: false,
        topText: '[HASTANE] ŞEHİR HASTANESİ',
        bottomText: 'RİNG HATTI'
      };
    }

    let cleanName = String((meta && meta.name) || name || '')
      .replace(/^🚆\s*/, '')
      .replace(/^AYBAN\s*[•–-]\s*/i, '')
      .replace(new RegExp(`^${String(code).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s–-]+`), '')
      .replace(/\bBANLİYÖ\b/gi, '')
      .trim();

    let parenNote = '';
    const pm = cleanName.match(/\(([^)]+)\)/);
    if (pm) {
      parenNote = pm[1].trim();
      cleanName = cleanName.replace(/\s*\([^)]+\)/g, '').trim();
    }

    const parts = cleanName
      .split(/\s*[–-]\s*/)
      .map(s => s.trim())
      .filter(Boolean);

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

    if (parenNote) viaList.push(parenNote);

    const topText = decorateDestination(dest, false);
    const bottomText = buildFittedViaText(viaList, 108) || (isReturn ? 'DÖNÜŞ' : 'GİDİŞ');

    return {
      code,
      isRail: false,
      topText,
      bottomText
    };
  }

  let activePreset = loadSavedPreset();
  let guideSign = null;
  let liveSign = null;
  let guideMode = 'route'; // 'route' | 'custom'
  let guideRouteCtx = null;
  let lastLiveHat = 'all';

  const guideCanvas = document.getElementById('polarisGuideCanvas');
  const guidePresetRow = document.getElementById('polarisPresetRow');
  const guideModeRow = document.getElementById('polarisModeRow');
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

  function applyPreset(presetId, syncPrefs = true) {
    if (!PRESETS[presetId]) return;
    activePreset = presetId;
    savePreset(presetId);
    if (guideSign) guideSign.setPreset(presetId);
    if (liveSign) liveSign.setPreset(presetId);
    syncPresetButtons();
    if (syncPrefs && window.ATOSIS_PREFS) {
      window.ATOSIS_PREFS.set({ polarisPreset: presetId });
    }
  }

  function refreshGuideDisplay() {
    if (!guideSign) return;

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
    const { code, name, dirIndex } = guideRouteCtx;
    const parsed = parseRouteForSign(code, name, dirIndex);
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
      const parsed = parseRouteForSign(guideRouteCtx.code, guideRouteCtx.name, guideRouteCtx.dirIndex);
      customCodeInput.value = parsed.code;
      if (customTopInput) customTopInput.value = parsed.topText;
      if (customBottomInput) customBottomInput.value = parsed.bottomText;
    }
    refreshGuideDisplay();
  }

  if (guideCanvas) {
    guideSign = new PolarisFrontSign(guideCanvas, { preset: activePreset });
  }

  if (liveCanvas) {
    liveSign = new PolarisFrontSign(liveCanvas, { preset: activePreset });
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


  document.addEventListener('atosis:prefs-changed', (e) => {
    const detail = e.detail || {};
    const p = detail.prefs || {};
    const keys = detail.changedKeys || [];
    if (keys.includes('polarisPreset') && p.polarisPreset && p.polarisPreset !== activePreset) {
      applyPreset(p.polarisPreset, false);
    }
    if (keys.includes('showLivePolaris') && window.ATOSIS_POLARIS) {
      window.ATOSIS_POLARIS.updateLiveRoute(lastLiveHat);
    }
  });

  window.ATOSIS_POLARIS = {
    updateGuideRoute({ code, name, dirIndex = 0 }) {
      guideRouteCtx = { code, name, dirIndex };
      if (guideMode !== 'custom') {
        refreshGuideDisplay();
      }
    },

    updateLiveRoute(hatCode) {
      lastLiveHat = hatCode;
      if (!liveWrap || !liveSign) return;
      const enabled = !window.ATOSIS_PREFS || window.ATOSIS_PREFS.get().showLivePolaris !== false;
      const isSingle = Boolean(hatCode && hatCode !== 'all' && hatCode !== 'efeler');
      liveWrap.hidden = !(enabled && isSingle);
      if (!enabled || !isSingle) return;
      const parsed = parseRouteForSign(hatCode, '', 0);
      liveSign.setContent(parsed);
    },

    setPreset: applyPreset,
    PRESETS
  };
})();
