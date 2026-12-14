(function () {
  const THEME_KEY = 'hkdse_b4_ws_theme_v1';
  const SUMMARY_KEY = 'hkdse_b4_ws_summary_v1';
  const LANG_KEY = 'hkdse_b4_ws_lang_v1';

  const I18N_ANS = window.I18N_ANS || {};
  const I18N_SVG = window.I18N_SVG || {};
  const I18N_UI = window.I18N_UI || {};
  const I18N_BLOCKS = window.I18N_BLOCKS || {};

  // ---------------------------------------------------------------------------
  // 1. THEME TOGGLE
  // ---------------------------------------------------------------------------
  const themeBtn = document.getElementById('btn-theme');
  let isDark = false;
  try { isDark = localStorage.getItem(THEME_KEY) === 'dark'; } catch (_) {}
  if (isDark) document.body.classList.add('dark');

  // ---------------------------------------------------------------------------
  // 2. LANGUAGE SWITCHER INJECTION (EN | 中英 | 中文)
  // ---------------------------------------------------------------------------
  let currentLang = 'bi';
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === 'en' || savedLang === 'bi' || savedLang === 'zh') currentLang = savedLang;
  } catch (_) {}

  const actionsEl = document.querySelector('.toolbar-actions');
  if (actionsEl && !document.querySelector('.lang-switch')) {
    const sw = document.createElement('div');
    sw.className = 'lang-switch';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', 'Language mode');
    sw.innerHTML = `
      <button type="button" class="lang-btn" data-lang="en">EN</button>
      <button type="button" class="lang-btn" data-lang="bi">中英</button>
      <button type="button" class="lang-btn" data-lang="zh">中文</button>
    `;
    actionsEl.prepend(sw);
  }

  // Prepare SVG <text> nodes with original EN saved
  const svgTexts = Array.from(document.querySelectorAll('svg text'));
  svgTexts.forEach(t => {
    const raw = (t.textContent || '').trim();
    if (I18N_SVG[raw]) t.dataset.enSvg = raw;
  });

  // Prepare blank elements & remember English anchors + original teacher text
  const fields = Array.from(document.querySelectorAll('input.blank, select.blank-select'));
  const blankRegistry = {};

  function getAnsInfo(primaryEn) {
    return I18N_ANS[String(primaryEn || '').trim().toLowerCase()] || null;
  }

  fields.forEach(f => {
    const id = f.dataset.id;
    const wrap = f.closest('.blank-wrap') || f.parentElement;
    const tAns = wrap.querySelector('.teacher-ans');
    const enAnsText = tAns ? tAns.textContent.trim() : (f.dataset.ans || '').split('|')[0];
    const primaryKey = (f.dataset.ans || '').split('|')[0];
    const info = getAnsInfo(primaryKey);
    const zhAnsText = info ? info.zh : enAnsText;

    const anchor = document.createComment('en-anchor-' + id);
    wrap.parentNode.insertBefore(anchor, wrap);

    // Save original <select> option labels
    if (f.tagName === 'SELECT') {
      Array.from(f.options).forEach(opt => {
        if (!opt.dataset.enOpt) opt.dataset.enOpt = opt.textContent.trim();
      });
    }

    blankRegistry[id] = {
      id,
      field: f,
      wrap,
      tAns,
      enAnsText,
      zhAnsText,
      enAnchor: anchor,
      zhSlot: null,
      zhMirror: null
    };
  });

  // Prepare all [data-i18n] and [data-zh] blocks
  const i18nNodes = Array.from(document.querySelectorAll('[data-i18n], [data-zh]'));
  const INLINE_TAGS = new Set(['SPAN', 'A', 'BUTTON', 'STRONG', 'EM', 'H1', 'H2', 'H3', 'TH', 'TD']);

  i18nNodes.forEach(el => {
    const key = el.dataset.i18n;
    const zhTemplate = el.dataset.zh || (key && I18N_BLOCKS[key]) || '';
    if (!zhTemplate) return;

    const isInline = el.dataset.i18nMode === 'inline' || (INLINE_TAGS.has(el.tagName) && !el.querySelector('.blank-wrap') && !el.dataset.i18nMode);
    const enSpan = document.createElement('span');
    enSpan.className = 'en-main';
    while (el.firstChild) enSpan.appendChild(el.firstChild);

    const zhSpan = document.createElement('span');
    zhSpan.className = 'zh-sub ' + (isInline ? 'zh-inline' : 'zh-block');
    // Replace {{id}} markers with slot + mirror
    zhSpan.innerHTML = zhTemplate.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, bid) => {
      return `<span class="zh-slot" data-slot="${bid}"></span><span class="zh-mirror" data-mirror="${bid}"></span>`;
    });

    el.appendChild(enSpan);
    el.appendChild(zhSpan);

    zhSpan.querySelectorAll('.zh-slot').forEach(slot => {
      const bid = slot.dataset.slot;
      if (blankRegistry[bid]) blankRegistry[bid].zhSlot = slot;
    });
    zhSpan.querySelectorAll('.zh-mirror').forEach(mir => {
      const bid = mir.dataset.mirror;
      if (blankRegistry[bid]) blankRegistry[bid].zhMirror = mir;
    });
  });

  function syncMirrors() {
    const teacherOn = document.body.classList.contains('teacher-mode');
    Object.values(blankRegistry).forEach(entry => {
      if (!entry.zhMirror) return;
      if (teacherOn) {
        entry.zhMirror.textContent = entry.zhAnsText;
      } else {
        const val = entry.field.value.trim();
        if (val === '') {
          entry.zhMirror.textContent = '_____';
        } else {
          const info = getAnsInfo(val);
          entry.zhMirror.textContent = info ? info.zh : val;
        }
      }
    });
  }

  function updateToolbarLabels() {
    const l = currentLang;
    const hubLink = document.querySelector('.nav-link[href="index.html"]');
    if (hubLink && I18N_UI.hub) hubLink.textContent = I18N_UI.hub[l];

    const checkBtn = document.getElementById('btn-check-all');
    if (checkBtn && I18N_UI.check) checkBtn.textContent = I18N_UI.check[l];

    const resetBtn = document.getElementById('btn-reset');
    if (resetBtn && I18N_UI.reset) resetBtn.textContent = I18N_UI.reset[l];

    const printBtn = document.getElementById('btn-print');
    if (printBtn && I18N_UI.print) printBtn.textContent = I18N_UI.print[l];

    const teacherBtn = document.getElementById('btn-teacher-mode');
    if (teacherBtn) {
      const active = document.body.classList.contains('teacher-mode');
      teacherBtn.textContent = active ? I18N_UI.teacherOn[l] : I18N_UI.teacherOff[l];
    }

    if (themeBtn) {
      const dark = document.body.classList.contains('dark');
      themeBtn.textContent = dark ? I18N_UI.light[l] : I18N_UI.dark[l];
    }

    // Student meta labels
    document.querySelectorAll('.meta-field').forEach(lbl => {
      const inp = lbl.querySelector('input');
      if (!inp) return;
      if (inp.id === 'meta-name') lbl.firstChild.textContent = l === 'zh' ? '姓名：' : l === 'bi' ? 'Name 姓名: ' : 'Name: ';
      if (inp.id === 'meta-class') lbl.firstChild.textContent = l === 'zh' ? '班级：' : l === 'bi' ? 'Class 班级: ' : 'Class: ';
      if (inp.id === 'meta-date') lbl.firstChild.textContent = l === 'zh' ? '日期：' : l === 'bi' ? 'Date 日期: ' : 'Date: ';
    });
  }

  function applyLang(lang) {
    currentLang = lang;
    document.body.dataset.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}

    document.querySelectorAll('.lang-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === lang);
    });

    // Teleport live blanks & update teacher answers & select options
    Object.values(blankRegistry).forEach(entry => {
      if (lang === 'zh' && entry.zhSlot) {
        entry.zhSlot.appendChild(entry.wrap);
      } else if (entry.enAnchor && entry.enAnchor.parentNode) {
        entry.enAnchor.parentNode.insertBefore(entry.wrap, entry.enAnchor.nextSibling);
      }

      if (entry.tAns) {
        entry.tAns.textContent = (lang === 'zh') ? entry.zhAnsText : entry.enAnsText;
      }

      if (entry.field.tagName === 'SELECT') {
        Array.from(entry.field.options).forEach(opt => {
          const raw = opt.dataset.enOpt || opt.textContent.trim();
          if (raw === '--' || raw === '') return;
          const info = getAnsInfo(raw);
          if (!info) return;
          if (lang === 'en') opt.textContent = raw;
          else if (lang === 'zh') opt.textContent = info.zh;
          else opt.textContent = `${raw} (${info.zh})`;
        });
      }
    });

    // Translate SVG <text> nodes
    svgTexts.forEach(t => {
      const en = t.dataset.enSvg;
      if (!en) return;
      const zh = I18N_SVG[en];
      if (lang === 'en') t.textContent = en;
      else if (lang === 'zh') t.textContent = zh;
      else t.textContent = zh; // keep SVG crisp without overflow in bilingual mode
    });

    updateToolbarLabels();
    syncMirrors();
    updateScorePill();
    document.dispatchEvent(new CustomEvent('ws-lang-change', { detail: { lang } }));
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      const dark = document.body.classList.contains('dark');
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
      updateToolbarLabels();
    });
  }

  // ---------------------------------------------------------------------------
  // 3. WORKSHEET PERSISTENCE, GRADING & CONTROLS
  // ---------------------------------------------------------------------------
  const chapterKey = document.body.dataset.chapter;
  let lastCheckedScore = null;
  const scoreDisplay = document.getElementById('score-display');

  function countFilled() {
    return fields.filter(f => f.value.trim() !== '').length;
  }

  function updateScorePill() {
    if (!scoreDisplay || !chapterKey) return;
    if (lastCheckedScore !== null) {
      scoreDisplay.textContent = `${I18N_UI.score[currentLang]}: ${lastCheckedScore} / ${fields.length}`;
    } else {
      scoreDisplay.textContent = `${I18N_UI.blanks[currentLang]}: ${countFilled()} / ${fields.length}`;
    }
  }

  if (!chapterKey) {
    applyLang(currentLang);
    return;
  }

  const STORE_KEY = 'hkdse_b4_ws_data_' + chapterKey;
  const nameEl = document.getElementById('meta-name');
  const classEl = document.getElementById('meta-class');
  const dateEl = document.getElementById('meta-date');

  function updateSummary(filledCount, scoreVal) {
    try {
      const summary = JSON.parse(localStorage.getItem(SUMMARY_KEY) || '{}');
      const prev = summary[chapterKey] || {};
      summary[chapterKey] = {
        total: fields.length,
        filled: filledCount,
        score: scoreVal !== undefined ? scoreVal : prev.score,
        updated: new Date().toISOString().slice(0, 10)
      };
      localStorage.setItem(SUMMARY_KEY, JSON.stringify(summary));
    } catch (_) {}
  }

  function loadSaved() {
    let data = {};
    try { data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) {}
    fields.forEach(f => {
      if (data[f.dataset.id] !== undefined) f.value = data[f.dataset.id];
    });
    if (nameEl && data._name) nameEl.value = data._name;
    if (classEl && data._class) classEl.value = data._class;
    if (dateEl) dateEl.value = data._date || new Date().toISOString().slice(0, 10);
    updateSummary(countFilled(), undefined);
  }

  function saveAll(scoreVal) {
    const data = {
      _name: nameEl ? nameEl.value : '',
      _class: classEl ? classEl.value : '',
      _date: dateEl ? dateEl.value : ''
    };
    fields.forEach(f => { data[f.dataset.id] = f.value; });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (_) {}
    updateSummary(countFilled(), scoreVal);
  }

  loadSaved();

  fields.forEach(f => {
    const ev = f.tagName === 'SELECT' ? 'change' : 'input';
    f.addEventListener(ev, () => {
      f.classList.remove('correct', 'wrong');
      const old = f.parentElement.querySelector('.inline-correction');
      if (old) old.remove();
      lastCheckedScore = null;
      updateScorePill();
      syncMirrors();
      saveAll(undefined);
    });
  });

  [nameEl, classEl, dateEl].forEach(el => {
    if (el) el.addEventListener('input', () => saveAll(undefined));
  });

  function norm(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[×✕]/g, '*')
      .replace(/[−–—]/g, '-')
      .replace(/₂/g, '2')
      .replace(/₃/g, '3')
      .replace(/₁/g, '1')
      .replace(/Ω/g, 'ohm')
      .replace(/\s+/g, ' ');
  }

  function checkAll() {
    let correct = 0;
    fields.forEach(f => {
      const userVal = norm(f.value);
      const rawList = (f.dataset.ans || '').split('|');
      const accepted = rawList.map(norm);

      // Add accepted Chinese synonyms automatically
      rawList.forEach(item => {
        const info = getAnsInfo(item);
        if (info) {
          accepted.push(norm(info.zh));
          (info.accept || []).forEach(a => accepted.push(norm(a)));
        }
      });

      const old = f.parentElement.querySelector('.inline-correction');
      if (old) old.remove();

      const ok = userVal !== '' && accepted.some(a =>
        a === userVal || a.replace(/\s+/g, '') === userVal.replace(/\s+/g, '')
      );

      f.classList.remove('correct', 'wrong');
      if (ok) {
        f.classList.add('correct');
        correct++;
      } else {
        f.classList.add('wrong');
        const entry = blankRegistry[f.dataset.id];
        const corrText = currentLang === 'zh'
          ? entry.zhAnsText
          : (currentLang === 'bi' && entry.zhAnsText !== entry.enAnsText)
            ? `${entry.enAnsText} / ${entry.zhAnsText}`
            : entry.enAnsText;
        const span = document.createElement('span');
        span.className = 'inline-correction';
        span.textContent = `(${corrText})`;
        f.parentElement.appendChild(span);
      }
    });
    lastCheckedScore = correct;
    updateScorePill();
    saveAll(correct);
  }

  const checkBtn = document.getElementById('btn-check-all');
  if (checkBtn) checkBtn.addEventListener('click', checkAll);

  const teacherBtn = document.getElementById('btn-teacher-mode');
  if (teacherBtn) {
    teacherBtn.addEventListener('click', () => {
      const active = document.body.classList.toggle('teacher-mode');
      teacherBtn.classList.toggle('btn-teacher-active', active);
      updateToolbarLabels();
      syncMirrors();
    });
  }

  const resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      fields.forEach(f => {
        f.value = '';
        f.classList.remove('correct', 'wrong');
        const old = f.parentElement.querySelector('.inline-correction');
        if (old) old.remove();
      });
      lastCheckedScore = null;
      updateScorePill();
      syncMirrors();
      saveAll(0);
    });
  }

  const printBtn = document.getElementById('btn-print');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  document.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const el = document.getElementById(btn.dataset.toggle);
      if (el) el.classList.toggle('hidden');
    });
  });

  // Multi-canvas drawing pad
  document.querySelectorAll('.canvas-shell').forEach(shell => {
    const canvas = shell.querySelector('canvas.draw-pad');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let drawing = false;
    let penColor = '#0f172a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
    }

    function start(e) { e.preventDefault(); drawing = true; const p = getPos(e); ctx.strokeStyle = penColor; ctx.beginPath(); ctx.moveTo(p.x, p.y); }
    function move(e) { if (!drawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    function stop() { drawing = false; }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', stop);

    shell.querySelectorAll('.pen-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        penColor = dot.dataset.color;
        shell.querySelectorAll('.pen-dot').forEach(d => d.classList.toggle('active', d === dot));
      });
    });

    const clearBtn = shell.querySelector('.btn-canvas-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => ctx.clearRect(0, 0, canvas.width, canvas.height));
  });

  // Apply initial language
  applyLang(currentLang);
})();
