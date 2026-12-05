/* ============================================================
   词境远征 · CORE
   state / data / srs / xp / achievements / router / shell
   ============================================================ */
(function(){
  const WR = window.WR = window.WR || {};
  const $ = (sel, root=document) => root.querySelector(sel);
  const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
  const DAY = 86400000;
  const MIN = 60000;
  const EXAMS = {
    cet4: { id:'cet4', label:'CET-4', wordsVar:'CET4_WORDS' },
    ielts: { id:'ielts', label:'雅思', wordsVar:'IELTS_WORDS' }
  };
  const examId = (function(){ try { const v = localStorage.getItem('wordrealm.exam.v1'); return EXAMS[v] ? v : 'cet4'; } catch(e){ return 'cet4'; } })();
  WR.EXAMS = EXAMS;
  WR.examId = examId;
  WR.exam = EXAMS[examId];
  WR.switchExam = function(id){ if (!EXAMS[id]) return; try { localStorage.setItem('wordrealm.exam.v1', id); } catch(e){} location.reload(); };

  /* ---------------- utils ---------------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const fmt = (n) => new Intl.NumberFormat('zh-CN').format(Math.round(n || 0));
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  };
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  const pick = (arr) => arr[Math.floor(Math.random()*arr.length)];
  const dayKey = (d=new Date()) => {
    const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0');
    return `${y}-${m}-${day}`;
  };
  const addDaysKey = (key, n) => {
    const [y,m,d] = key.split('-').map(Number);
    const dt = new Date(y, m-1, d, 12, 0, 0);
    dt.setDate(dt.getDate()+n);
    return dayKey(dt);
  };
  const daysAgoKey = (n) => dayKey(new Date(Date.now() - n*DAY));
  const minutes = (ms) => Math.max(0, Math.round(ms/60000));
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtTime = (sec) => `${pad2(Math.floor(sec/60))}:${pad2(Math.floor(sec%60))}`;
  const fmtDate = (ts) => {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${d.getMonth()+1}月${d.getDate()}日`;
  };
  const debounce = (fn, ms=180) => {
    let t;
    return (...args) => { clearTimeout(t); t=setTimeout(()=>fn(...args), ms); };
  };
  const hashParam = () => {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean);
    return { name: parts[0] || 'home', param: parts[1] || '', parts };
  };

  /* ---------------- icons ---------------- */
  const ICONS = {
    home:'<path d="M3 10.8 12 3l9 7.8"/><path d="M5.2 9.8V21h13.6V9.8"/><path d="M9.4 21v-6h5.2v6"/>',
    map:'<path d="m3 6.5 6-3.2 6 3.2 6-3.2v14.2l-6 3.2-6-3.2-6 3.2V6.5Z"/><path d="M9 3.5v14.3M15 6.5v14.2"/>',
    sword:'<path d="M14.5 4.5 20 3l-1.5 5.5L8 19l-3-3L15.5 5.5Z"/><path d="m5 16 3 3M4 20l3-3"/><path d="M15.5 8.5 18 11"/>',
    pen:'<path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13 6 5 5"/><path d="M4 20h16"/>',
    translate:'<path d="M4 5h9M8.5 3v2M6 5c.4 3.8 2.6 6.6 6 8.2"/><path d="M4 14c3.7-.3 6.8-2.3 8.6-5.2"/><path d="m13 21 4-10 4 10M14.5 17.5h5"/>',
    book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22.5v-17Z"/><path d="M4 5.5V22"/><path d="M8 7h8M8 11h6"/>',
    chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    settings:'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.7 2.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-3.9v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.5 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-3.9h.3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.5 7l2.7-2.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h3.9v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.5 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.3V14h-.3a1.7 1.7 0 0 0-1.6 1Z"/>',
    flame:'<path d="M12 22c4 0 6.5-2.7 6.5-6.2 0-4.7-4.4-6.3-4.4-10.8 0-1-.5-2-1.4-2.9 0 3.1-3 4.4-3 7.3 0 1.2.4 2.1 1.1 2.9-1.9 0-3-1.2-3-3.1C6 10 5.5 12 5.5 14.6 5.5 18.7 8 22 12 22Z"/>',
    coin:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.2h4a1.8 1.8 0 0 1 0 3.6h-3a1.8 1.8 0 0 0 0 3.5h4"/>',
    star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/>',
    check:'<path d="m4.5 12.5 4.7 4.7L19.5 6.8"/>',
    play:'<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.4l3.6 2.1"/>',
    heart:'<path d="M20.8 5.8a5.2 5.2 0 0 0-7.4 0L12 7.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 22l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z"/>',
    shield:'<path d="M12 3 20 6v6c0 5-3.4 8.3-8 9-4.6-.7-8-4-8-9V6l8-3Z"/><path d="m8.5 12 2.4 2.4 4.8-5"/>',
    potion:'<path d="M9 3h6M10 3v5.2L5.5 17a3 3 0 0 0 2.7 4.5h7.6a3 3 0 0 0 2.7-4.5L14 8.2V3"/><path d="M8 14h8"/>',
    snow:'<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M8.5 4.5 12 8l3.5-3.5M8.5 19.5 12 16l3.5 3.5"/>',
    bulb:'<path d="M9 18h6M10 21h4"/><path d="M8.2 14.5A6 6 0 1 1 15.8 14.5c-.9.8-1.3 1.8-1.3 2.5h-5c0-.7-.4-1.7-1.3-2.5Z"/>',
    volume:'<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    filter:'<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
    arrowLeft:'<path d="M19 12H5M11 18l-6-6 6-6"/>',
    arrowRight:'<path d="M5 12h14M13 6l6 6-6 6"/>',
    close:'<path d="M5 5l14 14M19 5 5 19"/>',
    trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/><path d="M12 14v4M8.5 21h7M9.5 18h5"/>',
    target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    spark:'<path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7L12 2Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9Z"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1.5A6.5 6.5 0 0 1 10.5 13h3A6.5 6.5 0 0 1 20 19.5V21"/>',
    download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>',
    upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 21h16"/>',
    refresh:'<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.2 8.5A7 7 0 0 1 18.8 7M17.8 15.5A7 7 0 0 1 5.2 17"/>',
    zap:'<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
    crown:'<path d="m3 8 4 3 5-7 5 7 4-3-2 11H5L3 8Z"/><path d="M5 21h14"/>',
    gem:'<path d="m6 3-3 6 9 12L21 9l-3-6H6Z"/><path d="M3 9h18M9 3l3 18M15 3l-3 18"/>',
    menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
    scroll:'<path d="M6 3h12v15a3 3 0 0 0 3 3H7a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    dice:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.2" fill="currentColor" stroke="none"/>',
    layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
    edit:'<path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13 6 5 5"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    minus:'<path d="M5 12h14"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert:'<path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5M12 17.5v.5"/>',
    gamepad:'<path d="M7 8h10a5 5 0 0 1 4.8 6.4l-.9 3a2.8 2.8 0 0 1-4.6 1.2L14.7 17H9.3l-1.6 1.6a2.8 2.8 0 0 1-4.6-1.2l-.9-3A5 5 0 0 1 7 8Z"/><path d="M7.5 11v4M5.5 13h4"/><circle cx="16.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="18.5" cy="14" r="1" fill="currentColor" stroke="none"/>',
    broom:'<path d="m14 3 7 7M17.5 6.5 9 15"/><path d="M9 15c-2 2-2.5 4.5-1 7 2.5-1.5 5-1 7-3l-6-4Z"/><path d="m8 14 6 6"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    flag:'<path d="M5 22V3M5 4h13l-2.5 4L18 12H5"/>',
    skull:'<path d="M5 11a7 7 0 1 1 14 0c0 2.5-1.2 4-2.5 5.2V19a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-2.8C6.2 15 5 13.5 5 11Z"/><circle cx="9" cy="11" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="11" r="1.4" fill="currentColor" stroke="none"/><path d="M10 17h4"/>',
    wand:'<path d="m4 20 12-12M14 4l1-2M20 10l2-1M16 2l1 2M22 14l-2 1"/><path d="m11 7 6 6"/>',
    music:'<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    coffee:'<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M17 10h2a3 3 0 0 1 0 6h-2M7 3v2M11 3v2M15 3v2"/>',
    moon:'<path d="M21 14.5A8.5 8.5 0 0 1 9.5 3 8.5 8.5 0 1 0 21 14.5Z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    feather:'<path d="M20 4c-6 0-11 5-11 11v5l5-5c6 0 8-6 6-11Z"/><path d="M4 20 14 10"/>',
    key:'<circle cx="8" cy="8" r="4"/><path d="m11 11 9 9M17 17l2-2M14 14l2-2"/>',
    chest:'<path d="M3 10h18v10H3V10Z"/><path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4M3 14h18"/><path d="M10 12h4v4h-4z"/>',
    shop:'<path d="M4 9h16l-1 12H5L4 9Z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/><path d="M9 14h6"/>',
    door:'<path d="M5 21V4h14v17M5 21h14"/><path d="M10 21V8h5v13M13 14h.5"/>',
    list:'<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.5M3 12h.5M3 18h.5"/>',
    mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
    chevronDown:'<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    save:'<path d="M4 4h13l3 3v13H4V4Z"/><path d="M8 4v6h8V4M8 20v-6h8v6"/>',
    timer:'<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 2h6M12 2v3"/>',
    bookOpen:'<path d="M12 6.5C10 4.5 7 4 3 4v15c4 0 7 .5 9 2.5 2-2 5-2.5 9-2.5V4c-4 0-7 .5-9 2.5Z"/><path d="M12 6.5v15"/>',
    graduation:'<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    brain:'<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8V16a3 3 0 0 0 3 3h1v2h4v-2h1a3 3 0 0 0 3-3v-3.2A3 3 0 0 0 18 7a3 3 0 0 0-3-3 3 3 0 0 0-3 2 3 3 0 0 0-3-2Z"/><path d="M12 6v13M9 9h3M15 12h-3"/>',
    shieldCheck:'<path d="M12 3 20 6v6c0 5-3.4 8.3-8 9-4.6-.7-8-4-8-9V6l8-3Z"/><path d="m8.5 12 2.4 2.4 4.8-5"/>',
    fire:'<path d="M12 22c4 0 6.5-2.7 6.5-6.2 0-4.7-4.4-6.3-4.4-10.8 0-1-.5-2-1.4-2.9 0 3.1-3 4.4-3 7.3 0 1.2.4 2.1 1.1 2.9-1.9 0-3-1.2-3-3.1C6 10 5.5 12 5.5 14.6 5.5 18.7 8 22 12 22Z"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h.5M12 14h.5M16 14h.5M8 18h.5M12 18h.5"/>',
    sunrise:'<path d="M12 3v4M5.6 6.6l2.8 2.8M18.4 6.6l-2.8 2.8M2 18h20M5 22h14"/><path d="M7 18a5 5 0 0 1 10 0"/>',
    globe2:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9Z"/>'
  };
  const icon = (name, size=18, cls='') => {
    const path = ICONS[name] || ICONS.spark;
    return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  };

  /* ---------------- word data ---------------- */
  const WORDS = (window[EXAMS[examId].wordsVar] || []).map((r, i) => ({
    id: i, w: r[0], phone: r[1], meaning: r[2], short: r[3] || r[2],
    ex: r[4], exCn: r[5], phrase: r[6], phraseCn: r[7],
    rank: r[8], tier: r[9], playable: !!r[10]
  }));
  const WORD_MAP = new Map(WORDS.map(w => [w.w.toLowerCase(), w]));
  const PLAYABLE = WORDS.filter(w => w.playable);
  WR.WORDS = WORDS;
  WR.WORD_MAP = WORD_MAP;
  WR.PLAYABLE = PLAYABLE;
  WR.WORD_TOTAL = WORDS.length;
  WR.PLAYABLE_TOTAL = PLAYABLE.length;

  const LN_DETAIL_WORDS = Array.isArray(window.LN_DETAIL_WORDS) ? new Set(window.LN_DETAIL_WORDS.map(w => String(w).toLowerCase())) : null;
  const LN_DETAIL_INFLIGHT = new Map();
  WR.hasLnDetail = word => examId === 'cet4' && !!(LN_DETAIL_WORDS && LN_DETAIL_WORDS.has(String(word || '').toLowerCase()));
  WR.loadLnDetail = function(word, cb){
    const slug = String(word || '').toLowerCase();
    const done = typeof cb === 'function' ? cb : function(){};
    if (!LN_DETAIL_WORDS || !LN_DETAIL_WORDS.has(slug)) { done(null); return; }
    window.LN_DETAIL = window.LN_DETAIL || {};
    if (window.LN_DETAIL[slug]) { done(window.LN_DETAIL[slug]); return; }
    const waiting = LN_DETAIL_INFLIGHT.get(slug);
    if (waiting) { waiting.push(done); return; }
    LN_DETAIL_INFLIGHT.set(slug, [done]);
    const script = document.createElement('script');
    script.src = `assets/data/cet4-detail/${encodeURIComponent(slug)}.js`;
    script.onload = () => { const data = window.LN_DETAIL && window.LN_DETAIL[slug] || null; const queue = LN_DETAIL_INFLIGHT.get(slug) || []; LN_DETAIL_INFLIGHT.delete(slug); queue.forEach(fn => fn(data)); };
    script.onerror = () => { const queue = LN_DETAIL_INFLIGHT.get(slug) || []; LN_DETAIL_INFLIGHT.delete(slug); queue.forEach(fn => fn(null)); };
    document.head.appendChild(script);
  };
  // ── 雅思词条详情(kajweb 数据)
  WR.ieltsDetail = word => (window.IELTS_DETAIL || {})[word] || null;
  WR.hasIeltsDetail = word => !!(window.IELTS_DETAIL || {})[word];

  function wordByKey(k){
    if (!k) return null;
    return WORD_MAP.get(String(k).toLowerCase()) || null;
  }
  function wordMeaning(w){ return w.short || w.meaning || '—'; }
  /* 词性前缀徽章：把 "n&vt. 滥用；恶习" 拆成 [n] [vt] 滥用；恶习
     "v. 加入十字军 / n. 十字军" 按 / 分段，每段各带徽章；
     mode='stack' 时每段换行（弹窗），默认横排（列表） */
  const POS_TOKEN = '(?:a|ad|adj|adv|art|aux|conj|det|int|modal|n|num|prep|pron|rn|v|vi|vt)';
  const POS_RE = new RegExp('^' + POS_TOKEN + '(?:&' + POS_TOKEN + ')*\\.\\s*');
  const posChipify = function(seg){
    const m = seg.match(POS_RE);
    if (!m) return esc(seg);
    const pos = m[0].replace(/\s*\.?\s*$/, '').trim();
    const chips = pos.split('&').map(p => '<span class="pos-chip">' + esc(p) + '</span>').join('');
    return chips + esc(seg.slice(m[0].length));
  };
  WR.posHtml = function(text, mode){
    const s = String(text || '');
    const segs = s.split(' / ');
    if (segs.length > 1 && segs.slice(1).every(t => POS_RE.test(t.trim()))){
      const parts = segs.map(t => posChipify(t.trim()));
      return mode === 'stack' ? parts.join('<br>') : parts.join(' ');
    }
    return posChipify(s);
  };

  /* 音标显示：先归一化脏字符与紧凑记号为标准 IPA，
     再按 ; 分多音段，段内真正的 IPA 片段包 /…/（纯英文片段保留不包）
     紧凑记号：' → ˈ 重音，: → ː 长音，3 → ə，,（无空格）→ ˌ 次重音，", " → 两读分列，[ ] → 冗余框号 */
  WR.phoneHtml = function(phone){
    const s = String(phone || '')
      .replace(/[\u200b\u200c\u200d]/g, '')
      .replace(/[\u2018\u2019\u02bc\u0027]/g, '\u02c8')
      .replace(/；/g, ';')
      .replace(/，/g, ',');
    if (!s.trim()) return '';
    const isIpa = t => /[^ -~]/.test(t);
    const seg = part => part
      .replace(/^\[|\]$/g, '')
      .split(/,\s+/)
      .map(v => v
        .replace(/,/g, '\u02cc')
        .replace(/:/g, '\u02d0')
        .replace(/3/g, '\u0259')
        .replace(/\S+/g, m => isIpa(m) ? '/' + esc(m) + '/' : esc(m))
        .trim())
      .filter(Boolean)
      .join('; ');
    return s.split(';').map(part => {
      part = part.trim();
      if (!part) return '';
      const wrapped = seg(part);
      if (!wrapped.includes('/') && /^[a-z]{1,6}$/.test(part)) return '/' + part + '/';
      return wrapped;
    }).filter(Boolean).join('; ');
  };

  /* zones / campaign */
  const zones = window.ZONES || [];
  const tier1 = PLAYABLE.filter(w => w.tier === 1);
  const tier2 = PLAYABLE.filter(w => w.tier === 2);
  const tier3 = PLAYABLE.filter(w => w.tier === 3);
  const ZONE_POOLS = {
    1: tier1.slice(0, 72),
    2: tier1.slice(72, 144),
    3: tier2.slice(0, 72),
    4: tier2.slice(72, 144),
    5: tier2.slice(144, 216),
    6: tier3.slice(0, 72),
    7: tier3.slice(72, 144),
    8: tier3.slice(144, 216)
  };
  const STAGE_MODES = ['standard', 'speed', 'spell', 'listen', 'mixed', 'boss'];
  const STAGE_MODE_LABEL = {
    standard: '标准战', speed: '极速战', spell: '拼写战',
    listen: '听音战', mixed: '混战', boss: 'BOSS 战'
  };
  const STAGES = [];
  zones.forEach(zone => {
    const pool = ZONE_POOLS[zone.id] || [];
    for (let s=1; s<=6; s++){
      let words;
      if (s < 6) words = pool.slice((s-1)*12, s*12);
      else words = pool.slice(60, 72).concat(pool.slice(48, 60).slice(0, 4));
      STAGES.push({
        id: `${zone.id}-${s}`, zoneId: zone.id, no: s,
        name: zone.stageNames?.[s-1] || `第 ${s} 战`,
        mode: STAGE_MODES[s-1], modeLabel: STAGE_MODE_LABEL[STAGE_MODES[s-1]],
        isBoss: s === 6, words,
        label: `${zone.id}-${s} ${zone.stageNames?.[s-1] || ''}`
      });
    }
  });
  const STAGE_MAP = new Map(STAGES.map(s => [s.id, s]));
  WR.ZONES = zones;
  WR.ZONE_POOLS = ZONE_POOLS;
  WR.STAGES = STAGES;
  WR.STAGE_MAP = STAGE_MAP;
  WR.STAGE_MODES = STAGE_MODES;
  WR.STAGE_MODE_LABEL = STAGE_MODE_LABEL;
  WR.zoneById = (id) => zones.find(z => z.id === Number(id)) || zones[0];
  WR.stageById = (id) => STAGE_MAP.get(String(id)) || null;
  WR.zoneWords = (id) => (ZONE_POOLS[Number(id)] || []).slice();
  WR.monsterName = (type) => (WR.MONSTER_NAMES && WR.MONSTER_NAMES[type]) || '词灵';

  function stageStars(id){
    return (state.progress && state.progress[id] && state.progress[id].stars) || 0;
  }
  function isStageCleared(id){ return stageStars(id) > 0; }
  function isZoneUnlocked(zoneId){
    zoneId = Number(zoneId);
    if (zoneId <= 1) return true;
    const prev = zones.find(z => z.id === zoneId-1);
    return !!prev && isStageCleared(`${prev.id}-6`);
  }
  function isStageUnlocked(stage){
    if (!stage) return false;
    if (!isZoneUnlocked(stage.zoneId)) return false;
    if (stage.no === 1) return true;
    return isStageCleared(`${stage.zoneId}-${stage.no-1}`);
  }
  function zoneProgress(zoneId){
    const zoneStages = STAGES.filter(s => s.zoneId === Number(zoneId));
    const cleared = zoneStages.filter(s => isStageCleared(s.id)).length;
    const stars = zoneStages.reduce((n,s) => n + stageStars(s.id), 0);
    return { cleared, total: zoneStages.length, stars, maxStars: zoneStages.length*3, clearedBoss: isStageCleared(`${zoneId}-6`) };
  }
  function nextStage(){
    for (const s of STAGES){
      if (isStageUnlocked(s) && !isStageCleared(s.id)) return s;
    }
    return STAGES.find(s => isStageUnlocked(s)) || STAGES[0];
  }
  function totalStars(){ return STAGES.reduce((n,s) => n + stageStars(s.id), 0); }
  function bossClearedCount(){ return zones.filter(z => isStageCleared(`${z.id}-6`)).length; }

  /* ---------------- state ---------------- */
  const SAVE_KEY = 'wordrealm.save.v1.' + examId;
  if (examId === 'cet4') {
    try {
      if (localStorage.getItem('wordrealm.save.v1') && !localStorage.getItem(SAVE_KEY)) {
        localStorage.setItem(SAVE_KEY, localStorage.getItem('wordrealm.save.v1'));
        localStorage.removeItem('wordrealm.save.v1');
      }
    } catch(e){}
  }
  function defaultState(){
    return {
      v: 1,
      player: {
        name: '旅人', level: 1, xp: 0, coins: 120, streak: 0,
        lastActive: '', totalXp: 0, totalCorrect: 0, totalAnswered: 0,
        dailyGoal: 20, createdAt: Date.now()
      },
      words: {},
      progress: {},
      daily: {
        date: '', xp: 0, correct: 0, answered: 0, reviews: 0,
        writing: 0, translation: 0, questsClaimed: [], modes: {}
      },
      history: [],
      achievements: {},
      submissions: { writing: [], translation: [] },
      drafts: {},
      settings: { sound: true, ttsRate: 0.9, reduceMotion: false, accent: 'gold' },
      stats: { modes: {}, timeSpent: 0, sessions: 0, maxCombo: 0, perfect: 0 },
      inventory: { hint: 3, freeze: 2, heal: 2 },
      onboarding: false,
      updatedAt: 0
    };
  }
  function isPlainObject(v){ return v && typeof v === 'object' && !Array.isArray(v); }
  function deepMerge(base, extra){
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!isPlainObject(extra)) return out;
    Object.keys(extra).forEach(k => {
      if (isPlainObject(base[k]) && isPlainObject(extra[k])) out[k] = deepMerge(base[k], extra[k]);
      else out[k] = extra[k];
    });
    return out;
  }
  function loadState(){
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const merged = deepMerge(defaultState(), parsed);
      // basic sanity
      if (!merged.player || typeof merged.player.level !== 'number') return defaultState();
      return merged;
    } catch(e){ return defaultState(); }
  }
  let state = loadState();
  function save(){
    state.updatedAt = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch(e){}
  }
  WR.state = state;
  WR.save = save;
  WR.loadState = loadState;
  WR.defaultState = defaultState;
  WR.replaceState = (raw) => {
    state = deepMerge(defaultState(), raw || {});
    WR.state = state;
    save();
  };
  WR.SAVE_KEY = SAVE_KEY;

  function ensureDaily(){
    const t = dayKey();
    if (!state.daily || state.daily.date !== t){
      state.daily = { date:t, xp:0, correct:0, answered:0, reviews:0, writing:0, translation:0, questsClaimed:[], modes:{} };
      save();
    }
  }
  function historyEntry(){
    ensureDaily();
    const t = state.daily.date;
    let h = state.history.find(x => x.date === t);
    if (!h){ h = { date:t, xp:0, correct:0, answered:0 }; state.history.push(h); }
    h.xp = state.daily.xp;
    h.correct = state.daily.correct;
    h.answered = state.daily.answered;
    state.history = state.history.slice(-120);
    return h;
  }
  function recordActivity(){
    ensureDaily();
    const t = dayKey();
    if (state.player.lastActive !== t){
      const y = addDaysKey(t, -1);
      if (state.player.lastActive === y) state.player.streak += 1;
      else state.player.streak = 1;
      state.player.lastActive = t;
    }
    historyEntry();
  }

  /* ---------------- srs ---------------- */
  const INTERVALS = [10/MIN/24, 1, 2, 4, 7, 15, 30];
  function wordState(w){
    const key = typeof w === 'string' ? w.toLowerCase() : w.w.toLowerCase();
    return state.words[key] || null;
  }
  function ensureWordState(w){
    const key = w.w.toLowerCase();
    if (!state.words[key]){
      state.words[key] = { box:0, due:0, seen:0, ok:0, bad:0, last:0, fav:false };
    }
    return state.words[key];
  }
  function isDue(w){
    const s = typeof w === 'string' ? state.words[w.toLowerCase()] : state.words[w.w.toLowerCase()];
    return !!(s && s.seen > 0 && s.due && s.due <= Date.now());
  }
  function dueWords(){
    const now = Date.now();
    return Object.keys(state.words)
      .map(k => ({ w: WORD_MAP.get(k), s: state.words[k] }))
      .filter(x => x.w && x.s.seen > 0 && x.s.due <= now)
      .sort((a,b) => a.s.due - b.s.due)
      .map(x => x.w);
  }
  function recordWord(w, correct){
    if (!w) return;
    const s = ensureWordState(w);
    if (correct){
      s.box = Math.min(6, (s.box || 0) + 1);
      s.ok = (s.ok || 0) + 1;
      s.due = Date.now() + INTERVALS[s.box] * DAY;
    } else {
      s.box = Math.max(0, (s.box || 0) - 1);
      s.bad = (s.bad || 0) + 1;
      s.due = Date.now() + 10 * MIN;
    }
    s.seen = (s.seen || 0) + 1;
    s.last = Date.now();
    save();
  }
  function noteReview(w){
    if (isDue(w)){
      ensureDaily();
      state.daily.reviews += 1;
      save();
    }
  }
  function masteredCount(){
    return Object.keys(state.words).filter(k => (state.words[k].box || 0) >= 5).length;
  }
  function learnedCount(){
    return Object.keys(state.words).filter(k => (state.words[k].seen || 0) > 0).length;
  }
  function favoriteWords(){
    return Object.keys(state.words).filter(k => state.words[k].fav).map(k => WORD_MAP.get(k)).filter(Boolean);
  }
  function masteryLevel(w){
    const s = wordState(w);
    return s ? clamp(s.box || 0, 0, 6) : 0;
  }
  WR.wordByKey = wordByKey;
  WR.wordMeaning = wordMeaning;
  WR.wordState = wordState;
  WR.ensureWordState = ensureWordState;
  WR.isDue = isDue;
  WR.dueWords = dueWords;
  WR.recordWord = recordWord;
  WR.noteReview = noteReview;
  WR.masteredCount = masteredCount;
  WR.learnedCount = learnedCount;
  WR.favoriteWords = favoriteWords;
  WR.masteryLevel = masteryLevel;
  WR.INTERVALS = INTERVALS;

  /* ---------------- xp / level / rank ---------------- */
  function xpNeed(level){ return 90 + (Math.max(1, level) - 1) * 35; }
  function rankName(level){
    if (level >= 50) return '传说词神';
    if (level >= 35) return '词域领主';
    if (level >= 25) return '星辉学士';
    if (level >= 18) return '黄金语者';
    if (level >= 12) return '银羽行者';
    if (level >= 6) return '见习咒师';
    return '词境新兵';
  }
  function addXp(n, opts={}){
    n = Math.max(0, Math.round(n || 0));
    if (!n) return;
    ensureDaily();
    state.player.xp += n;
    state.player.totalXp += n;
    state.daily.xp += n;
    let leveled = false;
    while (state.player.level < 99 && state.player.xp >= xpNeed(state.player.level)){
      state.player.xp -= xpNeed(state.player.level);
      state.player.level += 1;
      state.player.coins += 25;
      leveled = true;
      if (state.player.level % 5 === 0) state.inventory.hint += 1;
    }
    historyEntry();
    save();
    if (leveled && !opts.silent){
      WR.audio.levelUp();
      const r = rankName(state.player.level);
      toast('LEVEL UP', `等级 ${state.player.level} · ${r}　+25 金币`, 'achievement', 'star');
      checkAchievements();
    }
  }
  function addCoins(n, opts={}){
    n = Math.max(0, Math.round(n || 0));
    if (!n) return;
    state.player.coins += n;
    save();
    if (!opts.silent) WR.audio.coin();
  }
  function addItem(item, n=1){
    if (!state.inventory[item]) state.inventory[item] = 0;
    state.inventory[item] += n;
    save();
  }
  function useItem(item){
    if (!state.inventory[item] || state.inventory[item] <= 0) return false;
    state.inventory[item] -= 1;
    save();
    return true;
  }
  WR.xpNeed = xpNeed;
  WR.rankName = rankName;
  WR.addXp = addXp;
  WR.addCoins = addCoins;
  WR.addItem = addItem;
  WR.useItem = useItem;
  WR.ensureDaily = ensureDaily;
  WR.recordActivity = recordActivity;
  WR.historyEntry = historyEntry;

  /* ---------------- answer stats ---------------- */
  function recordAnswer(word, correct, mode='standard'){
    ensureDaily();
    recordActivity();
    const p = state.player;
    p.totalAnswered += 1;
    if (correct) p.totalCorrect += 1;
    const d = state.daily;
    d.answered += 1;
    if (correct) d.correct += 1;
    if (!d.modes[mode]) d.modes[mode] = { answered:0, correct:0 };
    d.modes[mode].answered += 1;
    if (correct) d.modes[mode].correct += 1;
    if (!state.stats.modes[mode]) state.stats.modes[mode] = { answered:0, correct:0 };
    state.stats.modes[mode].answered += 1;
    if (correct) state.stats.modes[mode].correct += 1;
    if (word) recordWord(word, correct);
    save();
  }
  WR.recordAnswer = recordAnswer;

  /* ---------------- daily quests ---------------- */
  const QUESTS = [
    { id:'q_correct', name:'精准打击', desc:'今日答对 25 题', target:25, icon:'target', xp:40, coins:20, value:() => state.daily.correct },
    { id:'q_review', name:'记忆回响', desc:'复习 12 个到期词', target:12, icon:'refresh', xp:40, coins:25, value:() => state.daily.reviews },
    { id:'q_work', name:'笔尖与译境', desc:'完成 1 次写作或翻译', target:1, icon:'pen', xp:50, coins:30, value:() => (state.daily.writing || 0) + (state.daily.translation || 0) },
    { id:'q_xp', name:'今日充能', desc:'今日获得 120 XP', target:120, icon:'zap', xp:0, coins:30, value:() => state.daily.xp }
  ];
  function questProgress(q){
    ensureDaily();
    return Math.min(q.target, q.value() || 0);
  }
  function questDone(q){ return questProgress(q) >= q.target; }
  function questClaimed(q){ return state.daily.questsClaimed.includes(q.id); }
  function claimQuest(id){
    const q = QUESTS.find(x => x.id === id);
    if (!q) return;
    if (!questDone(q) || questClaimed(q)) return;
    state.daily.questsClaimed.push(q.id);
    if (q.xp) addXp(q.xp, { silent:true });
    if (q.coins) state.player.coins += q.coins;
    save();
    WR.audio.coin();
    toast('任务完成', `${q.name} · +${q.xp ? q.xp + ' XP · ' : ''}+${q.coins} 金币`, 'good', 'check');
    checkAchievements();
    WR.render();
  }
  WR.QUESTS = QUESTS;
  WR.questProgress = questProgress;
  WR.questDone = questDone;
  WR.questClaimed = questClaimed;
  WR.claimQuest = claimQuest;

  /* ---------------- achievements ---------------- */
  const ACHIEVEMENTS = [
    { id:'first_blood', name:'第一滴血', desc:'答对第一道题', icon:'sword', xp:10, coins:20, check:s => s.player.totalCorrect >= 1 },
    { id:'answered_100', name:'热身完毕', desc:'累计回答 100 题', icon:'target', xp:20, coins:30, check:s => s.player.totalAnswered >= 100 },
    { id:'answered_1000', name:'千题斩', desc:'累计回答 1000 题', icon:'trophy', xp:80, coins:100, check:s => s.player.totalAnswered >= 1000 },
    { id:'combo_10', name:'连击起势', desc:'单局达到 10 连击', icon:'flame', xp:20, coins:30, check:s => s.stats.maxCombo >= 10 },
    { id:'combo_25', name:'手感发烫', desc:'单局达到 25 连击', icon:'zap', xp:50, coins:60, check:s => s.stats.maxCombo >= 25 },
    { id:'combo_50', name:'词灵过载', desc:'单局达到 50 连击', icon:'crown', xp:100, coins:120, check:s => s.stats.maxCombo >= 50 },
    { id:'words_50', name:'小有词库', desc:'掌握 50 个单词', icon:'book', xp:30, coins:40, check:s => masteredCount() >= 50 },
    { id:'words_200', name:'词海行舟', desc:'掌握 200 个单词', icon:'bookOpen', xp:80, coins:80, check:s => masteredCount() >= 200 },
    { id:'words_800', name:'移动词典', desc:'掌握 800 个单词', icon:'gem', xp:150, coins:200, check:s => masteredCount() >= 800 },
    { id:'streak_3', name:'三日不断', desc:'连续学习 3 天', icon:'flame', xp:20, coins:30, check:s => s.player.streak >= 3 },
    { id:'streak_7', name:'一周成瘾', desc:'连续学习 7 天', icon:'calendar', xp:50, coins:50, check:s => s.player.streak >= 7 },
    { id:'streak_30', name:'月度传说', desc:'连续学习 30 天', icon:'crown', xp:200, coins:300, check:s => s.player.streak >= 30 },
    { id:'zone1_clear', name:'走出营地', desc:'通关晨曦营地', icon:'flag', xp:40, coins:60, check:s => isStageCleared('1-6') },
    { id:'zone4_clear', name:'穿过齿轮', desc:'通关齿轮工坊', icon:'flag', xp:80, coins:100, check:s => isStageCleared('4-6') },
    { id:'campaign_clear', name:'词境通关', desc:'通关全部 8 个区域', icon:'trophy', xp:300, coins:500, check:s => bossClearedCount() >= 8 },
    { id:'perfect_stage', name:'无伤通关', desc:'以 100% 正确率完成一场战斗', icon:'star', xp:30, coins:40, check:s => s.stats.perfect >= 1 },
    { id:'boss_3', name:'屠龙新手', desc:'击败 3 个区域 Boss', icon:'skull', xp:50, coins:70, check:s => bossClearedCount() >= 3 },
    { id:'boss_8', name:'词王终结者', desc:'击败全部区域 Boss', icon:'crown', xp:150, coins:200, check:s => bossClearedCount() >= 8 },
    { id:'writer_1', name:'第一篇文章', desc:'提交 1 次写作练习', icon:'pen', xp:20, coins:30, check:s => s.submissions.writing.length >= 1 },
    { id:'writer_5', name:'笔耕不辍', desc:'提交 5 次写作练习', icon:'feather', xp:60, coins:80, check:s => s.submissions.writing.length >= 5 },
    { id:'translator_1', name:'第一块译石', desc:'提交 1 次翻译练习', icon:'translate', xp:20, coins:30, check:s => s.submissions.translation.length >= 1 },
    { id:'translator_5', name:'双语旅人', desc:'提交 5 次翻译练习', icon:'globe', xp:60, coins:80, check:s => s.submissions.translation.length >= 5 },
    { id:'level_10', name:'十级咒师', desc:'达到 10 级', icon:'user', xp:40, coins:50, check:s => s.player.level >= 10 },
    { id:'level_25', name:'星辉学士', desc:'达到 25 级', icon:'graduation', xp:100, coins:150, check:s => s.player.level >= 25 },
    { id:'night_owl', name:'夜行词灵', desc:'在 23:00–02:00 学习', icon:'moon', xp:20, coins:25, check:s => { const h = new Date().getHours(); return h >= 23 || h < 2; } },
    { id:'early_bird', name:'晨光先遣', desc:'在 05:00–07:00 学习', icon:'sunrise', xp:20, coins:25, check:s => { const h = new Date().getHours(); return h >= 5 && h < 7; } },
    { id:'collector_20', name:'收藏家', desc:'收藏 20 个单词', icon:'heart', xp:30, coins:40, check:s => favoriteWords().length >= 20 },
    { id:'daily_all', name:'今日全清', desc:'领取当日全部 4 个任务', icon:'check', xp:40, coins:50, check:s => s.daily.questsClaimed.length >= 4 }
  ];
  let checkingAchievements = false;
  function checkAchievements(){
    if (checkingAchievements) return;
    checkingAchievements = true;
    try {
      ensureDaily();
      let unlocked = 0;
      ACHIEVEMENTS.forEach(a => {
        if (state.achievements[a.id]) return;
        let ok = false;
        try { ok = !!a.check(state); } catch(e){ ok = false; }
        if (!ok) return;
        state.achievements[a.id] = Date.now();
        state.player.xp += a.xp || 0;
        state.player.totalXp += a.xp || 0;
        state.player.coins += a.coins || 0;
        unlocked++;
        setTimeout(() => {
          WR.audio.levelUp();
          toast('成就解锁', `${a.name} · +${a.xp} XP · +${a.coins} 金币`, 'achievement', a.icon);
        }, unlocked * 500);
      });
      if (unlocked){
        save();
        while (state.player.level < 99 && state.player.xp >= xpNeed(state.player.level)){
          state.player.xp -= xpNeed(state.player.level);
          state.player.level += 1;
          state.player.coins += 25;
        }
        save();
      }
    } finally { checkingAchievements = false; }
  }
  WR.ACHIEVEMENTS = ACHIEVEMENTS;
  WR.checkAchievements = checkAchievements;
  WR.achievementCount = () => Object.keys(state.achievements).length;

  /* ---------------- stage completion ---------------- */
  function completeStage(stageId, result){
    const stage = STAGES.find(s => s.id === stageId);
    if (!stage) return;
    const p = state.progress[stageId] || { stars:0, best:0, cleared:false, attempts:0, accuracy:0 };
    p.attempts += 1;
    p.best = Math.max(p.best || 0, result.accuracy || 0);
    p.accuracy = Math.max(p.accuracy || 0, result.accuracy || 0);
    if (result.victory){
      p.stars = Math.max(p.stars || 0, result.stars || 1);
      p.cleared = true;
    }
    state.progress[stageId] = p;
    state.stats.sessions += 1;
    state.stats.timeSpent += result.duration || 0;
    if (result.maxCombo > (state.stats.maxCombo || 0)) state.stats.maxCombo = result.maxCombo;
    if (result.victory && result.accuracy >= 100) state.stats.perfect = (state.stats.perfect || 0) + 1;
    save();
    checkAchievements();
  }
  WR.completeStage = completeStage;

  /* ---------------- modal / toast / fx ---------------- */
  let modalOpen = false;
  function modal(opts={}){
    const root = $('#modal-root');
    if (!root) return null;
    const { title='', sub='', body='', foot='', wide=false, narrow=false, closable=true, onOpen=null } = opts;
    root.innerHTML = `
      <div class="modal-backdrop" data-close="1"></div>
      <div class="modal ${wide?'wide':''} ${narrow?'narrow':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head">
          <div><h3>${title}</h3>${sub ? `<div class="mh-sub">${sub}</div>` : ''}</div>
          ${closable ? `<button class="icon-btn" data-close="1" aria-label="关闭">${icon('close', 15)}</button>` : ''}
        </div>
        <div class="modal-body">${body}</div>
        ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
      </div>`;
    root.classList.add('open');
    document.body.classList.add('modal-open');
    modalOpen = true;
    root.querySelectorAll('[data-close]').forEach(n => n.addEventListener('click', () => { if (closable) closeModal(); }));
    root.querySelectorAll('[data-modal-close]').forEach(n => n.addEventListener('click', () => closeModal()));
    if (onOpen) onOpen(root);
    const first = root.querySelector('button, input, textarea, select, a[href]');
    if (first) setTimeout(() => { try { first.focus({ preventScroll:true }); } catch(e){} }, 30);
    return root;
  }
  function closeModal(){
    const root = $('#modal-root');
    if (!root) return;
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    modalOpen = false;
  }
  WR.modal = modal;
  WR.closeModal = closeModal;
  WR.isModalOpen = () => modalOpen;

  function toast(title, msg='', type='', iconName='spark'){
    const root = $('#toast-root');
    if (!root) return;
    const t = document.createElement('div');
    t.className = `toast ${type || ''}`;
    t.innerHTML = `<div class="toast-icon">${icon(iconName, 20)}</div><div><b>${esc(title)}</b>${msg ? `<span>${esc(msg)}</span>` : ''}</div>`;
    root.appendChild(t);
    setTimeout(() => t.classList.add('hide'), 3600);
    setTimeout(() => t.remove(), 3900);
  }
  WR.toast = toast;

  function fxBurst(x, y, colors=['#ffce5c','#4ee1c1','#ff6b6b','#a78bfa']){
    const layer = $('#fx');
    if (!layer) return;
    const n = 18;
    for (let i=0;i<n;i++){
      const p = document.createElement('i');
      p.className = 'particle';
      const a = Math.random()*Math.PI*2;
      const d = 30 + Math.random()*90;
      p.style.cssText = `left:${x}px;top:${y}px;background:${pick(colors)};width:${3+Math.random()*5}px;height:${3+Math.random()*5}px;--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d}px;`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 800);
    }
  }
  WR.fxBurst = fxBurst;

  /* ---------------- shell / router ---------------- */
  const NAV = [
    { id:'home', label:'营地', icon:'home', mobile:true },
    { id:'map', label:'远征地图', icon:'map', mobile:true },
    { id:'writing', label:'写作竞技场', icon:'pen', mobile:true, exam:'cet4' },
    { id:'translation', label:'翻译熔炉', icon:'translate', mobile:true, exam:'cet4' },
    { id:'codex', label:'词库图鉴', icon:'book', mobile:true },
    { id:'stats', label:'战绩', icon:'chart', mobile:false },
    { id:'settings', label:'设置', icon:'settings', mobile:false }
  ];
  WR.navVisible = item => !item.exam || item.exam === examId;
  const TITLES = {
    home:'营地', map:'远征地图', writing:'写作竞技场', translation:'翻译熔炉',
    codex:'词库图鉴', stats:'战绩与成就', settings:'设置', battle:'战斗'
  };
  function renderNav(route){
    const nav = $('#main-nav');
    if (nav){
      nav.innerHTML = NAV.filter(WR.navVisible).map(n => {
        const active = n.id === route.name || (route.name === 'battle' && n.id === 'map');
        return `<a class="nav-item ${active?'active':''}" href="#/${n.id}">${icon(n.icon, 19)}<span>${n.label}</span>${n.id==='codex'?`<span class="nav-badge">${fmt(WR.WORD_TOTAL)}</span>`:''}</a>`;
      }).join('');
    }
    const mnav = $('#mobile-nav');
    if (mnav){
      mnav.innerHTML = NAV.filter(n => n.mobile && WR.navVisible(n)).map(n => {
        const active = n.id === route.name || (route.name === 'battle' && n.id === 'map');
        return `<a class="mnav-item ${active?'active':''}" href="#/${n.id}">${icon(n.icon, 19)}<span>${n.label.slice(0,4)}</span></a>`;
      }).join('');
    }
  }
  function renderTopbar(route){
    const top = $('#topbar');
    if (!top) return;
    const p = state.player;
    const title = TITLES[route.name] || '词境远征';
    let crumb = `<span>WORD REALM</span><span class="slash">/</span><b>${esc(title)}</b>`;
    if (route.name === 'map' && route.param) {
      const z = WR.zoneById(route.param);
      crumb = `<span>远征地图</span><span class="slash">/</span><b>${esc(z.name)}</b>`;
    }
    if (route.name === 'battle'){
      const st = WR.stageById(route.param);
      if (st) {
        const z = WR.zoneById(st.zoneId);
        crumb = `<span>${esc(z.name)}</span><span class="slash">/</span><b>${esc(st.name)}</b>`;
      }
    }
    top.innerHTML = `
      <div class="tb-crumb">${crumb}</div>
      <div class="tb-spacer"></div>
      <div class="tb-chips">
        <button class="icon-btn share-btn" type="button" data-share-game title="分享给好友" aria-label="分享给好友">↗</button>
        <span class="chip coral" title="连续学习天数">${icon('flame', 14)} ${p.streak} 天</span>
        <span class="chip gold" title="金币">${icon('coin', 14)} ${fmt(p.coins)}</span>
        <span class="chip teal" title="等级与经验">${icon('zap', 14)} LV ${p.level} · ${p.xp}/${xpNeed(p.level)}</span>
        <a class="tb-avatar" href="#/stats" title="查看战绩">${esc((p.name || '旅').slice(0,1))}</a>
        <a class="icon-btn" href="#/settings" title="设置">${icon('settings', 15)}</a>
      </div>`;
  }
  function renderSidebarPlayer(){
    const box = $('#sidebar-player');
    if (!box) return;
    const p = state.player;
    const pct = Math.min(100, Math.round((p.xp / xpNeed(p.level)) * 100));
    box.innerHTML = `
      <div class="sp-row">
        <div class="sp-avatar">${esc((p.name || '旅').slice(0,1))}</div>
        <div class="sp-name">${esc(p.name || '旅人')}<div class="sp-rank">${rankName(p.level)} · LV ${p.level}</div></div>
        <div class="sp-lvl">${masteredCount()} 词</div>
      </div>
      <div class="sp-xp"><i style="width:${pct}%"></i></div>
      <div class="sp-meta"><span>XP ${p.xp}/${xpNeed(p.level)}</span><span>${fmt(state.player.coins)} 金币</span></div>`;
  }
  function updateShell(route){
    renderNav(route);
    renderTopbar(route);
    renderSidebarPlayer();
  }
  WR.updateShell = updateShell;
  WR.NAV = NAV;

  function render(){
    ensureDaily();
    const route = hashParam();
    document.body.dataset.route = route.name;
    if (route.name !== 'battle' && WR.Battle && WR.Battle.isActive && WR.Battle.isActive()) WR.Battle.stop();
    if (route.name !== 'writing' && route.name !== 'translation' && WR.TTS) WR.TTS.stop();
    updateShell(route);
    const view = $('#view');
    if (!view) return;
    view.innerHTML = '';
    try {
      if (route.name === 'battle'){
        if (WR.Battle) WR.Battle.start(route.param);
        else view.innerHTML = '<div class="empty">战斗模块加载失败</div>';
      } else if (WR.views && WR.views[route.name]){
        WR.views[route.name](view, route);
      } else {
        WR.views.home(view, route);
      }
    } catch(e){
      console.error(e);
      view.innerHTML = `<div class="empty">${icon('alert', 38)}<p>页面加载出错了：${esc(e.message)}</p><button class="btn" onclick="location.reload()">刷新重试</button></div>`;
    }
    window.scrollTo({ top:0, behavior:'instant' });
    if (WR.onRendered) WR.onRendered(route);
  }
  WR.render = render;
  WR.hashParam = hashParam;
  window.addEventListener('hashchange', render);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modalOpen) closeModal();
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#/"]');
    if (a) WR.audio.click();
  }, true);

  /* ---------------- shared view helpers ---------------- */
  function ring(percent, color='#ffce5c', size=64, stroke=5, bg='#1a2c49'){
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - clamp(percent,0,1));
    return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${bg}" stroke-width="${stroke}"/>
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" style="transition:stroke-dashoffset .5s ease"/>
    </svg>`;
  }
  function monster(type, cls=''){
    return `<div class="${cls}">${WR.monsterSVG(type)}</div>`;
  }
  WR.ring = ring;
  WR.monster = monster;

  /* expose */
  WR.$ = $;
  WR.$$ = $$;
  WR.esc = esc;
  WR.clamp = clamp;
  WR.fmt = fmt;
  WR.shuffle = shuffle;
  WR.sample = sample;
  WR.pick = pick;
  WR.dayKey = dayKey;
  WR.addDaysKey = addDaysKey;
  WR.daysAgoKey = daysAgoKey;
  WR.minutes = minutes;
  WR.fmtTime = fmtTime;
  WR.fmtDate = fmtDate;
  WR.debounce = debounce;
  WR.icon = icon;
  WR.ICONS = ICONS;
  WR.stageStars = stageStars;
  WR.isStageCleared = isStageCleared;
  WR.isZoneUnlocked = isZoneUnlocked;
  WR.isStageUnlocked = isStageUnlocked;
  WR.zoneProgress = zoneProgress;
  WR.nextStage = nextStage;
  WR.totalStars = totalStars;
  WR.bossClearedCount = bossClearedCount;
})();
