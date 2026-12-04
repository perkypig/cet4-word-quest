/* ============================================================
   Views: home / map / codex / stats / settings
   ============================================================ */
(function(){
  const WR = window.WR;
  const { esc, icon, fmt, clamp, ring, fmtDate, dayKey, addDaysKey } = WR;
  WR.views = WR.views || {};

  const MODE_ICON = { standard:'sword', speed:'zap', spell:'pen', listen:'volume', mixed:'dice', boss:'skull' };
  const MODE_DESC = {
    standard:'标准战 · 选择题为主', speed:'极速战 · 每题 9 秒', spell:'拼写战 · 手动输入单词',
    listen:'听音战 · 听发音选词义', mixed:'混战 · 四种题型随机', boss:'BOSS 战 · 16 题高压连战'
  };

  function accuracyText(){
    const p = WR.state.player;
    if (!p.totalAnswered) return '—';
    return Math.round((p.totalCorrect / p.totalAnswered) * 100) + '%';
  }
  function greeting(){
    const h = new Date().getHours();
    if (h < 5) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 19) return '下午好';
    return '晚上好';
  }
  function weekdayCN(key){
    const [y,m,d] = key.split('-').map(Number);
    return ['日','一','二','三','四','五','六'][new Date(y,m-1,d).getDay()];
  }
  function recentHistory(n=7){
    const out = [];
    for (let i=n-1;i>=0;i--){
      const key = addDaysKey(dayKey(), -i);
      const h = WR.state.history.find(x => x.date === key);
      out.push({ date:key, xp:h?.xp||0, correct:h?.correct||0, answered:h?.answered||0 });
    }
    return out;
  }
  function streakStrip(){
    const days = recentHistory(7);
    return days.map(d => {
      const on = d.xp > 0 || d.answered > 0;
      return `<div class="streak-day ${on?'on':''}" title="${d.date} · ${d.xp} XP"><span>${weekdayCN(d.date)}</span><i></i></div>`;
    }).join('');
  }
  function questHTML(){
    const qs = WR.QUESTS;
    return qs.map(q => {
      const v = WR.questProgress(q);
      const done = v >= q.target;
      const claimed = WR.questClaimed(q);
      const pct = Math.round((v/q.target)*100);
      let action;
      if (claimed) action = `<span class="tag dim">已领取</span>`;
      else if (done) action = `<button class="btn btn-small btn-primary" onclick="WR.claimQuest('${q.id}')">领取</button>`;
      else action = `<span class="mono tiny dim">${v}/${q.target}</span>`;
      return `<div class="quest-item ${claimed?'done':''}">
        <div class="quest-ico">${icon(q.icon, 15)}</div>
        <div class="quest-copy">
          <b>${q.name}</b><span>${q.desc}</span>
          <div class="bar thin" style="margin-top:6px"><i style="width:${pct}%"></i></div>
        </div>
        <div class="quest-bar" style="display:flex;justify-content:flex-end">${action}</div>
      </div>`;
    }).join('');
  }
  function quickCards(){
    const due = WR.dueWords().length;
    const wrong = Object.keys(WR.state.words).filter(k => (WR.state.words[k].bad||0) > 0 && (WR.state.words[k].box||0) < 5).length;
    const cards = [
      { href:'#/battle/quick-speed', icon:'zap', cls:'', title:'极速 60 秒', desc:'60 秒内答尽可能多的题，连击越高，伤害越夸张。', meta:['60 秒', '连击加成'] },
      { href:'#/battle/quick-listen', icon:'volume', cls:'teal', title:'听音辨识', desc:'只靠发音和音标选出正确词义，训练耳朵的记忆。', meta:['10 题', '发音播放'] },
      { href:'#/battle/quick-spell', icon:'pen', cls:'violet', title:'拼写远征', desc:'看中文与音标，把单词完整拼出来。错一个字母都不行。', meta:['10 题', '手动输入'] },
      { href:'#/battle/review', icon:'refresh', cls:'teal', title:'今日复习', desc: due ? `按遗忘曲线排好的 ${due} 个到期词，先清掉它们。` : '暂无到期词，也可以让系统抽一批新词热身。', meta:[due ? `${due} 个到期` : '暂无到期', 'SRS 排序'] },
      { href:'#/battle/wrong', icon:'broom', cls:'', title:'错词净化', desc: wrong ? `把 ${wrong} 个曾经答错的词重新打一遍，直到它们不敢再出现。` : '错词本很干净，保持住。', meta:[wrong ? `${wrong} 个错词` : '干净', '针对性复习'] }
    ];
    return cards.map(c => `<a class="quick-card" href="${c.href}">
      <div class="qc-icon ${c.cls}">${icon(c.icon, 18)}</div>
      <b>${c.title}</b>
      <span>${c.desc}</span>
      <div class="qc-meta"><span>${c.meta[0]}</span><span class="dot"></span><span>${c.meta[1]}</span></div>
    </a>`).join('');
  }
  function recentAchievements(){
    const list = WR.ACHIEVEMENTS.filter(a => WR.state.achievements[a.id]).slice(-4).reverse();
    if (!list.length){
      return WR.ACHIEVEMENTS.slice(0,4).map(a => `<div class="ra locked" title="${esc(a.name)}">${icon(a.icon, 16)}</div>`).join('');
    }
    return list.map(a => `<div class="ra" title="${esc(a.name)} · ${esc(a.desc)}">${icon(a.icon, 16)}</div>`).join('');
  }

  /* ================= HOME ================= */
  WR.views.home = function(view){
    const p = WR.state.player;
    const next = WR.nextStage();
    const z = WR.zoneById(next.zoneId);
    const due = WR.dueWords().length;
    const mastered = WR.masteredCount();
    const allClear = WR.STAGES.every(s => WR.isStageCleared(s.id));
    const dailyDone = WR.QUESTS.filter(q => WR.questDone(q)).length;
    const dailyPct = Math.round((dailyDone / WR.QUESTS.length) * 100);
    const quote = (window.QUOTES || ['开始今天的远征。'])[Math.abs(dayKey().split('-').join('') * 1) % (window.QUOTES || ['开始今天的远征。']).length];
    const dueColor = due > 0 ? '#ff6b6b' : '#4ee1c1';
    const duePct = due > 0 ? Math.min(1, due / 20) : 1;
    const examPills = Object.keys(WR.EXAMS).map(id => {
      const exam = WR.EXAMS[id];
      const wordsArr = window[exam.wordsVar] || [];
      const count = wordsArr.reduce((n, r) => n + (r[10] ? 1 : 0), 0);
      return `<button class="exam-pill ${WR.examId === id ? 'active' : ''}" data-exam="${esc(id)}" ${WR.examId === id ? 'aria-current="true"' : ''}><b>${esc(exam.label)}</b><span>${fmt(count)} 词</span></button>`;
    }).join('');
    const heroCta = allClear
      ? `<a class="btn btn-primary btn-large" href="#/battle/quick-speed">${icon('sword',16)} 全境已通关 · 自由战斗</a>`
      : `<a class="btn btn-primary btn-large" href="#/battle/${next.id}">${icon('sword',16)} 继续远征 · ${esc(z.name)} ${next.no}</a>`;
    const heroSecondary = due > 0
      ? `<a class="btn btn-teal" href="#/battle/review">${icon('refresh',16)} 今日复习 ${due}</a>`
      : `<a class="btn" href="#/map">${icon('map',16)} 查看远征地图</a>`;

    view.innerHTML = `
      <section class="hero panel corner">
        <div class="hero-copy">
          <div class="eyebrow">DAILY QUEST · ${dayKey()} · ${greeting()}，${esc(p.name || '旅人')}</div>
          <h1 class="hero-title">把 ${esc(WR.exam.label)} 词汇<br><em>打成一场 RPG</em></h1>
          <p class="hero-desc">${esc(quote)}<br>${esc(WR.exam.label)}词汇闯关 + 遗忘曲线复习${WR.examId === 'cet4' ? ' + 写作与翻译训练' : ''}，全部离线可玩。</p>
          <div class="exam-switcher" aria-label="选择考试">${examPills}</div>
          <div class="hero-actions">${heroCta}${heroSecondary}</div>
          <div class="hero-meta">
            <div class="hm"><b>${fmt(WR.WORD_TOTAL)}</b><span>${esc(WR.exam.label)} 词库</span></div>
            <div class="hm"><b>${fmt(mastered)}</b><span>已掌握</span></div>
            <div class="hm"><b>${p.streak}</b><span>连续天数</span></div>
            <div class="hm"><b>${accuracyText()}</b><span>累计正确率</span></div>
          </div>
        </div>
        <div class="hero-art">
          <div class="ring"></div><div class="ring r2"></div>
          <div class="hero-speech">${due > 0 ? `有 ${due} 个词在喊你复习。` : '今天的复习清空了，漂亮。'}</div>
          <div class="hero-orbit-badge b1">${icon('flame',13)} ${p.streak} DAY STREAK</div>
          <div class="hero-orbit-badge b2">${icon('star',13)} LV ${p.level} · ${WR.rankName(p.level)}</div>
          <div class="mascot-wrap"><svg viewBox="0 0 120 140"><use href="#mascot"/></svg></div>
        </div>
      </section>

      <div class="home-grid">
        <div class="home-main">
          <section class="daily panel">
            <div class="daily-head">
              <h2>今日任务</h2>
              <span class="tag gold">${dailyDone}/${WR.QUESTS.length} 完成</span>
              <span class="daily-date">${dayKey()} · ${weekdayCN(dayKey()) === '日' ? 'SUN' : 'DAY'}</span>
            </div>
            <div class="daily-progress">
              <div class="daily-ring">
                ${ring(dailyDone / WR.QUESTS.length, '#ffce5c', 64, 5)}
                <div><div class="dr-num">${dailyDone}/4</div><div class="dr-sub">QUESTS</div></div>
              </div>
              <div class="daily-copy">
                <b>${dailyDone === 4 ? '今日任务全部完成' : '完成 4 个任务，领取补给'}</b>
                <p>今日已获得 ${WR.state.daily.xp} XP · 正确 ${WR.state.daily.correct} 题</p>
                <div class="bar thin"><i style="width:${dailyPct}%"></i></div>
              </div>
              <div class="daily-reward"><div class="dr-xp">${WR.state.daily.xp}</div><span>XP TODAY</span></div>
            </div>
            <div class="quest-list">${questHTML()}</div>
          </section>

          <section>
            <div class="section-head"><h2>快速开战</h2><div class="sh-line"></div><span class="sh-note">NO STAMINA · JUST GO</span></div>
            <div class="quick-grid">${quickCards()}</div>
          </section>

          <section class="panel corner continue-card">
            <div class="continue-copy">
              <div class="eyebrow">${allClear ? 'ALL CLEAR' : 'CONTINUE'}</div>
              <h3>${allClear ? '词境已被你打通' : `${esc(z.name)} · ${esc(next.name)}`}</h3>
              <p>${allClear ? '所有区域 Boss 都已击败。接下来是自由战斗、复习和写作翻译。' : `${esc(MODE_DESC[next.mode])} · ${next.words.length} 个词 · 当前 ${WR.zoneProgress(z.id).cleared}/6 关`}</p>
              <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap">
                ${[1,2,3].map(n => `<span style="color:${WR.stageStars(next.id)>=n?'var(--gold)':'#33496a'}">${icon('star',15)}</span>`).join('')}
                <span class="tiny dim mono" style="margin-left:6px">BEST ${WR.stageStars(next.id)}/3</span>
              </div>
              <a class="btn btn-primary" href="#/battle/${allClear ? 'quick-speed' : next.id}">${icon('play',15)} ${allClear ? '自由战斗' : '进入战斗'}</a>
            </div>
            <div class="continue-art">
              <div class="mini-monster">${WR.monsterSVG(z.monster)}</div>
            </div>
          </section>
        </div>

        <aside class="home-side">
          <section class="due-card panel">
            <div class="eyebrow">SRS REVIEW</div>
            <div class="due-ring">
              ${ring(duePct, dueColor, 112, 7)}
              <div><div class="due-num">${due}</div><div class="due-label">DUE WORDS</div></div>
            </div>
            <h3>${due > 0 ? '记忆正在流失' : '今天没有到期词'}</h3>
            <p>${due > 0 ? '按遗忘曲线，这些词现在复习效果最好。' : '可以去打新词，或者提前复习。'}</p>
            <a class="btn ${due > 0 ? 'btn-teal' : ''} btn-block" href="#/battle/review">${icon(due > 0 ? 'refresh' : 'sword', 15)} ${due > 0 ? '开始复习' : '打一场新词'}</a>
            <div class="streak-strip">${streakStrip()}</div>
            <div class="mini-stats">
              <div class="mini-stat"><b>${fmt(mastered)}</b><span>已掌握</span></div>
              <div class="mini-stat"><b>${accuracyText()}</b><span>正确率</span></div>
              <div class="mini-stat"><b>${WR.totalStars()}</b><span>总星数</span></div>
              <div class="mini-stat"><b>${WR.achievementCount()}</b><span>成就</span></div>
            </div>
          </section>

          <section class="panel shop-mini">
            <div class="row between"><h3>补给站</h3><span class="mono tiny gold">${fmt(p.coins)} 金币</span></div>
            <div class="shop-row"><div class="si">${icon('bulb',14)}</div><div><b>提示卷轴</b><span>排除错误选项 / 揭示字母</span></div><span class="price">30</span></div>
            <div class="shop-row"><div class="si">${icon('snow',14)}</div><div><b>时间冻结</b><span>暂停倒计时 6 秒</span></div><span class="price">45</span></div>
            <div class="shop-row"><div class="si">${icon('potion',14)}</div><div><b>词灵药水</b><span>恢复 30 HP</span></div><span class="price">60</span></div>
            <button class="btn btn-small btn-block" onclick="WR.openShop()">${icon('shop',14)} 打开补给站</button>
          </section>

          <section class="panel">
            <div class="row between" style="padding:13px 14px 0"><h3 style="font-size:13px">最近成就</h3><a class="tiny mono teal" href="#/stats">全部</a></div>
            <div class="recent-ach">${recentAchievements()}</div>
          </section>
        </aside>
      </div>`;
    view.querySelectorAll('[data-exam]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.exam;
      if (id === WR.examId) return;
      const key = 'wordrealm.save.v1.' + id;
      let hasProgress = false;
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        hasProgress = !!(saved && saved.progress && Object.keys(saved.progress).length);
      } catch(e){}
      if (hasProgress && !confirm('切换到 ' + WR.EXAMS[id].label + '？各考试进度分开保存，确认后开始新进度')) return;
      WR.switchExam(id);
    }));
  };

  /* ================= MAP ================= */
  WR.views.map = function(view, route){
    let zoneId = Number(route.param);
    if (!zoneId || !WR.zoneById(zoneId)) zoneId = WR.nextStage().zoneId;
    if (!WR.isZoneUnlocked(zoneId)) zoneId = WR.nextStage().zoneId;
    const zone = WR.zoneById(zoneId);
    const zp = WR.zoneProgress(zoneId);
    const stages = WR.STAGES.filter(s => s.zoneId === zoneId);
    const current = WR.nextStage();
    const styleVars = `--zone-color:${zone.color};--zone-glow:${zone.glow}`;

    const rail = WR.ZONES.map(z => {
      const unlocked = WR.isZoneUnlocked(z.id);
      const active = z.id === zoneId;
      return `<a class="zone-tab ${active?'active':''} ${unlocked?'':'locked'}" ${unlocked?`href="#/map/${z.id}"`:'aria-disabled="true"'} title="${unlocked?esc(z.name):'先通关上一区域'}">
        <span class="zt-num">0${z.id}</span><span>${esc(z.name)}</span>${unlocked?'':icon('lock',12)}
      </a>`;
    }).join('');

    const nodes = stages.map(s => {
      const unlocked = WR.isStageUnlocked(s);
      const cleared = WR.isStageCleared(s.id);
      const isCurrent = current && current.id === s.id && unlocked && !cleared;
      const stars = WR.stageStars(s.id);
      const inner = `
        <button class="node-btn" ${unlocked?`onclick="WR.openStageBrief('${s.id}')"`:'disabled aria-disabled="true"'}>
          <span class="node-num">${String(s.no).padStart(2,'0')}</span>
          <span class="node-ico">${icon(s.isBoss?'skull':MODE_ICON[s.mode],12)}</span>
        </button>
        <div class="node-label"><b>${esc(s.name)}</b><span>${s.isBoss?'BOSS':MODE_DESC[s.mode].split(' · ')[0]}</span>
          <div class="node-stars">${[1,2,3].map(n => `${icon('star',11,n<=stars?'on':'')}`).join('')}</div>
        </div>`;
      return `<div class="stage-node ${s.isBoss?'boss':''} ${cleared?'cleared':''} ${isCurrent?'current':''} ${unlocked?'':'locked'}">
        ${inner}
      </div>`;
    }).join('');

    const ledger = stages.map(s => {
      const unlocked = WR.isStageUnlocked(s);
      const cleared = WR.isStageCleared(s.id);
      const stars = WR.stageStars(s.id);
      return `<div class="stage-row ${unlocked?'':'locked'}">
        <span class="sr-no">${String(s.no).padStart(2,'0')}</span>
        <span class="sr-name">${esc(s.name)} ${s.isBoss?'<span class="tag coral" style="margin-left:5px">BOSS</span>':''}</span>
        <span class="sr-type">${s.modeLabel}</span>
        <span class="sr-stars">${[1,2,3].map(n => `${icon('star',13,n<=stars?'on':'')}`).join('')}</span>
        <span style="width:70px;text-align:right">${unlocked?`<button class="btn btn-small ${cleared?'btn-ghost':'btn-primary'}" onclick="WR.openStageBrief('${s.id}')">${cleared?'再战':'挑战'}</button>`:`<span class="tiny dim mono">${icon('lock',11)}</span>`}</span>
      </div>`;
    }).join('');

    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">CAMPAIGN · 8 ZONES · 48 STAGES</div>
          <h1 class="page-title">远征地图</h1>
          <p class="page-desc">从晨曦营地到终焉王座。每个区域 6 关，最后一关是 Boss。通关上一关才会解锁下一关，但词库和复习永远开放。</p>
        </div>
        <div class="head-actions">
          <span class="chip gold">${icon('star',14)} ${WR.totalStars()} / 144 星</span>
          <span class="chip teal">${icon('flag',14)} ${WR.bossClearedCount()} / 8 BOSS</span>
        </div>
      </div>
      <div class="zone-rail-wrap">
        <button class="rail-arrow" type="button" data-dir="-1" title="上一组营地">${icon('chevronLeft',14)}</button>
        <div class="zone-rail" id="zone-rail">${rail}</div>
        <button class="rail-arrow" type="button" data-dir="1" title="下一组营地">${icon('chevronRight',14)}</button>
      </div>
      <section class="zone-hero panel corner" style="${styleVars}">
        <div class="zone-banner">
          <div class="zone-kicker">ZONE 0${zone.id} · TIER ${zone.tier} · ${zone.en}</div>
          <h2 class="zone-title">${esc(zone.name)}</h2>
          <p class="zone-desc">${esc(zone.desc)}</p>
          <div class="zone-meta">
            <div class="zm">${icon('flag',13)} 进度 <b>${zp.cleared}/${zp.total}</b></div>
            <div class="zm">${icon('star',13)} 星数 <b>${zp.stars}/${zp.maxStars}</b></div>
            <div class="zm">${icon('skull',13)} BOSS <b>${zp.clearedBoss?'已击败':'未挑战'}</b></div>
            <div class="zm">${icon('book',13)} 词池 <b>${WR.zoneWords(zone.id).length}</b></div>
          </div>
        </div>
        <div class="zone-art">
          <div class="zone-aura"></div>
          <div class="zone-monster">${WR.monsterSVG(zone.monster)}</div>
        </div>
      </section>
      <section class="panel" style="padding:8px 12px">
        <div class="row between" style="padding:8px 4px 0"><h3 style="font-size:13px">关卡路线</h3><span class="mono tiny dim">Boss：${esc(zone.bossName)}</span></div>
        <div class="stage-path">${nodes}</div>
      </section>
      <div class="section-head"><h2>关卡清单</h2><div class="sh-line"></div><span class="sh-note">CLICK TO START</span></div>
      <section class="panel stage-ledger">${ledger}</section>`;

    /* 营地轨道：隐藏原生滚动条，两侧箭头按钮滚动 */
    const railEl = WR.$('#zone-rail', view);
    if (railEl){
      const arrows = view.querySelectorAll('.rail-arrow');
      arrows.forEach(b => b.addEventListener('click', () => {
        railEl.scrollBy({ left: Number(b.dataset.dir) * railEl.clientWidth * 0.8, behavior: 'smooth' });
      }));
      const act = railEl.querySelector('.zone-tab.active');
      if (act && act.offsetLeft > 8){
        railEl.scrollTo({ left: act.offsetLeft - (railEl.clientWidth - act.clientWidth) / 2, behavior: 'auto' });
      }
    }
  };

  /* ================= CODEX ================= */
  const codex = { q:'', filter:'all', tier:'all', sort:'rank', limit:100 };
  function codexFiltered(){
    let list = WR.WORDS.slice();
    if (codex.q){
      const q = codex.q.toLowerCase();
      list = list.filter(w => w.w.toLowerCase().includes(q) || (w.meaning||'').toLowerCase().includes(q) || (w.short||'').toLowerCase().includes(q));
    }
    if (codex.tier !== 'all') list = list.filter(w => w.tier === Number(codex.tier));
    if (!list.length) return list;
    const state = WR.state;
    const filter = codex.filter;
    if (filter !== 'all') {
      list = list.filter(w => {
        const s = state.words[w.w.toLowerCase()];
        if (filter === 'new') return !s || !s.seen;
        if (filter === 'learning') return s && s.seen > 0 && (s.box||0) < 5;
        if (filter === 'mastered') return s && (s.box||0) >= 5;
        if (filter === 'due') return s && s.seen > 0 && s.due <= Date.now();
        if (filter === 'fav') return s && s.fav;
        if (filter === 'wrong') return s && (s.bad||0) > 0;
        return true;
      });
    }
    if (codex.sort === 'alpha') list.sort((a,b) => a.w.localeCompare(b.w));
    else if (codex.sort === 'mastery') list.sort((a,b) => WR.masteryLevel(b) - WR.masteryLevel(a) || a.rank - b.rank);
    else list.sort((a,b) => a.rank - b.rank || a.w.localeCompare(b.w));
    return list;
  }
  function masteryDots(w){
    const n = WR.masteryLevel(w);
    return `<div class="mastery-dots">${[1,2,3,4,5,6].map(i => `<i class="${i<=n?'on':''}"></i>`).join('')}</div>`;
  }
  function dueLabel(w){
    const s = WR.wordState(w);
    if (!s || !s.seen) return '<span class="wr-due">未学习</span>';
    if ((s.box||0) >= 5) return '<span class="wr-due">已掌握</span>';
    if (s.due <= Date.now()) return '<span class="wr-due due">待复习</span>';
    const d = Math.max(1, Math.ceil((s.due - Date.now()) / 86400000));
    return `<span class="wr-due">${d} 天后</span>`;
  }
  WR.views.codex = function(view){
    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">LEXICON · ${fmt(WR.WORD_TOTAL)} WORDS</div>
          <h1 class="page-title">词库图鉴</h1>
          <p class="page-desc">全部 ${esc(WR.exam.label)} 词条，包含音标、释义、例句和短语。点开任意单词可以朗读、收藏、标记掌握或重置记忆。</p>
        </div>
        <div class="head-actions">
          <span class="chip teal">${icon('bookOpen',14)} 已学 ${fmt(WR.learnedCount())}</span>
          <span class="chip gold">${icon('star',14)} 已掌握 ${fmt(WR.masteredCount())}</span>
        </div>
      </div>
      <section class="codex-toolbar panel">
        <div class="search-box">${icon('search',16)}<input id="codex-search" placeholder="搜索单词、中文释义…" value="${esc(codex.q)}" autocomplete="off"><span class="kbd">/</span></div>
        <div class="filter-row">
          ${[['all','全部'],['new','未学'],['learning','学习中'],['mastered','已掌握'],['due','待复习'],['fav','收藏'],['wrong','错词']].map(([k,l]) => `<button class="filter-chip ${codex.filter===k?'active':''}" data-filter="${k}">${l}</button>`).join('')}
          <span class="spacer"></span>
          <select class="select" id="codex-tier" style="width:auto;height:30px;font-size:13px;padding:0 8px">
            <option value="all">全部难度</option><option value="1" ${codex.tier==='1'?'selected':''}>基础</option><option value="2" ${codex.tier==='2'?'selected':''}>进阶</option><option value="3" ${codex.tier==='3'?'selected':''}>挑战</option>
          </select>
          <select class="select" id="codex-sort" style="width:auto;height:30px;font-size:13px;padding:0 8px">
            <option value="rank" ${codex.sort==='rank'?'selected':''}>按词频</option><option value="alpha" ${codex.sort==='alpha'?'selected':''}>按字母</option><option value="mastery" ${codex.sort==='mastery'?'selected':''}>按掌握度</option>
          </select>
        </div>
      </section>
      <section class="panel" style="overflow:hidden">
        <div class="table-head"><span>单词</span><span class="th-meaning">释义</span><span>掌握度</span><span class="th-due">复习</span></div>
        <div id="codex-list" class="word-list"></div>
        <div id="codex-more" class="load-more"></div>
      </section>`;
    const listEl = WR.$('#codex-list');
    const moreEl = WR.$('#codex-more');
    const renderList = () => {
      const list = codexFiltered();
      const shown = list.slice(0, codex.limit);
      if (!list.length){
        listEl.innerHTML = `<div class="empty">${icon('search',38)}<p>没有找到匹配的单词。换个关键词，或清空筛选。</p></div>`;
        moreEl.innerHTML = '';
        return;
      }
      listEl.innerHTML = shown.map(w => {
        const s = WR.wordState(w);
        return `<div class="word-row" data-word="${esc(w.w)}">
          <div><div class="wr-word">${esc(w.w)}${WR.hasLnDetail(w.w) ? '<span class="tag gold wd-ln-badge" title="有高频真题详解">真题</span>' : ''}</div><div class="wr-phone">${WR.phoneHtml(w.phone) || '—'}</div></div>
          <div class="wr-meaning">${WR.posHtml(w.meaning || w.short || '')}<div class="wr-tags" style="margin-top:5px"><span class="tag ${w.tier===1?'teal':w.tier===2?'gold':'coral'}">${w.tier===1?'基础':w.tier===2?'进阶':'挑战'}</span>${s&&s.fav?`<span class="tag coral">${icon('heart',9)} 收藏</span>`:''}${s&&(s.bad||0)>0?`<span class="tag dim">错 ${s.bad}</span>`:''}</div></div>
          <div>${masteryDots(w)}<div class="tiny dim mono" style="margin-top:4px">BOX ${WR.masteryLevel(w)}/6</div></div>
          ${dueLabel(w)}
        </div>`;
      }).join('');
      moreEl.innerHTML = list.length > codex.limit
        ? `<button class="btn btn-small" id="codex-load">加载更多（还有 ${fmt(list.length - codex.limit)} 个）</button>`
        : `<span class="mono tiny dim">已显示全部 ${fmt(list.length)} 个结果</span>`;
      const load = WR.$('#codex-load');
      if (load) load.addEventListener('click', () => { codex.limit += 120; renderList(); });
    };
    listEl.addEventListener('click', e => {
      const row = e.target.closest('[data-word]');
      if (row) WR.openWord(row.dataset.word);
    });
    const search = WR.$('#codex-search');
    search.addEventListener('input', WR.debounce(() => { codex.q = search.value.trim(); codex.limit = 100; renderList(); }, 160));
    WR.$$('.filter-chip', view).forEach(btn => btn.addEventListener('click', () => {
      codex.filter = btn.dataset.filter; codex.limit = 100;
      WR.$$('.filter-chip', view).forEach(b => b.classList.toggle('active', b === btn));
      renderList();
    }));
    WR.$('#codex-tier').addEventListener('change', e => { codex.tier = e.target.value; codex.limit = 100; renderList(); });
    WR.$('#codex-sort').addEventListener('change', e => { codex.sort = e.target.value; codex.limit = 100; renderList(); });
    renderList();
  };
  WR.codexFocus = () => { const el = WR.$('#codex-search'); if (el) el.focus(); };

  /* ================= STATS ================= */
  WR.views.stats = function(view){
    const p = WR.state.player;
    const acc = p.totalAnswered ? Math.round((p.totalCorrect / p.totalAnswered) * 100) : 0;
    const learned = WR.learnedCount();
    const mastered = WR.masteredCount();
    const due = WR.dueWords().length;
    const days = recentHistory(7);
    const maxXp = Math.max(10, ...days.map(d => d.xp));
    const bars = days.map(d => {
      const h = Math.max(3, Math.round((d.xp / maxXp) * 116));
      return `<div class="bar-col" title="${d.date} · ${d.xp} XP"><span class="bar-val">${d.xp || ''}</span><div class="bar-fill ${d.xp>=80?'gold':''}" style="height:${h}px"></div><span class="bar-day">${d.date.slice(5).replace('-','/')}</span></div>`;
    }).join('');
    const newCount = WR.WORD_TOTAL - learned;
    const learning = Math.max(0, learned - mastered);
    const donutPct = Math.round((mastered / Math.max(1, learned)) * 100);
    const modeLabels = { standard:'标准战', speed:'极速战', spell:'拼写战', listen:'听音战', mixed:'混战', boss:'BOSS 战' };
    const modeRows = Object.keys(modeLabels).map(k => {
      const m = WR.state.stats.modes[k];
      const a = m && m.answered ? Math.round((m.correct/m.answered)*100) : 0;
      return `<div class="mode-bar-row"><span class="mb-name">${modeLabels[k]}</span><div class="bar"><i style="width:${a}%"></i></div><span class="mb-val">${m?`${a}%`:'—'}</span></div>`;
    }).join('');
    const heat = [];
    for (let i=29;i>=0;i--){
      const key = addDaysKey(dayKey(), -i);
      const h = WR.state.history.find(x => x.date === key);
      const xp = h?.xp || 0;
      const lvl = xp >= 100 ? 4 : xp >= 60 ? 3 : xp >= 25 ? 2 : xp > 0 ? 1 : 0;
      heat.push(`<div class="hm-cell ${lvl?`l${lvl}`:''}" title="${key} · ${xp} XP"></div>`);
    }
    const achievements = WR.ACHIEVEMENTS.map(a => {
      const unlocked = !!WR.state.achievements[a.id];
      return `<div class="ach-card ${unlocked?'unlocked':'locked'}">
        <div class="ach-icon">${icon(unlocked?a.icon:'lock', 17)}</div>
        <div class="ach-copy"><b>${esc(a.name)}</b><span>${unlocked?'已解锁':esc(a.desc)}</span><span class="mono" style="font-size:11px;color:var(--dim)">+${a.xp} XP · +${a.coins} 金币</span></div>
      </div>`;
    }).join('');
    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">PLAYER STATS · ${esc(p.name || '旅人')}</div>
          <h1 class="page-title">战绩与成就</h1>
          <p class="page-desc">所有数据保存在本地浏览器。换设备前记得在设置里导出存档。</p>
        </div>
        <div class="head-actions"><span class="chip gold">${icon('trophy',14)} ${WR.achievementCount()}/${WR.ACHIEVEMENTS.length} 成就</span><span class="chip teal">${icon('clock',14)} ${Math.round((p.totalAnswered||0)/60)} 分钟学习</span></div>
      </div>
      <div class="stat-grid">
        <div class="stat-card teal"><div class="sc-label">MASTERED</div><div class="sc-value">${fmt(mastered)}<small>词</small></div><div class="sc-sub">已学 ${fmt(learned)} · 待复习 ${due}</div></div>
        <div class="stat-card gold"><div class="sc-label">ACCURACY</div><div class="sc-value">${acc}<small>%</small></div><div class="sc-sub">${fmt(p.totalCorrect)} / ${fmt(p.totalAnswered)} 题正确</div></div>
        <div class="stat-card coral"><div class="sc-label">STREAK</div><div class="sc-value">${p.streak}<small>天</small></div><div class="sc-sub">当前连续学习</div></div>
        <div class="stat-card violet"><div class="sc-label">LEVEL</div><div class="sc-value">${p.level}<small>级</small></div><div class="sc-sub">${WR.rankName(p.level)} · ${fmt(p.totalXp)} XP</div></div>
      </div>
      <div class="stats-2col">
        <section class="panel chart-panel">
          <h3>${icon('chart',15)} 近 7 天 XP <span>WEEKLY GAIN</span></h3>
          <div class="chart-bars">${bars}</div>
        </section>
        <section class="panel chart-panel">
          <h3>${icon('target',15)} 掌握分布 <span>MASTERY</span></h3>
          <div class="donut-wrap">
            <div class="donut" style="background:conic-gradient(var(--teal) 0 ${Math.max(1,donutPct)}%, var(--gold) ${Math.max(1,donutPct)}% ${Math.min(99,donutPct+Math.round((learning/Math.max(1,learned))*100))}%, #233652 ${Math.min(99,donutPct+Math.round((learning/Math.max(1,learned))*100))}% 100%)">
              <div class="donut-center"><b>${donutPct}%</b><span>掌握率</span></div>
            </div>
            <div class="legend">
              <div class="legend-item"><i style="background:var(--teal)"></i>已掌握 <b>${fmt(mastered)}</b></div>
              <div class="legend-item"><i style="background:var(--gold)"></i>学习中 <b>${fmt(learning)}</b></div>
              <div class="legend-item"><i style="background:#233652"></i>未学习 <b>${fmt(newCount)}</b></div>
              <div class="legend-item"><i style="background:var(--coral)"></i>待复习 <b>${fmt(due)}</b></div>
            </div>
          </div>
        </section>
      </div>
      <div class="stats-2col">
        <section class="panel chart-panel">
          <h3>${icon('sword',15)} 各模式正确率 <span>BY MODE</span></h3>
          <div class="mode-bars">${modeRows}</div>
          <div class="divider"></div>
          <div class="mode-bar-row"><span class="mb-name">最高连击</span><div class="bar"><i style="width:${Math.min(100,(WR.state.stats.maxCombo||0)*2)}%"></i></div><span class="mb-val">${WR.state.stats.maxCombo||0} COMBO</span></div>
          <div class="mode-bar-row"><span class="mb-name">无伤通关</span><div class="bar"><i style="width:${Math.min(100,(WR.state.stats.perfect||0)*20)}%"></i></div><span class="mb-val">${WR.state.stats.perfect||0} 次</span></div>
        </section>
        <section class="panel chart-panel">
          <h3>${icon('calendar',15)} 近 30 天 <span>HEATMAP</span></h3>
          <div class="heatmap-wrap"><div class="heatmap">${heat.join('')}</div></div>
          <div class="hm-legend"><span>少</span><i style="background:#152540"></i><i style="background:rgba(78,225,193,.2)"></i><i style="background:rgba(78,225,193,.4)"></i><i style="background:rgba(78,225,193,.65)"></i><i style="background:var(--teal)"></i><span>多</span></div>
          <div class="divider"></div>
          <div class="row between"><span class="tiny dim">总学习场次</span><span class="mono small">${WR.state.stats.sessions||0}</span></div>
          <div class="row between" style="margin-top:6px"><span class="tiny dim">累计获得金币</span><span class="mono small gold">${fmt(p.coins)}</span></div>
          <div class="row between" style="margin-top:6px"><span class="tiny dim">图鉴收录</span><span class="mono small">${fmt(WR.WORD_TOTAL)}</span></div>
        </section>
      </div>
      <div class="section-head"><h2>成就墙</h2><div class="sh-line"></div><span class="sh-note">${WR.achievementCount()}/${WR.ACHIEVEMENTS.length} UNLOCKED</span></div>
      <div class="achievement-grid">${achievements}</div>`;
  };

  /* ================= SETTINGS ================= */
  WR.views.settings = function(view){
    const p = WR.state.player;
    const s = WR.state.settings;
    view.innerHTML = `
      <div class="page-head">
        <div>
          <div class="eyebrow">SYSTEM · LOCAL SAVE</div>
          <h1 class="page-title">设置</h1>
          <p class="page-desc">所有数据只保存在这台设备的浏览器里。清除浏览器数据会丢失存档，建议定期导出。</p>
        </div>
        <div class="head-actions"><span class="chip gold">${icon('coin',14)} ${fmt(p.coins)} 金币</span><span class="chip teal">${icon('save',14)} 自动保存</span></div>
      </div>
      <div class="settings-grid">
        <div class="col">
          <section class="panel setting-panel">
            <h3>玩家档案</h3>
            <div class="sp-desc">名字会显示在营地与战绩页。</div>
            <div class="setting-row"><div class="sr-copy"><b>称呼</b><span>最多 12 个字符</span></div><input class="input" id="set-name" maxlength="12" value="${esc(p.name || '旅人')}" style="width:160px"></div>
            <div class="setting-row"><div class="sr-copy"><b>每日目标</b><span>影响营地任务与复习节奏</span></div><select class="select" id="set-goal" style="width:120px"><option value="10" ${p.dailyGoal===10?'selected':''}>10 词 / 天</option><option value="20" ${p.dailyGoal===20?'selected':''}>20 词 / 天</option><option value="30" ${p.dailyGoal===30?'selected':''}>30 词 / 天</option><option value="50" ${p.dailyGoal===50?'selected':''}>50 词 / 天</option></select></div>
          </section>
          <section class="panel setting-panel">
            <h3>声音与显示</h3>
            <div class="sp-desc">默认音效由 Web Audio 实时合成，不依赖音频文件。</div>
            <div class="setting-row"><div class="sr-copy"><b>音效</b><span>答题、连击、升级、金币</span></div><button class="switch ${s.sound?'on':''}" id="set-sound" aria-label="音效开关"></button></div>
            <div class="setting-row"><div class="sr-copy"><b>发音速度</b><span>单词朗读的语速</span></div><input type="range" class="range" id="set-rate" min="0.6" max="1.2" step="0.05" value="${s.ttsRate}"></div>
            <div class="setting-row"><div class="sr-copy"><b>减少动画</b><span>关闭漂浮、粒子与闪烁效果</span></div><button class="switch ${s.reduceMotion?'on':''}" id="set-motion" aria-label="减少动画"></button></div>
          </section>
          <section class="panel setting-panel">
            <h3>存档</h3>
            <div class="sp-desc">导出为 JSON 文件，可在另一台设备导入。</div>
            <div class="export-actions">
              <button class="btn btn-small" onclick="WR.exportSave()">${icon('download',14)} 导出存档</button>
              <button class="btn btn-small" onclick="WR.importSave()">${icon('upload',14)} 导入存档</button>
              <button class="btn btn-small" onclick="WR.reshowOnboarding()">${icon('gamepad',14)} 重看新手引导</button>
            </div>
            <input type="file" id="import-file" accept="application/json,.json" class="hide">
          </section>
          <section class="panel setting-panel danger-zone">
            <h3>危险区域</h3>
            <div class="sp-desc">会清除等级、词库进度、成就和所有提交记录，无法撤销。</div>
            <button class="btn btn-small btn-danger" onclick="WR.confirmReset()">${icon('trash',14)} 清空全部存档</button>
          </section>
        </div>
        <div class="col">
          <section class="panel setting-panel">
            <h3>数据与版权</h3>
            <div class="credit-list">
              <div><b>${esc(WR.exam.label)} 词库</b><br>${WR.examId === 'cet4' ? '来自 GitHub 开源项目 <a href="https://github.com/kajweb/dict" target="_blank" rel="noopener">kajweb/dict</a> 的四级词表（CET4_1 / CET4luan_2 / CET4_3）。' : '雅思考试词汇。'}词条含音标、释义、例句与短语，共 ${fmt(WR.WORD_TOTAL)} 个。</div>
              <div><b>词频排序</b><br>参考 GitHub <a href="https://github.com/first20hours/google-10000-english" target="_blank" rel="noopener">first20hours/google-10000-english</a>，用于主线难度递进与基础词过滤。</div>
              <div><b>写作与翻译题库</b><br>为本项目原创编写，样文与参考译文仅用于学习参考，不代表官方评分。</div>
              <div><b>字体与图标</b><br>使用系统字体；图标与像素词灵均为本项目内联绘制，无外部图片依赖。</div>
              <div><b>免责声明</b><br>本工具是学习游戏，不是考试机构。写作/翻译分数为本地启发式参考，不构成官方成绩或专业教学建议。</div>
            </div>
          </section>
          <section class="panel setting-panel">
            <h3>快捷操作</h3>
            <div class="setting-row"><div class="sr-copy"><b>搜索词库</b><span>在词库图鉴页按 / 聚焦搜索</span></div><span class="kbd">/</span></div>
            <div class="setting-row"><div class="sr-copy"><b>关闭弹窗</b><span>按 Esc 关闭当前对话框</span></div><span class="kbd">Esc</span></div>
            <div class="setting-row"><div class="sr-copy"><b>战斗中选答案</b><span>按 1–4 选择选项；拼写题按 Enter 提交</span></div><span class="kbd">1–4</span></div>
            <div class="setting-row"><div class="sr-copy"><b>重看词灵</b><span>回到营地，它会在首页等你</span></div><a class="btn btn-small" href="#/home">${icon('home',14)} 回营地</a></div>
          </section>
          <section class="panel setting-panel">
            <h3>关于</h3>
            <div class="sp-desc" style="margin-bottom:8px">词境远征 WORD REALM · v1.0</div>
            <div class="tiny dim" style="line-height:1.8">一个把 ${esc(WR.exam.label)} 词汇${WR.examId === 'cet4' ? '、间隔复习、写作训练和翻译练习' : '与间隔复习'}装进 RPG 框架的离线学习应用。没有服务器、没有广告、没有账号。你的进度只属于你。</div>
            <div class="divider"></div>
            <div class="row between"><span class="tiny dim">存档版本</span><span class="mono tiny">${WR.state.v}.0 / ${WR.WORD_TOTAL} words</span></div>
            <div class="row between" style="margin-top:6px"><span class="tiny dim">最后保存</span><span class="mono tiny">${WR.state.updatedAt ? fmtDate(WR.state.updatedAt) : '尚未保存'}</span></div>
          </section>
        </div>
      </div>`;

    const nameInput = WR.$('#set-name');
    nameInput.addEventListener('input', WR.debounce(() => {
      WR.state.player.name = nameInput.value.trim().slice(0,12) || '旅人';
      WR.save(); WR.updateShell(WR.hashParam());
    }, 300));
    WR.$('#set-goal').addEventListener('change', e => {
      WR.state.player.dailyGoal = Number(e.target.value) || 20;
      WR.save(); WR.toast('已保存', `每日目标改为 ${WR.state.player.dailyGoal} 词`, 'good', 'target');
    });
    const sound = WR.$('#set-sound');
    sound.addEventListener('click', () => {
      WR.state.settings.sound = !WR.state.settings.sound;
      sound.classList.toggle('on', WR.state.settings.sound);
      WR.audio.setEnabled(WR.state.settings.sound);
      WR.save();
      if (WR.state.settings.sound) WR.audio.click();
      WR.toast('音效', WR.state.settings.sound ? '已开启' : '已关闭', 'good', WR.state.settings.sound ? 'volume' : 'close');
    });
    WR.$('#set-rate').addEventListener('input', e => {
      WR.state.settings.ttsRate = Number(e.target.value);
      WR.save();
    });
    WR.$('#set-rate').addEventListener('change', () => WR.toast('发音速度', `已调整为 ${WR.state.settings.ttsRate.toFixed(2)}x`, 'good', 'volume'));
    const motion = WR.$('#set-motion');
    motion.addEventListener('click', () => {
      WR.state.settings.reduceMotion = !WR.state.settings.reduceMotion;
      motion.classList.toggle('on', WR.state.settings.reduceMotion);
      document.documentElement.classList.toggle('reduce-motion', WR.state.settings.reduceMotion);
      WR.save();
      WR.toast('显示', WR.state.settings.reduceMotion ? '已减少动画' : '已恢复动画', 'good', 'spark');
    });
    WR.$('#import-file').addEventListener('change', e => WR.handleImportFile(e.target.files?.[0]));
  };

  WR.recentHistory = recentHistory;
})();
