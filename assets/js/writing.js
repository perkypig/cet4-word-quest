/* ============================================================
   Writing arena: prompts / editor / heuristic feedback
   ============================================================ */
(function(){
  const WR = window.WR;
  const { esc, icon, fmt, fmtDate, ring } = WR;
  WR.views = WR.views || {};

  let writingFilter = 'all';
  let writingTab = 'prompts';
  let activeTimer = null;

  const THEMES = () => [...new Set((window.WRITING_PROMPTS || []).map(p => p.theme))];
  const prompts = () => window.WRITING_PROMPTS || [];
  const templates = () => window.WRITING_TEMPLATES || [];
  const phraseBank = () => window.PHRASE_BANK || [];

  function stopActiveTimer(){
    if (activeTimer){ clearInterval(activeTimer); activeTimer = null; }
  }
  window.addEventListener('hashchange', () => {
    if (WR.hashParam().name !== 'writing') stopActiveTimer();
  });

  function countWords(text){
    return (String(text || '').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;
  }
  function bestScore(promptId){
    const list = WR.state.submissions.writing.filter(s => s.promptId === promptId);
    return list.length ? Math.max(...list.map(s => s.score || 0)) : 0;
  }
  function promptDraft(promptId){
    const d = WR.state.drafts[promptId];
    if (!d) return null;
    if (typeof d === 'string') return { text:d, updatedAt:0 };
    return d;
  }
  function paragraphCount(text){
    return String(text || '').split(/\n\s*\n/).filter(s => s.trim()).length;
  }
  function phraseHit(text, en){
    const parts = String(en).toLowerCase().split('...').map(s => s.trim()).filter(s => s.length >= 3);
    if (!parts.length) return false;
    return parts.every(p => text.includes(p));
  }
  const CONNECTORS = ['first', 'second', 'third', 'finally', 'however', 'moreover', 'therefore', 'in conclusion', 'in short', 'for example', 'on the one hand', 'on the other hand', 'besides', 'although', 'as a result', 'what is more', 'in my view', 'to sum up', 'first of all', 'last but not least'];

  function analyze(text, prompt){
    const clean = String(text || '').trim();
    const wordArr = clean.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
    const words = wordArr.length;
    const lower = clean.toLowerCase();
    const paragraphs = paragraphCount(clean);
    const sentences = clean.split(/[.!?]+/).map(s => s.trim()).filter(s => s.split(/\s+/).filter(Boolean).length >= 3);
    const keywordHits = prompt.keywords.filter(k => lower.includes(k.toLowerCase()));
    const keywordMiss = prompt.keywords.filter(k => !lower.includes(k.toLowerCase()));
    const phraseHits = prompt.phrases.filter(p => phraseHit(lower, p.en));
    const connectors = CONNECTORS.filter(c => lower.includes(c));
    const avgLen = sentences.length ? words / sentences.length : words;
    const unique = new Set(wordArr.map(w => w.toLowerCase())).size;
    const uniqueRatio = words ? unique / words : 0;
    const repeats = [...clean.matchAll(/\b([a-zA-Z]+)\s+\1\b/gi)].map(m => m[1]).slice(0, 5);
    const punct = [];
    if (/[,.!?][A-Za-z]/.test(clean)) punct.push('标点后缺少空格');
    if (/\s+[,.!?]/.test(clean)) punct.push('标点前多出空格');
    if (/[a-zA-Z]\s{2,}[a-zA-Z]/.test(clean)) punct.push('单词之间有多余空格');

    const task = Math.round(Math.min(30,
      (prompt.keywords.length ? (keywordHits.length / prompt.keywords.length) * 16 : 10) +
      (prompt.phrases.length ? (phraseHits.length / prompt.phrases.length) * 8 : 4) +
      (words >= 100 ? 6 : words >= 60 ? 3 : words >= 30 ? 1 : 0)
    ));
    const structure = Math.round(Math.min(25,
      (paragraphs >= 3 ? 9 : paragraphs === 2 ? 5 : 2) +
      Math.min(12, connectors.length * 2.5) +
      (sentences.length >= 6 ? 4 : 2)
    ));
    const language = Math.round(Math.min(30,
      (avgLen >= 9 && avgLen <= 24 ? 8 : avgLen >= 6 ? 5 : 2) +
      (uniqueRatio >= .55 ? 8 : uniqueRatio >= .42 ? 6 : 3) +
      (punct.length === 0 ? 5 : 2) +
      (repeats.length === 0 ? 4 : 1) +
      (words >= 60 ? 5 : 2)
    ));
    const length = words >= 120 && words <= 180 ? 15 : words >= 100 && words <= 200 ? 10 : words >= 80 && words <= 230 ? 6 : 2;
    const score = Math.max(0, Math.min(100, task + structure + language + length));
    const grade = score >= 90 ? '优秀 · EXCELLENT' : score >= 80 ? '良好 · GOOD' : score >= 70 ? '合格 · PASS' : score >= 60 ? '边缘 · BORDERLINE' : '继续打磨 · KEEP GOING';

    const feedback = [];
    if (words >= 120 && words <= 180) feedback.push({ type:'good', text:`字数 ${words}，落在 120–180 词的目标区间内。` });
    else if (words < 120) feedback.push({ type:'warn', text:`字数 ${words}，距离 120 词还差 ${120 - words} 词。先把三个提纲点都展开。` });
    else feedback.push({ type:'warn', text:`字数 ${words}，超过 180 词。删掉重复表达，优先保留具体例子和观点句。` });
    if (paragraphs >= 3) feedback.push({ type:'good', text:`共 ${paragraphs} 段，分段清晰，符合“开头—主体—结尾”的结构。` });
    else feedback.push({ type:'warn', text:`目前 ${paragraphs} 段。建议至少分 3 段：引出话题、展开论证、总结观点。` });
    if (keywordHits.length >= Math.ceil(prompt.keywords.length * .6)) feedback.push({ type:'good', text:`覆盖了 ${keywordHits.length}/${prompt.keywords.length} 个关键词，任务相关度不错。` });
    else feedback.push({ type:'warn', text:`任务关键词只覆盖 ${keywordHits.length}/${prompt.keywords.length}。可以自然补入：${keywordMiss.slice(0, 3).map(esc).join('、')}。` });
    if (phraseHits.length) feedback.push({ type:'good', text:`用上了 ${phraseHits.length} 个推荐短语，表达更像考试范文。` });
    else feedback.push({ type:'warn', text:'还没有用上右侧的推荐短语。挑 2–3 个嵌入主体段，不要硬塞。' });
    if (connectors.length >= 3) feedback.push({ type:'good', text:`检测到 ${connectors.length} 个连接词（${connectors.slice(0, 4).join(', ')}），逻辑衔接自然。` });
    else feedback.push({ type:'warn', text:'连接词偏少。可以用 First / Second / However / Therefore 明确层次。' });
    if (avgLen > 26) feedback.push({ type:'warn', text:`平均句长 ${avgLen.toFixed(1)} 词，句子偏长。拆成短句，减少语法风险。` });
    else if (avgLen < 8) feedback.push({ type:'warn', text:`平均句长 ${avgLen.toFixed(1)} 词，句子偏碎。尝试用 because / which / while 合并。` });
    if (repeats.length) feedback.push({ type:'warn', text:`发现重复用词：${repeats.map(esc).join('、')}。换一个同义表达。` });
    if (punct.length) feedback.push({ type:'warn', text:`排版问题：${punct.join('；')}。` });
    if (uniqueRatio < .42 && words > 40) feedback.push({ type:'warn', text:`词汇重复率偏高（不同词占比 ${Math.round(uniqueRatio*100)}%）。尝试替换高频词。` });
    if (score >= 80) feedback.push({ type:'good', text:`整体已经接近一篇可提交的 ${WR.exam.label} 作文。再检查时态、主谓一致和拼写。` });

    return {
      words, paragraphs, sentences:sentences.length, keywords:keywordHits, keywordMiss, phrases:phraseHits,
      connectors, avgLen, uniqueRatio, repeats, punct, score, grade, task, structure, language, length,
      feedback: feedback.slice(0, 9)
    };
  }

  function highlightModel(text, prompt){
    let safe = esc(text || '');
    const terms = [];
    (prompt.keywords || []).forEach(k => terms.push(k));
    (prompt.phrases || []).forEach(p => {
      String(p.en || '').split('...').map(s => s.trim()).filter(s => s.split(/\s+/).length >= 2).forEach(s => terms.push(s));
    });
    const unique = [...new Set(terms)].filter(Boolean).sort((a,b) => b.length - a.length).slice(0, 24);
    if (unique.length){
      const re = new RegExp('(' + unique.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
      safe = safe.replace(re, m => `<mark>${m}</mark>`);
    }
    return safe.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  }

  function modelHTML(prompt){
    return `<section class="panel model-essay" id="writing-model" style="display:none">
      <h4>${icon('bookOpen',13)} 参考范文 <span class="tag gold">MODEL</span></h4>
      <div>${highlightModel(prompt.model, prompt)}</div>
      <div class="model-cn">${esc(prompt.modelCn || '').replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>')}</div>
      <div class="divider"></div>
      <div class="tiny dim">范文只用于学习结构与表达，不代表官方评分，也不建议整篇背诵后套用。</div>
    </section>`;
  }

  function analysisHTML(prompt, a, submission, text){
    const kwTags = prompt.keywords.map(k => {
      const hit = a.keywords.includes(k);
      return `<span class="tag ${hit ? 'teal' : 'dim'}">${hit ? icon('check',9) : ''}${esc(k)}</span>`;
    }).join('');
    const rubricContent = Math.round(a.task / 30 * 5);
    const rubricStructure = Math.round(a.structure / 25 * 5);
    const rubricLanguage = Math.round(a.language / 30 * 5);
    const attempts = WR.state.submissions.writing.filter(s => s.promptId === prompt.id).slice(-5).reverse();
    return `<section class="panel analysis-box" id="writing-analysis">
      <div class="analysis-head">
        <div class="thumb teal">${icon('brain',22)}</div>
        <div><h3>本地自动分析</h3><div class="tiny dim">基于关键词、结构、长度与表达的启发式参考</div></div>
        <div class="score-badge"><b>${a.score}</b><span>/ 100 · ${a.grade.split(' · ')[0]}</span></div>
      </div>
      <div class="metric-grid">
        <div class="metric-card"><b>${a.words}</b><span>WORDS</span></div>
        <div class="metric-card"><b>${a.paragraphs}</b><span>PARAGRAPHS</span></div>
        <div class="metric-card"><b>${a.sentences}</b><span>SENTENCES</span></div>
        <div class="metric-card"><b>${a.connectors.length}</b><span>LINKERS</span></div>
      </div>
      <div class="row wrap" style="gap:5px;margin-bottom:12px">${kwTags}</div>
      <div class="feedback-list">${a.feedback.map(f => `<div class="feedback-item ${f.type || ''}">${esc(f.text)}</div>`).join('')}</div>
      <div class="divider"></div>
      <div class="row between"><span class="mono tiny dim">SCORE BREAKDOWN</span><span class="mono tiny dim">${a.task} 任务 · ${a.structure} 结构 · ${a.language} 语言 · ${a.length} 长度</span></div>
      <div class="score-breakdown">
        <div class="mode-bar-row"><span class="mb-name">任务完成</span><div class="bar"><i style="width:${Math.round(a.task/30*100)}%"></i></div><span class="mb-val">${a.task}/30</span></div>
        <div class="mode-bar-row" style="margin-top:6px"><span class="mb-name">结构连贯</span><div class="bar"><i style="width:${Math.round(a.structure/25*100)}%"></i></div><span class="mb-val">${a.structure}/25</span></div>
        <div class="mode-bar-row" style="margin-top:6px"><span class="mb-name">语言表达</span><div class="bar"><i style="width:${Math.round(a.language/30*100)}%"></i></div><span class="mb-val">${a.language}/30</span></div>
        <div class="mode-bar-row" style="margin-top:6px"><span class="mb-name">长度规范</span><div class="bar"><i style="width:${Math.round(a.length/15*100)}%"></i></div><span class="mb-val">${a.length}/15</span></div>
      </div>
      <div class="divider"></div>
      <div class="row between"><span class="mono tiny dim">SELF CHECK · 自评量表</span><span class="mono tiny gold" id="rubric-total">${rubricContent + rubricStructure + rubricLanguage} / 15</span></div>
      <div class="rubric-grid" id="rubric-grid">
        ${[['内容','content',rubricContent],['结构','structure',rubricStructure],['语言','language',rubricLanguage]].map(([label,key,val]) => `<div class="rubric-row"><span class="rr-name">${label}</span><input type="range" min="0" max="5" value="${val}" data-rubric="${key}"><b>${val}</b></div>`).join('')}
      </div>
      <div class="rubric-total">自评合计 <b id="rubric-total-num">${rubricContent + rubricStructure + rubricLanguage}</b> / 15 · 仅作复盘参考</div>
      ${attempts.length ? `<div class="divider"></div><div class="mono tiny dim">RECENT ATTEMPTS</div><div class="attempt-list">${attempts.map(s => `<div class="attempt-row"><span>${fmtDate(s.at)}</span><span>${s.words} 词</span><b>${s.score}</b><span style="margin-left:auto">${esc(s.grade || '')}</span></div>`).join('')}</div>` : ''}
      <div class="tiny dim" style="margin-top:12px">自动分析只检查可计算的表面特征，不能判断论证质量、语法细节或考试真实分数。</div>
    </section>`;
  }

  function bindAnalysis(root, prompt){
    const grid = root.querySelector('#rubric-grid');
    if (!grid) return;
    const totalEl = root.querySelector('#rubric-total');
    const totalNum = root.querySelector('#rubric-total-num');
    const update = () => {
      let total = 0;
      grid.querySelectorAll('[data-rubric]').forEach(inp => {
        const v = Number(inp.value) || 0;
        total += v;
        const b = inp.parentElement.querySelector('b');
        if (b) b.textContent = v;
      });
      if (totalEl) totalEl.textContent = `${total} / 15`;
      if (totalNum) totalNum.textContent = total;
    };
    grid.addEventListener('input', update);
    update();
  }

  /* ================= LIST ================= */
  function renderList(view){
    stopActiveTimer();
    WR.views.writing.currentTab = writingTab;
    const all = prompts();
    const list = writingFilter === 'all' ? all : all.filter(p => p.theme === writingFilter);
    const subs = WR.state.submissions.writing;
    const avg = subs.length ? Math.round(subs.reduce((n,s) => n + (s.score||0), 0) / subs.length) : 0;
    const draftCount = Object.keys(WR.state.drafts || {}).filter(k => (WR.state.drafts[k] && (WR.state.drafts[k].text || WR.state.drafts[k]))).length;
    const tabs = [['prompts','题库'], ['templates','模板库'], ['phrases','短语库']];
    let content = '';
    if (writingTab === 'prompts'){
      content = `
        <div class="prompt-filters">
          <button class="filter-chip ${writingFilter==='all'?'active':''}" data-theme="all">全部 ${all.length}</button>
          ${THEMES().map(t => `<button class="filter-chip ${writingFilter===t?'active':''}" data-theme="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
        <div class="prompt-grid">${list.map((p, idx) => {
          const best = bestScore(p.id);
          const done = subs.some(s => s.promptId === p.id);
          const draft = promptDraft(p.id);
          return `<a class="prompt-card" href="#/writing/${p.id}">
            <div class="pc-num">${String(all.indexOf(p)+1).padStart(2,'0')}</div>
            <div class="pc-theme">${esc(p.theme)} · ${p.minutes} MIN</div>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.cn)}</p>
            <div class="pc-meta"><span>${esc(p.en)}</span><span>·</span><span>120–180 词</span>${best?`<span class="pc-done">BEST ${best}</span>`:done?`<span class="pc-done">已提交</span>`:draft?`<span class="pc-done" style="color:var(--gold)">草稿</span>`:''}</div>
          </a>`;
        }).join('')}</div>
        ${subs.length ? `<div class="section-head"><h2>最近提交</h2><div class="sh-line"></div><span class="sh-note">RECENT ESSAYS</span></div>
        <section class="panel" style="padding:8px 14px">${subs.slice(-6).reverse().map(s => `<div class="stage-row"><span class="sr-no">${fmtDate(s.at)}</span><span class="sr-name">${esc(s.title)}</span><span class="sr-type">${s.words} 词</span><span class="mono gold">${s.score}</span><a class="btn btn-small btn-ghost" href="#/writing/${s.promptId}">复盘</a></div>`).join('')}</section>` : ''}`;
    } else if (writingTab === 'templates'){
      content = `<div class="tiny dim" style="margin-bottom:12px">三段式结构模板。考试时不要整段照抄，把省略号替换成题目里的具体内容。</div>
        ${templates().map(t => `<section class="panel template-card"><div class="row between"><h3>${esc(t.name)}</h3><span class="tag gold">TEMPLATE</span></div><p>${esc(t.desc)}</p>${t.structure.map(sec => `<div class="phrase-group"><h4>${esc(sec.label)}</h4><div class="template-lines">${sec.lines.map(line => `<div class="template-line">${esc(line)}</div>`).join('')}</div></div>`).join('')}</section>`).join('')}`;
    } else {
      content = `<div class="tiny dim" style="margin-bottom:12px">按功能分组的写作短语。每个功能挑 1–2 个真正会用、不会拼错的表达。</div>
        ${phraseBank().map(g => `<section class="panel template-card"><h4 style="font-size:13px;color:var(--gold);margin-bottom:7px;font-family:var(--font-mono);letter-spacing:.08em">${esc(g.group)}</h4>${g.items.map(it => `<div class="phrase-line"><em>${esc(it.en)}</em><span>${esc(it.cn)}</span></div>`).join('')}</section>`).join('')}`;
    }
    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">WRITING ARENA · 18 PROMPTS</div>
          <h1 class="page-title">写作竞技场</h1>
          <p class="page-desc">18 道 ${esc(WR.exam.label)} 风格写作题。提纲、短语、计时器、自动分析、范文与自评量表都在这里。分数只是练习反馈，不是官方成绩。</p>
        </div>
        <div class="head-actions">
          <span class="chip gold">${icon('pen',14)} 已提交 ${subs.length}</span>
          <span class="chip teal">${icon('target',14)} 平均 ${avg || '—'}</span>
          <span class="chip">${icon('save',14)} 草稿 ${draftCount}</span>
        </div>
      </div>
      <div class="tabs">${tabs.map(([k,l]) => `<button class="tab ${writingTab===k?'active':''}" data-tab="${k}">${l}</button>`).join('')}</div>
      <div id="writing-tab-content">${content}</div>`;
    view.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
      writingTab = btn.dataset.tab;
      renderList(view);
    }));
    view.querySelectorAll('[data-theme]').forEach(btn => btn.addEventListener('click', () => {
      writingFilter = btn.dataset.theme;
      renderList(view);
    }));
  }

  /* ================= DETAIL ================= */
  function renderEssay(view, prompt){
    stopActiveTimer();
    const draft = promptDraft(prompt.id);
    const text = draft ? draft.text || '' : '';
    const subs = WR.state.submissions.writing.filter(s => s.promptId === prompt.id);
    let timeLeft = prompt.minutes * 60;
    let timerRunning = false;
    let timerStarted = false;

    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">WRITING · ${esc(prompt.theme)} · ${prompt.minutes} MIN</div>
          <h1 class="page-title" style="font-size:clamp(24px,2.6vw,32px)">${esc(prompt.title)}</h1>
          <p class="page-desc">${esc(prompt.task)}</p>
        </div>
        <div class="head-actions"><a class="btn" href="#/writing">${icon('arrowLeft',14)} 返回题库</a><span class="chip gold">${icon('pen',14)} ${subs.length} 次提交</span></div>
      </div>
      <div class="essay-layout">
        <aside class="prompt-side panel">
          <div class="ps-theme">${esc(prompt.theme)} · ${esc(prompt.en)}</div>
          <h2>${esc(prompt.title)}</h2>
          <div class="ps-cn">${esc(prompt.cn)}</div>
          <div class="ps-block"><div class="ps-label">TASK</div><div class="small muted" style="line-height:1.7">${esc(prompt.task)}</div></div>
          <div class="ps-block"><div class="ps-label">提纲</div><ul class="ps-points">${prompt.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
          <div class="ps-block"><div class="ps-label">关键词</div><div class="row wrap" style="gap:4px">${prompt.keywords.map(k => `<span class="tag dim">${esc(k)}</span>`).join('')}</div></div>
          <div class="ps-block"><div class="ps-label">推荐短语</div>${prompt.phrases.map(p => `<span class="phrase-chip"><em>${esc(p.en)}</em><span>${esc(p.cn)}</span></span>`).join('')}</div>
          <div class="ps-block"><div class="ps-label">评分参考</div><div class="tiny dim" style="line-height:1.8">本页自动分析满分 100，仅检查字数、结构、关键词与表面语言特征。真实考试请以官方评分标准为准。</div></div>
        </aside>
        <div class="essay-main">
          <div class="essay-toolbar panel">
            <div class="timer">${icon('clock',14)}<span id="essay-timer">${String(prompt.minutes).padStart(2,'0')}:00</span></div>
            <span class="word-count" id="essay-count">0 words</span>
            <span class="tag dim" id="essay-save-state">草稿自动保存</span>
            <button class="btn btn-small" id="timer-toggle">${icon('play',12)} 开始计时</button>
            <button class="btn btn-small btn-ghost" id="model-toggle">${icon('bookOpen',12)} 范文</button>
          </div>
          <div class="essay-editor-wrap">
            <textarea class="essay-textarea" id="essay-input" spellcheck="true" placeholder="Start your essay here. 建议先列三个提纲点，再写开头、主体、结尾。">${esc(text)}</textarea>
          </div>
          <div class="essay-foot">
            <span class="hint">目标 120–180 词 · 至少 3 段 · 输入会自动存草稿</span>
            <button class="btn btn-small" id="save-draft">${icon('save',12)} 保存草稿</button>
            <button class="btn btn-small btn-ghost" id="clear-draft">${icon('trash',12)} 清空</button>
            <button class="btn btn-primary" id="submit-essay">${icon('pen',14)} 提交批改</button>
          </div>
          <div id="writing-analysis"></div>
          ${modelHTML(prompt)}
        </div>
      </div>`;

    const input = WR.$('#essay-input');
    const countEl = WR.$('#essay-count');
    const timerEl = WR.$('#essay-timer');
    const toggleBtn = WR.$('#timer-toggle');
    const stateEl = WR.$('#essay-save-state');
    const analysisRoot = WR.$('#writing-analysis');
    const model = WR.$('#writing-model');
    const modelToggle = WR.$('#model-toggle');
    let saveTimer;

    const updateCount = () => {
      const n = countWords(input.value);
      countEl.textContent = `${n} words`;
      countEl.classList.toggle('ok', n >= 120 && n <= 180);
      countEl.classList.toggle('over', n > 180);
    };
    const saveDraft = (silent=false) => {
      WR.state.drafts[prompt.id] = { text: input.value, updatedAt: Date.now() };
      WR.save();
      const t = new Date();
      stateEl.textContent = `已保存 ${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}`;
      if (!silent) WR.toast('草稿已保存', '保存在本机浏览器里', 'good', 'save');
    };
    const clearTimer = () => {
      stopActiveTimer();
      timerRunning = false;
      toggleBtn.innerHTML = `${icon('play',12)} ${timerStarted ? '继续计时' : '开始计时'}`;
    };
    const startTimer = () => {
      stopActiveTimer();
      timerRunning = true;
      timerStarted = true;
      toggleBtn.innerHTML = `${icon('clock',12)} 暂停计时`;
      activeTimer = setInterval(() => {
        if (!document.getElementById('essay-timer')){ stopActiveTimer(); return; }
        if (!timerRunning) return;
        timeLeft -= 1;
        if (timeLeft <= 0){
          timeLeft = 0;
          timerEl.textContent = '00:00';
          clearTimer();
          WR.toast('计时结束', '时间到了。可以继续修改，或者提交看看分析。', 'bad', 'clock');
          return;
        }
        timerEl.textContent = `${String(Math.floor(timeLeft/60)).padStart(2,'0')}:${String(timeLeft%60).padStart(2,'0')}`;
        if (timeLeft <= 10) WR.audio.tick();
      }, 1000);
    };
    toggleBtn.addEventListener('click', () => {
      if (timerRunning){ timerRunning = false; toggleBtn.innerHTML = `${icon('play',12)} 继续计时`; }
      else {
        if (timeLeft <= 0){ timeLeft = prompt.minutes * 60; timerEl.textContent = `${String(prompt.minutes).padStart(2,'0')}:00`; }
        startTimer();
      }
      WR.audio.click();
    });
    input.addEventListener('input', () => {
      updateCount();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveDraft(true), 650);
    });
    WR.$('#save-draft').addEventListener('click', () => saveDraft(false));
    WR.$('#clear-draft').addEventListener('click', () => {
      WR.modal({
        title:'清空这篇草稿？', sub:'DRAFT', narrow:true,
        body:'<p class="small muted">当前文字会从编辑器和草稿中移除。已经提交过的分析不会删除。</p>',
        foot:'<button class="btn" data-modal-close>取消</button><button class="btn btn-danger" id="confirm-clear">清空</button>',
        onOpen:(root) => {
          root.querySelector('#confirm-clear').addEventListener('click', () => {
            input.value = '';
            WR.state.drafts[prompt.id] = { text:'', updatedAt: Date.now() };
            WR.save();
            updateCount();
            WR.closeModal();
            WR.toast('草稿已清空', '', 'good', 'trash');
          });
        }
      });
    });
    modelToggle.addEventListener('click', () => {
      const show = model.style.display === 'none';
      model.style.display = show ? 'block' : 'none';
      modelToggle.innerHTML = show ? `${icon('close',12)} 隐藏范文` : `${icon('bookOpen',12)} 范文`;
      if (show) model.scrollIntoView({ behavior:'smooth', block:'nearest' });
    });
    WR.$('#submit-essay').addEventListener('click', () => {
      const value = input.value.trim();
      const words = countWords(value);
      if (words < 40){ WR.toast('还太短了', '至少写 40 个英文单词再提交，先把提纲展开。', 'bad', 'pen'); input.focus(); return; }
      if (words < 80){
        WR.modal({
          title:'确定提交吗？', sub:'EARLY SUBMISSION', narrow:true,
          body:`<p class="small muted">目前只有 <b class="gold">${words}</b> 词，低于 120 词目标。提前提交会得到更低的长度与任务分，但仍可以修改后再次提交。</p>`,
          foot:'<button class="btn" data-modal-close>继续写</button><button class="btn btn-primary" id="confirm-submit">仍然提交</button>',
          onOpen:(root) => root.querySelector('#confirm-submit').addEventListener('click', () => { WR.closeModal(); doSubmit(); })
        });
        return;
      }
      doSubmit();
    });
    const doSubmit = () => {
      const value = input.value.trim();
      const a = analyze(value, prompt);
      const prior = WR.state.submissions.writing.some(s => s.promptId === prompt.id);
      const scale = prior ? .55 : 1;
      const xp = Math.max(10, Math.round((25 + a.score * .75) * scale));
      const coins = Math.max(5, Math.round((8 + a.score / 9) * scale));
      const entry = {
        id:'w' + Date.now(), promptId:prompt.id, title:prompt.title, text:value,
        words:a.words, score:a.score, grade:a.grade.split(' · ')[0], at:Date.now(), xp, coins
      };
      WR.state.submissions.writing.push(entry);
      if (WR.state.submissions.writing.length > 200) WR.state.submissions.writing = WR.state.submissions.writing.slice(-200);
      WR.state.drafts[prompt.id] = { text:value, updatedAt:Date.now() };
      WR.ensureDaily();
      WR.recordActivity();
      WR.state.daily.writing = (WR.state.daily.writing || 0) + 1;
      WR.addXp(xp, { silent:true });
      WR.addCoins(coins, { silent:true });
      WR.save();
      WR.checkAchievements();
      WR.updateShell(WR.hashParam());
      clearTimer();
      analysisRoot.innerHTML = analysisHTML(prompt, a, entry, value);
      bindAnalysis(analysisRoot, prompt);
      WR.audio.victory();
      WR.toast('批改完成', `${a.score} 分 · +${xp} XP · +${coins} 金币${prior?'（重复提交奖励 55%）':''}`, 'achievement', 'pen');
      setTimeout(() => analysisRoot.scrollIntoView({ behavior:'smooth', block:'start' }), 120);
    };
    updateCount();
    if (subs.length){
      const last = subs[subs.length - 1];
      const a = analyze(last.text, prompt);
      analysisRoot.innerHTML = analysisHTML(prompt, a, last, last.text);
      bindAnalysis(analysisRoot, prompt);
    }
  }

  /* ================= ROUTER VIEW ================= */
  WR.views.writing = function(view, route){
    if (WR.examId !== 'cet4') { view.innerHTML = `<section class="panel exam-placeholder">${icon('pen',30)}<h2>写作/翻译练习</h2><p>雅思版写作与翻译练习即将上线，敬请期待</p></section>`; return; }
    const prompt = prompts().find(p => p.id === route.param);
    if (route.param && prompt) renderEssay(view, prompt);
    else renderList(view);
  };
})();
