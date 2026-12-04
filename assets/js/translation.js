/* ============================================================
   Translation forge: Chinese -> English drills + heuristic feedback
   ============================================================ */
(function(){
  const WR = window.WR;
  const { esc, icon, fmt, fmtDate, ring } = WR;
  WR.views = WR.views || {};

  let trFilter = 'all';
  let trLevel = 'all';

  const drills = () => window.TRANSLATION_DRILLS || [];
  const themes = () => [...new Set(drills().map(d => d.theme))];
  const STOP = new Set(['the','a','an','and','or','of','to','in','on','at','for','with','by','from','as','is','are','was','were','be','been','being','that','this','these','those','it','its','they','their','we','our','you','your','he','she','his','her','not','but','also','has','have','had','can','will','would','should','could','may','might','more','most','than','into','during','between','over','under','about','after','before','while','when','where','who','which','what','how']);
  const norm = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = (s) => norm(s).match(/[a-z]+(?:'[a-z]+)?/g) || [];
  const chineseChars = (s) => (String(s).match(/[\u4e00-\u9fa5]/g) || []).length;
  const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function hasStem(text, word){
    const w = norm(word);
    if (!w) return false;
    if (text.includes(w)) return true;
    const stem = w.replace(/(ing|ed|es|s)$/,'');
    if (stem.length >= 3 && text.includes(stem)) return true;
    return false;
  }
  function keyHit(text, key){
    const t = norm(text);
    const k = norm(key);
    if (!k) return false;
    if (t.includes(k)) return true;
    const words = k.split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
    if (!words.length) return t.includes(k);
    return words.every(w => hasStem(t, w));
  }
  function overlapRatio(ref, user){
    const refWords = [...new Set(tokens(ref).filter(w => w.length > 2 && !STOP.has(w)))];
    if (!refWords.length) return 0;
    const userText = norm(user);
    const hit = refWords.filter(w => hasStem(userText, w)).length;
    return hit / refWords.length;
  }
  function bestScore(drillId){
    const list = WR.state.submissions.translation.filter(s => s.drillId === drillId);
    return list.length ? Math.max(...list.map(s => s.score || 0)) : 0;
  }
  function gradeFor(score){
    if (score >= 90) return '优秀 · EXCELLENT';
    if (score >= 80) return '良好 · GOOD';
    if (score >= 70) return '合格 · PASS';
    if (score >= 60) return '边缘 · BORDERLINE';
    return '继续打磨 · KEEP GOING';
  }

  function analyze(drill, text){
    const clean = String(text || '').trim();
    const userWords = tokens(clean).length;
    const refWords = tokens(drill.ref).length;
    const keysHit = drill.keys.filter(k => keyHit(clean, k));
    const keysMiss = drill.keys.filter(k => !keyHit(clean, k));
    const keyRatio = drill.keys.length ? keysHit.length / drill.keys.length : 0;
    const overlap = overlapRatio(drill.ref, clean);
    const ratio = refWords ? userWords / refWords : 0;
    const zh = chineseChars(clean);
    const startsUpper = /^[A-Z]/.test(clean);
    const endsPunct = /[.!?]$/.test(clean);
    let mechanics = 0;
    if (zh === 0){
      mechanics = startsUpper && endsPunct ? 10 : (startsUpper || endsPunct ? 6 : 2);
    }
    const lengthScore = ratio >= .65 && ratio <= 1.4 ? 15 : ratio >= .45 && ratio <= 1.65 ? 10 : ratio >= .25 ? 5 : 1;
    const score = Math.max(0, Math.min(100, Math.round(keyRatio * 60 + lengthScore + overlap * 15 + mechanics)));
    const grade = gradeFor(score);
    const feedback = [];
    if (keysHit.length >= 4) feedback.push({ type:'good', text:`命中 ${keysHit.length}/${drill.keys.length} 个关键表达，核心信息基本到位。` });
    else feedback.push({ type:'warn', text:`只命中 ${keysHit.length}/${drill.keys.length} 个关键表达。优先补：${keysMiss.slice(0,3).map(esc).join('、')}。` });
    if (keysMiss.length) feedback.push({ type:'warn', text:`缺失表达：${keysMiss.map(esc).join('、')}。这些是阅卷时最容易加分的搭配。` });
    if (ratio < .55) feedback.push({ type:'warn', text:`译文只有 ${userWords} 词，参考译文约 ${refWords} 词。可能漏译了修饰或并列成分。` });
    else if (ratio > 1.55) feedback.push({ type:'warn', text:`译文 ${userWords} 词，明显长于参考译文。检查是否重复解释或逐字硬翻。` });
    else feedback.push({ type:'good', text:`长度比例合适（你的 ${userWords} 词 / 参考 ${refWords} 词），信息密度正常。` });
    if (overlap < .45) feedback.push({ type:'warn', text:`与参考译文的实词重合度 ${Math.round(overlap*100)}% 偏低。检查是否换了主语、漏了动词，或用了无法回译的表达。` });
    else if (overlap >= .7) feedback.push({ type:'good', text:`实词重合度 ${Math.round(overlap*100)}%，主要信息与参考译文一致。` });
    if (zh > 0) feedback.push({ type:'warn', text:`检测到 ${zh} 个中文字符。英语考试中不要混入中文，专有名词也要写英文。` });
    if (!startsUpper) feedback.push({ type:'warn', text:'首字母没有大写。每句话开头都要大写。' });
    if (!endsPunct) feedback.push({ type:'warn', text:'结尾缺少句号或问号。' });
    if (score >= 85) feedback.push({ type:'good', text:'整体已经是一份可提交的译文。最后检查时态、单复数和冠词。' });
    return {
      score, grade, keysHit, keysMiss, userWords, refWords, ratio, overlap,
      mechanics, lengthScore, keyRatio, feedback: feedback.slice(0, 8)
    };
  }

  function highlightRef(ref, misses){
    let safe = esc(ref || '');
    const terms = [...new Set(misses)].filter(Boolean).sort((a,b) => b.length - a.length);
    if (!terms.length) return safe;
    const re = new RegExp('(' + terms.map(escapeRe).join('|') + ')', 'gi');
    return safe.replace(re, m => `<mark>${m}</mark>`);
  }

  function keyListHTML(drill, a){
    return `<div class="key-list">${drill.keys.map(k => {
      const hit = a ? a.keysHit.includes(k) : false;
      return `<div class="key-item ${hit ? 'hit' : ''}"><span class="ki-mark">${hit ? '✓' : '·'}</span><div><em>${esc(k)}</em>${a ? `<div class="tiny dim">${hit ? '已覆盖' : '未覆盖 / 表达缺失'}</div>` : ''}</div></div>`;
    }).join('')}</div>`;
  }

  function sideHTML(drill, analysis, lastText){
    if (!analysis){
      return `<section class="panel score-panel">
        <div class="score-grade">WAITING</div>
        <div class="score-ring" style="color:var(--dim)">${icon('translate',42)}</div>
        <div class="small muted">提交后生成参考分</div>
        <div class="tiny dim" style="margin-top:6px">满分 100 · 60% 关键表达 + 15% 长度 + 15% 实词 + 10% 书写</div>
      </section>
      <section class="panel" style="padding:16px">
        <div class="row between"><h3 style="font-size:12px">关键表达</h3><span class="tag dim">${drill.keys.length} 条</span></div>
        <div class="small muted" style="line-height:1.7;margin-top:6px">提交后会逐条核对。先试着在译文里用上它们，不要逐字硬翻。</div>
        ${keyListHTML(drill, null)}
      </section>
      <section class="panel" style="padding:16px">
        <div class="row"><div class="thumb teal">${icon('bulb',20)}</div><div><b style="font-size:12px">中译英四步</b><div class="tiny dim">主干 → 时态 → 修饰 → 搭配</div></div></div>
        <ul class="ps-points" style="margin-top:12px">
          <li>先找主语和谓语，把中文长句拆成 1–2 个英文句子。</li>
          <li>确定时态：一般现在时、现在完成时还是过去时。</li>
          <li>把定语、状语放到正确位置，避免中文语序直搬。</li>
          <li>最后检查冠词、单复数、介词搭配和拼写。</li>
        </ul>
      </section>`;
    }
    const attempts = WR.state.submissions.translation.filter(s => s.drillId === drill.id).slice(-5).reverse();
    return `<section class="panel score-panel">
      <div class="score-grade">${esc(analysis.grade.split(' · ')[0])}</div>
      <div class="score-ring">${ring(analysis.score/100, analysis.score >= 80 ? '#4ee1c1' : analysis.score >= 60 ? '#ffce5c' : '#ff6b6b', 132, 8)}<div style="position:relative;z-index:2"><div class="score-num">${analysis.score}</div><div class="score-sub">HEURISTIC</div></div></div>
      <div class="small muted">关键表达 ${analysis.keysHit.length}/${drill.keys.length} · 实词重合 ${Math.round(analysis.overlap*100)}%</div>
      <div class="tiny dim" style="margin-top:5px">本地启发式参考，不代表官方评分</div>
    </section>
    <section class="panel" style="padding:16px">
      <div class="row between"><h3 style="font-size:12px">关键表达核对</h3><span class="tag ${analysis.keysMiss.length ? 'coral' : 'teal'}">${analysis.keysHit.length}/${drill.keys.length}</span></div>
      ${keyListHTML(drill, analysis)}
    </section>
    <section class="ref-box">
      <h4>REFERENCE · 参考译文</h4>
      <p>${highlightRef(drill.ref, analysis.keysMiss)}</p>
      <div class="ref-note">${drill.notes.map(n => `· ${esc(n)}`).join('<br>')}</div>
    </section>
    <section class="diff-box">
      <div class="tiny mono dim" style="margin-bottom:5px">YOUR VERSION · 你的译文</div>
      <div>${esc(lastText || '').replace(/\n/g, '<br>')}</div>
      ${analysis.keysMiss.length ? `<div style="margin-top:10px;font-family:var(--font-cn);color:var(--dim);font-size:13px">缺失表达：${analysis.keysMiss.map(k => `<mark>${esc(k)}</mark>`).join(' ')}</div>` : `<div style="margin-top:10px;color:var(--teal);font-family:var(--font-cn);font-size:13px">关键表达已全部覆盖。</div>`}
    </section>
    ${attempts.length ? `<section class="panel" style="padding:16px"><div class="row between"><h3 style="font-size:12px">历史提交</h3><span class="tag dim">${attempts.length}</span></div><div class="attempt-list">${attempts.map(s => `<div class="attempt-row"><span>${fmtDate(s.at)}</span><span>${s.score} 分</span><span style="margin-left:auto">${esc(s.grade || '')}</span></div>`).join('')}</div></section>` : ''}`;
  }

  function analysisBoxHTML(drill, a){
    return `<section class="panel analysis-box">
      <div class="analysis-head"><div class="thumb teal">${icon('target',22)}</div><div><h3>表达检查</h3><div class="tiny dim">可计算特征的本地反馈</div></div><div class="score-badge"><b>${a.score}</b><span>/ 100</span></div></div>
      <div class="feedback-list">${a.feedback.map(f => `<div class="feedback-item ${f.type || ''}">${esc(f.text)}</div>`).join('')}</div>
      <div class="divider"></div>
      <div class="row between"><span class="tiny dim">缺失表达已在上方参考译文中标红</span><span class="mono tiny dim">${a.userWords} words</span></div>
    </section>`;
  }

  /* ================= LIST ================= */
  function renderList(view){
    const all = drills();
    let list = all;
    if (trFilter !== 'all') list = list.filter(d => d.theme === trFilter);
    if (trLevel !== 'all') list = list.filter(d => d.difficulty === Number(trLevel));
    const subs = WR.state.submissions.translation;
    const avg = subs.length ? Math.round(subs.reduce((n,s) => n + (s.score||0), 0) / subs.length) : 0;
    const draftCount = Object.keys(WR.state.drafts || {}).filter(k => k.startsWith('tr:') && WR.state.drafts[k] && (WR.state.drafts[k].text || '')).length;
    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">TRANSLATION FORGE · 18 DRILLS</div>
          <h1 class="page-title">翻译熔炉</h1>
          <p class="page-desc">中译英专项训练。先自己翻，再对照参考译文、关键表达和缺失提示。分数是本地启发式参考，不是官方成绩。</p>
        </div>
        <div class="head-actions">
          <span class="chip gold">${icon('translate',14)} 已提交 ${subs.length}</span>
          <span class="chip teal">${icon('target',14)} 平均 ${avg || '—'}</span>
          <span class="chip">${icon('save',14)} 草稿 ${draftCount}</span>
        </div>
      </div>
      <div class="prompt-filters">
        <button class="filter-chip ${trFilter==='all'?'active':''}" data-tr-theme="all">全部 ${all.length}</button>
        ${themes().map(t => `<button class="filter-chip ${trFilter===t?'active':''}" data-tr-theme="${esc(t)}">${esc(t)}</button>`).join('')}
        <span class="spacer"></span>
        <button class="filter-chip ${trLevel==='all'?'active':''}" data-tr-level="all">全部难度</button>
        <button class="filter-chip ${trLevel==='1'?'active':''}" data-tr-level="1">基础</button>
        <button class="filter-chip ${trLevel==='2'?'active':''}" data-tr-level="2">进阶</button>
      </div>
      <div class="drill-grid">${list.map(d => {
        const best = bestScore(d.id);
        const done = subs.some(s => s.drillId === d.id);
        const draft = WR.state.drafts['tr:' + d.id];
        return `<a class="drill-card" href="#/translation/${d.id}">
          <div class="dc-theme">${esc(d.theme)} · ${'★'.repeat(d.difficulty)}${'☆'.repeat(2-d.difficulty)}</div>
          <h3>${esc(d.title)}</h3>
          <p>${esc(d.cn)}</p>
          <div class="dc-meta"><span>${d.keys.length} 关键表达</span><span>·</span><span>${done ? '已练习' : draft && draft.text ? '有草稿' : '未开始'}</span>${best ? `<span class="dc-best">BEST ${best}</span>` : ''}</div>
        </a>`;
      }).join('')}</div>
      ${subs.length ? `<div class="section-head"><h2>最近提交</h2><div class="sh-line"></div><span class="sh-note">RECENT TRANSLATIONS</span></div>
        <section class="panel" style="padding:8px 14px">${subs.slice(-6).reverse().map(s => `<div class="stage-row"><span class="sr-no">${fmtDate(s.at)}</span><span class="sr-name">${esc(s.title)}</span><span class="sr-type">${s.userWords || '—'} words</span><span class="mono gold">${s.score}</span><a class="btn btn-small btn-ghost" href="#/translation/${s.drillId}">复盘</a></div>`).join('')}</section>` : ''}
      <div class="section-head"><h2>翻译策略</h2><div class="sh-line"></div><span class="sh-note">BEFORE YOU START</span></div>
      <div class="grid grid-2">
        <section class="panel template-card">
          <h3>中译英四步法</h3>
          <ul class="ps-points">
            <li><b>找主干：</b>谁 + 做什么 + 对谁。先写主谓宾，再加时间、地点、原因。</li>
            <li><b>定时态：</b>注意“已经、正在、将、过去常常”等信号词。</li>
            <li><b>补修饰：</b>中文的定语常在前，英文常用介词短语、从句或分词后置。</li>
            <li><b>查搭配：</b>动词 + 介词、名词 + 介词、冠词与单复数，最后统一检查。</li>
          </ul>
        </section>
        <section class="panel template-card">
          <h3>常见失分点</h3>
          <ul class="ps-points">
            <li>逐字直译中文语序，导致英文句子没有明确主语。</li>
            <li>“有”一律用 there is / have，忽略具体语境。</li>
            <li>并列成分不平行，时态前后不一致。</li>
            <li>数字、年份、专有名词拼写不统一。</li>
            <li>标点使用中文全角，或句末忘记标点。</li>
          </ul>
        </section>
      </div>`;
    view.querySelectorAll('[data-tr-theme]').forEach(btn => btn.addEventListener('click', () => { trFilter = btn.dataset.trTheme; renderList(view); }));
    view.querySelectorAll('[data-tr-level]').forEach(btn => btn.addEventListener('click', () => { trLevel = btn.dataset.trLevel; renderList(view); }));
  }

  /* ================= DETAIL ================= */
  function renderDrill(view, drill){
    const draftKey = 'tr:' + drill.id;
    const draft = WR.state.drafts[draftKey];
    const text = draft && typeof draft === 'object' ? (draft.text || '') : (typeof draft === 'string' ? draft : '');
    const subs = WR.state.submissions.translation.filter(s => s.drillId === drill.id);
    let lastAnalysis = null;
    let lastText = '';
    if (subs.length){
      const last = subs[subs.length - 1];
      lastAnalysis = analyze(drill, last.text || '');
      lastText = last.text || '';
    }

    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">TRANSLATION · ${esc(drill.theme)} · ${'★'.repeat(drill.difficulty)}${'☆'.repeat(2-drill.difficulty)}</div>
          <h1 class="page-title" style="font-size:clamp(24px,2.6vw,32px)">${esc(drill.title)}</h1>
          <p class="page-desc">把下面的中文段落译成英文。先独立完成，再提交查看关键表达覆盖与参考译文。</p>
        </div>
        <div class="head-actions"><a class="btn" href="#/translation">${icon('arrowLeft',14)} 返回题库</a><span class="chip gold">${icon('translate',14)} ${subs.length} 次提交</span></div>
      </div>
      <div class="drill-layout">
        <div class="drill-main">
          <section class="panel drill-prompt">
            <div class="dp-theme">CHINESE SOURCE · ${esc(drill.theme)}</div>
            <h2>${esc(drill.title)}</h2>
            <div class="drill-cn">${esc(drill.cn)}</div>
          </section>
          <section class="panel" style="padding:14px">
            <div class="row between"><span class="mono tiny dim">YOUR TRANSLATION</span><span class="mono tiny" id="tr-count">0 words</span></div>
            <div class="drill-input-wrap"><textarea class="textarea drill-input" id="tr-input" spellcheck="true" placeholder="Type your English translation here...">${esc(text)}</textarea></div>
            <div class="drill-toolbar">
              <span class="hint">先抓主干，再补修饰 · 草稿自动保存</span>
              <span class="tiny dim" id="tr-save-state"></span>
              <button class="btn btn-small" id="tr-save">${icon('save',12)} 保存草稿</button>
              <button class="btn btn-small btn-ghost" id="tr-clear">${icon('trash',12)} 清空</button>
              <button class="btn btn-primary" id="tr-submit">${icon('translate',14)} 提交评分</button>
            </div>
          </section>
          <div id="tr-analysis">${lastAnalysis ? analysisBoxHTML(drill, lastAnalysis) : ''}</div>
        </div>
        <aside class="drill-side" id="translation-side">${sideHTML(drill, lastAnalysis, lastText)}</aside>
      </div>`;

    const input = WR.$('#tr-input');
    const countEl = WR.$('#tr-count');
    const saveState = WR.$('#tr-save-state');
    const side = WR.$('#translation-side');
    const analysisRoot = WR.$('#tr-analysis');
    let saveTimer;

    const updateCount = () => {
      const n = tokens(input.value).length;
      countEl.textContent = `${n} words`;
      countEl.className = 'mono tiny ' + (n ? 'teal' : 'dim');
    };
    const saveDraft = (silent=false) => {
      WR.state.drafts[draftKey] = { text:input.value, updatedAt:Date.now() };
      WR.save();
      const d = new Date();
      saveState.textContent = `已保存 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
      if (!silent) WR.toast('草稿已保存', '保存在本机浏览器里', 'good', 'save');
    };
    const rerenderSide = (a, tx) => {
      side.innerHTML = sideHTML(drill, a, tx);
    };
    input.addEventListener('input', () => {
      updateCount();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveDraft(true), 650);
    });
    WR.$('#tr-save').addEventListener('click', () => saveDraft(false));
    WR.$('#tr-clear').addEventListener('click', () => {
      WR.modal({
        title:'清空这条草稿？', sub:'DRAFT', narrow:true,
        body:'<p class="small muted">当前译文会从编辑器里移除。已提交的记录不会删除。</p>',
        foot:'<button class="btn" data-modal-close>取消</button><button class="btn btn-danger" id="confirm-tr-clear">清空</button>',
        onOpen:(root) => root.querySelector('#confirm-tr-clear').addEventListener('click', () => {
          input.value = '';
          WR.state.drafts[draftKey] = { text:'', updatedAt:Date.now() };
          WR.save();
          updateCount();
          WR.closeModal();
          WR.toast('草稿已清空', '', 'good', 'trash');
        })
      });
    });
    WR.$('#tr-submit').addEventListener('click', () => {
      const value = input.value.trim();
      if (tokens(value).length < 5){ WR.toast('太短了', '至少写 5 个英文单词再提交。', 'bad', 'translate'); input.focus(); return; }
      const a = analyze(drill, value);
      const prior = WR.state.submissions.translation.some(s => s.drillId === drill.id);
      const scale = prior ? .55 : 1;
      const xp = Math.max(10, Math.round((22 + a.score * .7) * scale));
      const coins = Math.max(5, Math.round((8 + a.score / 10) * scale));
      const entry = {
        id:'t' + Date.now(), drillId:drill.id, title:drill.title, text:value,
        score:a.score, grade:a.grade.split(' · ')[0], at:Date.now(),
        xp, coins, userWords:a.userWords, keysHit:a.keysHit.length, keysMiss:a.keysMiss
      };
      WR.state.submissions.translation.push(entry);
      if (WR.state.submissions.translation.length > 200) WR.state.submissions.translation = WR.state.submissions.translation.slice(-200);
      WR.state.drafts[draftKey] = { text:value, updatedAt:Date.now() };
      WR.ensureDaily();
      WR.recordActivity();
      WR.state.daily.translation = (WR.state.daily.translation || 0) + 1;
      WR.addXp(xp, { silent:true });
      WR.addCoins(coins, { silent:true });
      WR.save();
      WR.checkAchievements();
      WR.updateShell(WR.hashParam());
      analysisRoot.innerHTML = analysisBoxHTML(drill, a);
      rerenderSide(a, value);
      WR.audio.victory();
      WR.toast('评分完成', `${a.score} 分 · 命中 ${a.keysHit.length}/${drill.keys.length} 个表达 · +${xp} XP · +${coins} 金币${prior?'（重复提交奖励 55%）':''}`, 'achievement', 'translate');
      setTimeout(() => side.scrollIntoView({ behavior:'smooth', block:'start' }), 100);
    });
    updateCount();
    if (lastAnalysis) setTimeout(() => analysisRoot.scrollIntoView({ behavior:'smooth', block:'nearest' }), 100);
  }

  /* ================= ROUTER VIEW ================= */
  WR.views.translation = function(view, route){
    if (WR.examId !== 'cet4') { view.innerHTML = `<section class="panel exam-placeholder">${icon('translate',30)}<h2>写作/翻译练习</h2><p>雅思版写作与翻译练习即将上线，敬请期待</p></section>`; return; }
    const drill = drills().find(d => d.id === route.param);
    if (route.param && drill) renderDrill(view, drill);
    else renderList(view);
  };
})();
