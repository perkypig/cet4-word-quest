/* ============================================================
   Battle engine: campaign stages + quick drills
   ============================================================ */
(function(){
  const WR = window.WR;
  const { esc, icon, clamp, shuffle, sample, ring, fmt, fmtTime } = WR;

  const TYPE_LABEL = {
    choice:'词义辨析', reverse:'反向选择', spell:'拼写复原', listen:'听音辨义'
  };
  const MODE_SECONDS = { standard:20, speed:9, spell:35, listen:16, mixed:20, boss:14, review:20, wrong:20 };
  const SPELL_HINT_POS = [3, 5, 7, 2, 4, 6, 1];

  const S = {
    active:false, started:false, ended:false, locked:false,
    config:null, params:'', questions:[], index:0,
    playerHP:100, playerMaxHP:100, enemyHP:0, enemyMaxHP:1,
    combo:0, maxCombo:0, correct:0, answered:0, results:[],
    timeLeft:0, duration:1, usedHint:false, usedFreeze:false, revealed:[],
    timerId:null, globalId:null, advanceTimer:null, tickId:null,
    globalLeft:0, globalDuration:0, startedAt:0, keyHandler:null,
    currentQ:null, lastSec:-1
  };

  /* ---------------- helpers ---------------- */
  const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const uniqWords = (list) => {
    const seen = new Set();
    return list.filter(w => {
      if (!w) return false;
      const k = w.w.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  const newWordPool = (n) => {
    const seen = new Set(Object.keys(WR.state.words).map(k => k.toLowerCase()));
    const fresh = WR.PLAYABLE.filter(w => !seen.has(w.w.toLowerCase()));
    return sample(fresh, n);
  };
  const randomPool = (n) => {
    const due = WR.dueWords().slice(0, Math.max(n, 12));
    let pool = due.concat(newWordPool(n));
    pool = uniqWords(pool);
    if (pool.length < n) pool = pool.concat(sample(WR.PLAYABLE, n * 2));
    return uniqWords(pool).slice(0, n);
  };
  const wrongPool = (n) => {
    const bad = Object.keys(WR.state.words)
      .filter(k => (WR.state.words[k].bad || 0) > 0)
      .sort((a,b) => (WR.state.words[b].bad||0) - (WR.state.words[a].bad||0))
      .map(k => WR.WORD_MAP.get(k))
      .filter(Boolean);
    let pool = uniqWords(bad).slice(0, n);
    if (pool.length < n) pool = uniqWords(pool.concat(newWordPool(n - pool.length)));
    return pool;
  };

  function buildConfig(param){
    const key = String(param || '').replace(/^#?\/?battle\/?/, '');
    const stage = WR.stageById(key);
    if (stage){
      const zone = WR.zoneById(stage.zoneId);
      const isBoss = stage.isBoss;
      return {
        kind:'stage', stage, zone, mode:stage.mode, title:stage.name,
        subtitle:`${zone.name} · STAGE ${stage.no}/6`,
        kicker:`ZONE 0${zone.id} · ${isBoss ? 'BOSS BATTLE' : 'STAGE ' + String(stage.no).padStart(2,'0')}`,
        words:stage.words.slice(), total:stage.words.length, boss:isBoss,
        enemyMaxHP: Math.max(120, Math.round(stage.words.length * (isBoss ? 18 : 16))),
        playerMaxHP:100, monster:zone.monster,
        enemyName: isBoss ? zone.bossName : WR.monsterName(zone.monster),
        backHash:`#/map/${zone.id}`,
        intro: isBoss ? 'Boss 血条更厚，答错反击更疼。保持连击，别让它拖进持久战。' : '答对造成伤害，答错被反击。连击越高，伤害越高。'
      };
    }
    if (key === 'quick-speed'){
      return {
        kind:'quick', mode:'speed', key, title:'极速 60 秒', subtitle:'自由战斗 · TIME ATTACK',
        kicker:'QUICK BATTLE · SPEED', words:randomPool(20), total:20, boss:false,
        enemyMaxHP: 300, playerMaxHP:100, monster:'bat', enemyName:'霓虹蝠 · 极速形态',
        backHash:'#/home', timeAttack:60,
        intro:'60 秒内尽量多答。每题 8 秒，答得越快，附加伤害越高。'
      };
    }
    if (key === 'quick-listen'){
      return {
        kind:'quick', mode:'listen', key, title:'听音辨识', subtitle:'自由战斗 · LISTENING',
        kicker:'QUICK BATTLE · EARS', words:randomPool(10), total:10, boss:false,
        enemyMaxHP: 170, playerMaxHP:100, monster:'ghost', enemyName:'雾语幽灵 · 回声',
        backHash:'#/home',
        intro:'只靠发音和音标选出正确词义。可以反复播放，不会额外扣分。'
      };
    }
    if (key === 'quick-spell'){
      return {
        kind:'quick', mode:'spell', key, title:'拼写远征', subtitle:'自由战斗 · SPELLING',
        kicker:'QUICK BATTLE · LETTERS', words:randomPool(10), total:10, boss:false,
        enemyMaxHP: 160, playerMaxHP:100, monster:'book', enemyName:'书灵 · 缺页',
        backHash:'#/home',
        intro:'看中文与音标，把单词完整拼出来。错一个字母都算错，但提示卷轴可以揭示字母。'
      };
    }
    if (key === 'review'){
      const due = WR.dueWords();
      let words = uniqWords(due.slice(0, 12));
      if (words.length < 8) words = uniqWords(words.concat(newWordPool(12 - words.length))).slice(0, 12);
      if (!words.length) words = randomPool(10);
      return {
        kind:'quick', mode:'mixed', key, title:'今日复习', subtitle:'SRS REVIEW · 遗忘曲线队列',
        kicker:'REVIEW SESSION', words, total:words.length, boss:false,
        enemyMaxHP: Math.max(120, words.length * 16), playerMaxHP:100,
        monster:'slime', enemyName:'记忆史莱姆', backHash:'#/home',
        intro: due.length ? `按到期时间抽出了 ${words.length} 个词。清掉它们，记忆会更牢。` : '今天没有到期词，先拿一批新词热身。'
      };
    }
    if (key === 'wrong'){
      const words = wrongPool(12);
      return {
        kind:'quick', mode:'mixed', key, title:'错词净化', subtitle:'MISTAKE CLEANUP · 针对性复习',
        kicker:'WRONG WORD HUNT', words, total:words.length, boss:false,
        enemyMaxHP: Math.max(120, words.length * 16), playerMaxHP:100,
        monster:'mask', enemyName:'错词魅影', backHash:'#/home',
        intro: words.length ? `把 ${words.length} 个曾经答错的词重新打一遍。答对会推进 SRS，答错会继续留在错词本。` : '错词本很干净。可以先去打新词。'
      };
    }
    return null;
  }

  /* ---------------- questions ---------------- */
  function distractors(word, field, n=3){
    const answer = field === 'w' ? word.w : (word.short || word.meaning);
    const pool = sample(WR.PLAYABLE, 220)
      .filter(x => x.w !== word.w)
      .map(x => field === 'w' ? x.w : (x.short || x.meaning))
      .filter(x => x && x !== answer);
    const out = [];
    const seen = new Set([answer]);
    for (const item of pool){
      if (seen.has(item)) continue;
      seen.add(item);
      out.push(item);
      if (out.length >= n) break;
    }
    return out;
  }
  function blankExample(w){
    const raw = w.ex || '';
    if (!raw) return '';
    const safe = esc(raw);
    const re = new RegExp('\\b' + escapeRe(w.w) + '\\b', 'ig');
    if (re.test(safe)) return safe.replace(new RegExp('\\b' + escapeRe(w.w) + '\\b', 'ig'), '<em>____</em>');
    return '';
  }
  /* "开局就显示"的字符下标（目前只有首字母；后续要初始显示中间字母时只改这里） */
  function shownIndices(w){
    return String(w && w.w || '').length ? [0] : [];
  }
  function spellPattern(w, revealed=[]){
    const shown = shownIndices(w);
    const chars = String(w.w).split('');
    return chars.map((c, i) => {
      if (!/[a-z]/i.test(c)) return c;
      if (revealed.includes(i) || shown.includes(i)) return c;
      return '_';
    }).join(' ');
  }
  /* 空格格渲染：值来自隐形输入框，格子只是视觉层。
     锁定格（非字母位 / 提示揭示位）显示固定字符、不吃输入；
     玩家输入的字母按顺序填入其余空格，光标自动跳过锁定格。 */
  function spellWord(){
    return (S.currentQ && S.currentQ.type === 'spell') ? String(S.currentQ.word.w) : '';
  }
  function spellRevealed(){
    return (S.currentQ && S.currentQ.type === 'spell') ? (S.revealed || []) : [];
  }
  function spellShown(){
    const w = (S.currentQ && S.currentQ.type === 'spell') ? S.currentQ.word : null;
    return w ? shownIndices(w) : [];
  }
  /* "已显示"集合 = 开局显示 ∪ 提示揭示，锁定格判定统一用它 */
  function spellDisplayed(){
    return [...new Set([...spellShown(), ...spellRevealed()])];
  }
  function isFixedSlot(word, displayed, i){
    const c = word.charAt(i);
    return !/[a-z]/i.test(c) || displayed.includes(i);
  }
  function userSlotCount(){
    const word = spellWord();
    const displayed = spellDisplayed();
    let c = 0;
    for (let i = 0; i < word.length; i++) if (!isFixedSlot(word, displayed, i)) c++;
    return c;
  }
  function paintSpellSlots(){
    const input = WR.$('#spell-input');
    const slotsEl = WR.$('#spell-slots');
    if (!input || !slotsEl) return;
    const val = String(input.value || '');
    const word = spellWord();
    const displayed = spellDisplayed();
    const caret = input.selectionStart != null ? input.selectionStart : val.length;
    const slotEls = WR.$$('.spell-slot', slotsEl);
    let k = 0, caretSlot = -1;
    slotEls.forEach((s, i) => {
      if (isFixedSlot(word, displayed, i)){
        if (s.textContent !== (word.charAt(i) || '')) s.textContent = word.charAt(i) || '';
        s.classList.toggle('locked', displayed.includes(i));
      } else {
        if (k === caret) caretSlot = i;
        const ch = k < val.length ? val[k] : '';
        if (s.textContent !== ch) s.textContent = ch;
        s.classList.remove('locked');
        k++;
      }
      s.classList.toggle('caret', i === caretSlot);
    });
  }
  /* 输入框内容 + 锁定格合并成完整答案串（提交用） */
  function mergedSpellValue(){
    const input = WR.$('#spell-input');
    const word = spellWord();
    if (!input || !word) return '';
    const displayed = spellDisplayed();
    const val = String(input.value || '');
    let k = 0, out = '';
    for (let i = 0; i < word.length; i++){
      if (isFixedSlot(word, displayed, i)) out += word.charAt(i);
      else out += (k < val.length ? val[k++] : '');
    }
    return out;
  }
  /* 光标移动（方向键/回选）时刷新格子高亮；全局只绑一次 */
  document.addEventListener('selectionchange', () => {
    const input = WR.$('#spell-input');
    if (input && document.activeElement === input) paintSpellSlots();
  });
  function typeFor(mode, i){
    if (mode === 'spell') return 'spell';
    if (mode === 'listen') return 'listen';
    if (mode === 'speed') return 'choice';
    if (mode === 'mixed') return ['choice','reverse','spell','listen'][Math.floor(Math.random()*4)];
    if (mode === 'boss'){
      const seq = ['choice','reverse','listen','choice','spell','reverse','choice','listen'];
      return seq[i % seq.length];
    }
    return i % 3 === 2 ? 'reverse' : 'choice';
  }
  function makeQuestion(word, type, cfg){
    const reverse = type === 'reverse';
    const field = reverse ? 'w' : 'short';
    const answerText = reverse ? word.w : (word.short || word.meaning);
    const opts = distractors(word, field, 3);
    const options = shuffle([answerText, ...opts]);
    return {
      word, type, answerText, options,
      correctIndex: options.indexOf(answerText),
      example: (type === 'choice' || type === 'reverse') ? blankExample(word) : '',
      seconds: cfg.mode === 'boss' ? MODE_SECONDS.boss :
        cfg.key === 'quick-speed' ? 8 :
        cfg.key === 'quick-spell' ? 35 :
        cfg.key === 'quick-listen' ? 16 :
        (MODE_SECONDS[cfg.mode] || 20)
    };
  }
  function buildQuestions(cfg){
    const out = cfg.words.map((w, i) => makeQuestion(w, typeFor(cfg.mode, i), cfg));
    if (!out.length){
      const fallback = sample(WR.PLAYABLE, 10);
      return fallback.map((w, i) => makeQuestion(w, typeFor('standard', i), cfg));
    }
    return out;
  }

  /* ---------------- damage / stars ---------------- */
  function calcDamage(){
    const base = S.config.boss ? 16 : 12;
    const comboBonus = Math.min(10, S.combo) * 1.2;
    const speedBonus = Math.round((S.timeLeft / Math.max(1, S.duration)) * 4);
    return Math.max(1, Math.round(base + comboBonus + speedBonus));
  }
  function playerDamage(){
    const stagePressure = Math.floor(S.index / 4) * 2;
    return 12 + stagePressure + (S.config.boss ? 5 : 0);
  }
  function starsFor(accuracy, victory){
    if (!victory) return 0;
    if (accuracy >= 95) return 3;
    if (accuracy >= 80) return 2;
    return 1;
  }

  /* ---------------- render ---------------- */
  function zoneStyle(cfg){
    const zone = cfg.zone || {};
    return `--zone-color:${zone.color || '#ffce5c'};--zone-glow:${zone.glow || 'rgba(255,206,92,.18)'}`;
  }
  function timerHTML(){
    const secs = Math.ceil(S.duration / 1000);
    return `<div class="timer-ring" id="timer-ring">${ring(1, '#4ee1c1', 38, 3, '#0b1424')}<span class="tr-num">${secs}</span></div>`;
  }
  function hudHTML(cfg){
    return `<div class="battle-hud">
      <a class="icon-btn bh-back" href="${cfg.backHash}" title="撤退">${icon('arrowLeft',15)}</a>
      <div class="bh-title"><b>${esc(cfg.title)}</b><span>${esc(cfg.subtitle)}</span></div>
      <div class="bh-center">
        <span class="battle-zone-chip"><i></i>${esc(cfg.zone ? cfg.zone.name : '自由战斗')}</span>
        <span class="battle-zone-chip">${esc(WR.STAGE_MODE_LABEL[cfg.mode] || '混战')}</span>
        ${cfg.timeAttack ? `<span class="battle-zone-chip" id="global-chip" style="color:var(--gold)">${icon('timer',12)} <b id="global-num">${cfg.timeAttack}s</b></span>` : ''}
      </div>
      <div class="bh-right">
        <button class="icon-btn" id="battle-quit" title="撤退">${icon('close',15)}</button>
      </div>
    </div>`;
  }
  function fighterHTML(cfg){
    return `<div class="arena" id="arena">
      <div class="fighter player">
        <div class="sprite-stage">
          <div class="sprite player-sprite" id="player-sprite"><svg viewBox="0 0 120 140"><use href="#mascot"/></svg></div>
          <div class="sprite-shadow"></div>
        </div>
        <div class="fighter-info">
          <div class="fi-name">YOU · ${esc(WR.state.player.name || '旅人')}</div>
          <div class="fi-sub">LV ${WR.state.player.level} · ${WR.rankName(WR.state.player.level)}</div>
          <div class="hp"><i id="player-hp" style="width:100%"></i></div>
          <div class="hp-text"><span>HP</span><b id="player-hp-text">100 / 100</b></div>
        </div>
      </div>
      <div class="battle-center">
        <div class="question-panel" id="qpanel"></div>
        <div class="battle-feedback" id="feedback"></div>
      </div>
      <div class="fighter enemy">
        <div class="sprite-stage">
          <div class="sprite" id="enemy-sprite">${WR.monsterSVG(cfg.monster || 'slime')}</div>
          <div class="sprite-shadow"></div>
        </div>
        <div class="fighter-info">
          <div class="fi-name">ENEMY</div>
          <div class="fi-sub" id="enemy-sub">${esc(cfg.enemyName)}</div>
          <div class="hp enemy"><i id="enemy-hp" style="width:100%"></i></div>
          <div class="hp-text"><span>HP</span><b id="enemy-hp-text">0 / 0</b></div>
        </div>
        <div class="enemy-status" id="enemy-status"></div>
      </div>
    </div>`;
  }
  function itemsHTML(){
    const inv = WR.state.inventory || {};
    const item = (id, ico, label) => `<button class="item-btn" data-item="${id}" title="${label}">${icon(ico,15)}<span>${label}</span><span class="item-count">${inv[id]||0}</span></button>`;
    return `<div class="battle-items" id="battle-items">
      ${item('hint','bulb','提示')}${item('freeze','snow','冻结')}${item('heal','potion','药水')}
    </div>`;
  }
  function introHTML(cfg){
    return `<div class="battle-intro" id="battle-intro">
      <div class="battle-intro-card panel corner" style="max-width:520px;background:linear-gradient(180deg,rgba(27,45,76,.96),rgba(11,21,38,.98));border-color:rgba(255,206,92,.3)">
        <div class="bi-kicker">${esc(cfg.kicker)}</div>
        <h2 style="color:${cfg.boss ? 'var(--coral)' : 'var(--ink)'}">${esc(cfg.title)}</h2>
        <p style="max-width:390px;margin:0 auto 8px">${esc(cfg.subtitle)}</p>
        <div class="row wrap" style="justify-content:center;gap:6px;margin:10px 0 12px">
          <span class="tag gold">${esc(WR.STAGE_MODE_LABEL[cfg.mode] || '混战')}</span>
          <span class="tag teal">${cfg.total} 题</span>
          ${cfg.boss ? `<span class="tag coral">BOSS</span>` : ''}
          ${cfg.timeAttack ? `<span class="tag gold">${cfg.timeAttack} 秒</span>` : ''}
        </div>
        <p style="max-width:390px;margin:0 auto 18px;line-height:1.7">${esc(cfg.intro)}</p>
        <div class="row" style="justify-content:center;gap:9px">
          <a class="btn" href="${cfg.backHash}">撤退</a>
          <button class="btn btn-primary btn-large" id="intro-start">${icon('play',16)} 开始战斗</button>
        </div>
        <div class="tiny dim mono" style="margin-top:14px;letter-spacing:.08em">ENTER THE WORD REALM</div>
      </div>
    </div>`;
  }
  function battleHTML(cfg){
    return `<div class="battle" id="battle-screen" style="${zoneStyle(cfg)}">
      ${hudHTML(cfg)}
      ${fighterHTML(cfg)}
      <div class="battle-bottom">
        <div class="combo-box" id="combo-box">
          <div class="combo-flame">${icon('flame',17)}</div>
          <div class="combo-copy"><b id="combo-num">0 COMBO</b><span>连击</span></div>
        </div>
        ${itemsHTML()}
        <div class="battle-progress" id="battle-progress"></div>
      </div>
      <div class="damage-layer" id="damage-layer"></div>
      ${introHTML(cfg)}
    </div>`;
  }

  /* ---------------- question render ---------------- */
  function renderQuestion(){
    const q = S.questions[S.index];
    if (!q) return;
    S.currentQ = q;
    S.duration = q.seconds * 1000;
    S.timeLeft = S.duration;
    S.usedHint = false;
    S.usedFreeze = false;
    S.revealed = [];
    S.lastSec = -1;
    const panel = WR.$('#qpanel');
    const feedback = WR.$('#feedback');
    if (!panel) return;
    if (feedback) feedback.innerHTML = '';
    const progress = `<span class="q-progress">${S.index+1}/${S.questions.length}</span>`;
    let body = '';
    if (q.type === 'choice'){
      const sampleText = q.example || '选出与这个单词相符的释义。';
      body = `<div class="q-top"><span class="q-type">${TYPE_LABEL.choice}</span>${timerHTML()}${progress}</div>
        <div class="q-word">${esc(q.word.w)}</div>
        <div class="q-phone">${WR.phoneHtml(q.word.phone)}</div>
        <div class="q-sentence">${sampleText}</div>
        <div class="answer-grid">${q.options.map((o,i) => `<button class="answer-btn" data-answer="${i}"><span class="answer-key">${String.fromCharCode(65+i)}</span><span class="answer-text">${esc(o)}</span></button>`).join('')}</div>`;
    } else if (q.type === 'reverse'){
      body = `<div class="q-top"><span class="q-type">${TYPE_LABEL.reverse}</span>${timerHTML()}${progress}</div>
        <div class="q-word" style="font-family:var(--font-cn);font-size:clamp(22px,3.2vw,36px)">${esc(q.word.short || q.word.meaning)}</div>
        <div class="q-phone">${WR.phoneHtml(q.word.phone)}</div>
        <div class="q-sentence">${q.example || '从四个单词中选出与释义相符的一项。'}</div>
        <div class="answer-grid">${q.options.map((o,i) => `<button class="answer-btn" data-answer="${i}"><span class="answer-key">${String.fromCharCode(65+i)}</span><span class="answer-text answer-en">${esc(o)}</span></button>`).join('')}</div>`;
    } else if (q.type === 'spell'){
      const n = String(q.word.w).split('').length;
      const slots = Array.from({ length: n }, (_, i) => `<div class="spell-slot" data-i="${i}"></div>`).join('');
      /* 输入格即题面：格子直接放在题目位置（替代旧的 r _ _ _ 文本行），
         锁定格显示已给字母，下面跟音标+释义+键盘 */
      body = `<div class="q-top"><span class="q-type">${TYPE_LABEL.spell}</span>${timerHTML()}${progress}</div>
        <div class="spell-wrap">
          <div class="spell-hint" id="spell-hint"></div>
          <div class="spell-row">
            <div class="spell-slots" id="spell-slots">${slots}<input class="spell-input" id="spell-input" maxlength="${n}" type="text" inputmode="latin" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="输入单词"></div>
            <button class="spell-submit" id="spell-submit">提交</button>
          </div>
        </div>
        <div class="q-phone">${WR.phoneHtml(q.word.phone)}</div>
        <div class="q-sentence">${esc(q.word.short || q.word.meaning)}</div>
        <div class="spell-kb" id="spell-kb" aria-label="字母键盘">${['qwertyuiop','asdfghjkl','zxcvbnm'].map((row,ri) =>
          `<div class="kb-row">${row.split('').map(k => `<button type="button" class="kb-key" data-k="${k}">${k}</button>`).join('')}${ri === 2 ? '<button type="button" class="kb-key kb-del" data-del="1" aria-label="删除">⌫</button>' : ''}</div>`
        ).join('')}</div>`;
    } else {
      body = `<div class="q-top"><span class="q-type">${TYPE_LABEL.listen}</span>${timerHTML()}${progress}</div>
        <div class="q-word" style="font-size:clamp(21px,3vw,32px);color:var(--teal);letter-spacing:.12em">LISTEN</div>
        <div class="q-phone">${WR.phoneHtml(q.word.phone)}</div>
        <div class="q-audio"><button data-audio="play">${icon('volume',12)} 播放发音</button><button data-audio="slow">0.7x 慢速</button></div>
        <div class="q-sentence">选出你听到的单词的释义。</div>
        <div class="answer-grid">${q.options.map((o,i) => `<button class="answer-btn" data-answer="${i}"><span class="answer-key">${String.fromCharCode(65+i)}</span><span class="answer-text">${esc(o)}</span></button>`).join('')}</div>`;
    }
    panel.innerHTML = body;
    paintTimer();
    updateProgress();
    updateHUD();
    bindQuestionEvents();
    if (S.started && !S.ended) startTimer();
    if (q.type === 'spell' && S.started && !S.ended){
      /* 同步聚焦：首题能吃到"开始战斗"的点击手势，手机键盘直接弹出。
         preventScroll + 16px 字号（CSS）：防止无手势聚焦触发浏览器自动放大/跳动 */
      const input = WR.$('#spell-input');
      if (input){ input.focus({ preventScroll: true }); paintSpellSlots(); }
    }
    if (q.type === 'listen' && S.started && !S.ended) setTimeout(() => speakQuestion(false), 220);
  }
  function bindQuestionEvents(){
    const panel = WR.$('#qpanel');
    if (!panel) return;
    WR.$$('[data-answer]', panel).forEach(btn => {
      btn.addEventListener('click', () => {
        if (S.locked) return;
        submitAnswer(Number(btn.dataset.answer));
      });
    });
    const input = WR.$('#spell-input');
    const submit = WR.$('#spell-submit');
    const slotsEl = WR.$('#spell-slots');
    if (input){
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter'){ e.preventDefault(); submitSpell(); }
      });
      input.addEventListener('keyup', e => {
        if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) paintSpellSlots();
      });
      /* 输入统一走 syncSpell：只收 a-z，超长按"可填格数"截断，重画格子 */
      function syncSpell(){
        const el = WR.$('#spell-slots');
        if (el && (el.classList.contains('wrong') || el.classList.contains('correct'))) return;
        let v = String(input.value).toLowerCase().replace(/[^a-z]/g, '');
        const max = userSlotCount();
        if (max && v.length > max) v = v.slice(0, max);
        if (v !== input.value){
          input.value = v;
          try { input.setSelectionRange(v.length, v.length); } catch(_){}
        }
        paintSpellSlots();
        if (WR.state.settings.sound && Math.random() < .3) WR.audio.type();
      }
      input.addEventListener('input', e => {
        /* 中文输入法组合中（拼音未上屏）先不动缓冲区，避免中文/拼音污染答案 */
        if (composing || (e && e.isComposing)) return;
        syncSpell();
      });
      let composing = false, compPre = '', compCaret = 0;
      input.addEventListener('compositionstart', () => {
        composing = true;
        compPre = String(input.value || '');
        compCaret = input.selectionStart != null ? input.selectionStart : compPre.length;
      });
      input.addEventListener('compositionend', e => {
        composing = false;
        const letters = String((e && e.data) || '').toLowerCase().replace(/[^a-z]/g, '');
        let pos;
        if (letters){
          /* 上屏的是可取字母（比如直接上屏的拼音）：插回原位置 */
          const head = compPre.slice(0, compCaret), tail = compPre.slice(compCaret);
          let nv = head + letters + tail;
          const az = nv.replace(/[^a-z]/g, '');
          const max = userSlotCount();
          if (max && az.length > max) nv = nv.slice(0, nv.length - (az.length - max));
          pos = Math.min(compCaret + letters.length, nv.length);
          input.value = nv;
        } else {
          /* 上屏的是汉字/标点：还原缓冲区，一个字都不许混进答案 */
          pos = compCaret;
          input.value = compPre;
        }
        try { input.setSelectionRange(pos, pos); } catch(_){}
        syncSpell();
      });
      /* 内置字母键盘（移动端可见）：屏蔽系统输入法，只收英文字母 */
      const kb = WR.$('#spell-kb');
      if (kb){
        if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 640){
          input.readOnly = true; /* 只读时点聚焦不弹系统键盘，输入全靠内置键盘 */
        }
        kb.addEventListener('click', e => {
          const key = e.target.closest('.kb-key');
          if (!key || S.locked) return;
          if (slotsEl.classList.contains('wrong') || slotsEl.classList.contains('correct')) return;
          e.preventDefault();
          input.focus({ preventScroll: true });
          const v = String(input.value || '');
          const pos = input.selectionStart != null ? input.selectionStart : v.length;
          const end = input.selectionEnd != null ? input.selectionEnd : pos;
          let nv, np;
          if (key.dataset.del){
            nv = (pos !== end) ? v.slice(0, pos) + v.slice(end)
               : (pos > 0 ? v.slice(0, pos - 1) + v.slice(pos) : v);
            np = (pos !== end) ? pos : Math.max(0, pos - 1);
          } else {
            nv = v.slice(0, pos) + key.dataset.k + v.slice(end);
            const max = userSlotCount();
            const az = nv.replace(/[^a-z]/g, '');
            if (max && az.length > max) nv = nv.slice(0, nv.length - (az.length - max));
            np = Math.min(pos + 1, nv.length);
          }
          input.value = nv;
          try { input.setSelectionRange(np, np); } catch(_){}
          paintSpellSlots();
          if (WR.state.settings.sound) WR.audio.type();
        });
      }
    }
    if (slotsEl && input){
      /* 点哪格，光标就跳到哪格；锁定格点了只聚焦、光标不动 */
      slotsEl.addEventListener('click', e => {
        const s = e.target.closest('.spell-slot');
        if (!s || S.locked) return;
        if (slotsEl.classList.contains('wrong') || slotsEl.classList.contains('correct')) return;
        e.preventDefault();
        input.focus({ preventScroll: true });
        const i = Number(s.dataset.i);
        const word = spellWord(), displayed = spellDisplayed();
        if (isFixedSlot(word, displayed, i)){
          paintSpellSlots();
          return;
        }
        let k = 0;
        for (let j = 0; j < i; j++) if (!isFixedSlot(word, revealed, j)) k++;
        try { input.setSelectionRange(k, k); } catch(_){}
        paintSpellSlots();
      });
    }
    if (submit) submit.addEventListener('click', submitSpell);
    WR.$$('[data-audio]', panel).forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.audio === 'slow') speakQuestion(true);
        else speakQuestion(false);
      });
    });
  }
  function speakQuestion(slow){
    const q = S.currentQ;
    if (!q) return;
    const rate = (WR.state.settings.ttsRate || .9) * (slow ? .7 : 1);
    WR.TTS.speak(q.word.w, { rate: Math.max(.45, rate) });
  }
  function submitSpell(){
    if (S.locked) return;
    const input = WR.$('#spell-input');
    if (!input) return;
    const val = mergedSpellValue();
    const full = spellWord().length;
    if (!val || (full && val.length < full)){
      const slotsEl = WR.$('#spell-slots');
      if (slotsEl){
        slotsEl.classList.add('wrong');
        setTimeout(() => slotsEl.classList.remove('wrong'), 350);
      }
      input.focus();
      WR.audio.wrong();
      const feed = WR.$('#feedback');
      if (feed) feed.innerHTML = '<span class="fb-cn">先输入一个答案，或者等计时结束。</span>';
      return;
    }
    submitAnswer(val);
  }

  /* ---------------- timer / HUD ---------------- */
  function paintTimer(){
    const el = WR.$('#timer-ring');
    if (!el) return;
    const pct = clamp(S.timeLeft / Math.max(1, S.duration), 0, 1);
    const color = pct > .5 ? '#4ee1c1' : pct > .25 ? '#ffce5c' : '#ff6b6b';
    el.innerHTML = ring(pct, color, 38, 3, '#0b1424') + `<span class="tr-num">${Math.max(0, Math.ceil(S.timeLeft/1000))}</span>`;
    el.classList.toggle('warn', pct <= .25);
  }
  function startTimer(){
    clearInterval(S.timerId);
    S.timerId = setInterval(() => {
      if (S.locked || !S.started || S.ended) return;
      S.timeLeft -= 100;
      if (S.timeLeft <= 0){
        S.timeLeft = 0;
        paintTimer();
        submitAnswer(null);
        return;
      }
      paintTimer();
      const sec = Math.ceil(S.timeLeft / 1000);
      if (sec !== S.lastSec){
        S.lastSec = sec;
        if (sec <= 3 && sec > 0) WR.audio.tick();
      }
    }, 100);
  }
  function globalTick(){
    if (!S.config || !S.config.timeAttack || S.ended) return;
    if (!S.started) return;
    S.globalLeft -= 100;
    const chip = WR.$('#global-num');
    if (chip) chip.textContent = `${Math.max(0, Math.ceil(S.globalLeft/1000))}s`;
    if (S.globalLeft <= 0){
      S.globalLeft = 0;
      if (chip) chip.textContent = '0s';
      if (!S.ended) finish();
    }
  }
  function updateProgress(){
    const el = WR.$('#battle-progress');
    if (!el) return;
    el.innerHTML = S.questions.map((_, i) => `<i class="${i < S.answered ? 'on' : ''} ${i === S.index && !S.ended ? 'now' : ''}"></i>`).join('') + `<span>${S.answered}/${S.questions.length}</span>`;
  }
  function updateHUD(){
    const p = WR.$('#player-hp');
    if (p) p.style.width = `${clamp(S.playerHP / S.playerMaxHP, 0, 1) * 100}%`;
    const pt = WR.$('#player-hp-text');
    if (pt) pt.textContent = `${Math.max(0, Math.round(S.playerHP))} / ${S.playerMaxHP}`;
    const e = WR.$('#enemy-hp');
    if (e) e.style.width = `${clamp(S.enemyHP / S.enemyMaxHP, 0, 1) * 100}%`;
    const et = WR.$('#enemy-hp-text');
    if (et) et.textContent = `${Math.max(0, Math.round(S.enemyHP))} / ${S.enemyMaxHP}`;
    const combo = WR.$('#combo-num');
    if (combo) combo.textContent = `${S.combo} COMBO`;
    const comboBox = WR.$('#combo-box');
    if (comboBox) comboBox.classList.toggle('hot', S.combo >= 5);
    const status = WR.$('#enemy-status');
    if (status){
      const tags = [];
      if (S.config && S.config.boss) tags.push('<span class="status-pill rage">BOSS</span>');
      tags.push(`<span class="status-pill">${esc(WR.STAGE_MODE_LABEL[S.config ? S.config.mode : 'standard'] || '混战')}</span>`);
      if (S.enemyHP / S.enemyMaxHP < .5) tags.push('<span class="status-pill rage">RAGE</span>');
      status.innerHTML = tags.join('');
    }
    const inv = WR.state.inventory || {};
    WR.$$('[data-item]').forEach(btn => {
      const id = btn.dataset.item;
      const count = inv[id] || 0;
      const counter = btn.querySelector('.item-count');
      if (counter) counter.textContent = count;
      btn.disabled = count <= 0 || (id === 'hint' && S.usedHint) || (id === 'freeze' && S.usedFreeze) || !S.started || S.ended;
    });
  }

  /* ---------------- float / animation ---------------- */
  function floatText(which, text, cls=''){
    const layer = WR.$('#damage-layer');
    const arena = WR.$('#arena');
    if (!layer || !arena) return;
    const target = which === 'enemy' ? WR.$('#enemy-sprite') : which === 'player' ? WR.$('#player-sprite') : WR.$('#timer-ring');
    if (!target) return;
    const ar = arena.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `float-text ${cls}`;
    el.textContent = text;
    el.style.left = `${tr.left - ar.left + tr.width/2}px`;
    el.style.top = `${tr.top - ar.top + tr.height * .25}px`;
    el.style.transform = 'translateX(-50%)';
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }
  function hurt(which){
    const el = which === 'enemy' ? WR.$('#enemy-sprite') : WR.$('#player-sprite');
    if (!el) return;
    el.classList.remove('hurt');
    void el.offsetWidth;
    el.classList.add('hurt');
    setTimeout(() => el.classList.remove('hurt'), 430);
  }
  function attack(which){
    const el = which === 'enemy' ? WR.$('#enemy-sprite') : WR.$('#player-sprite');
    if (!el) return;
    el.classList.remove('attack');
    void el.offsetWidth;
    el.classList.add('attack');
    setTimeout(() => el.classList.remove('attack'), 410);
  }
  function shakeArena(){
    const el = WR.$('#arena');
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 300);
  }
  function updateItems(){
    updateHUD();
  }

  /* ---------------- answer flow ---------------- */
  function submitAnswer(selected){
    if (S.locked || S.ended || !S.started) return;
    S.locked = true;
    clearInterval(S.timerId);
    const q = S.currentQ;
    if (!q) return;
    let correct = false;
    if (q.type === 'spell'){
      /* selected = submitSpell 传入的「输入+锁定格合并」完整答案；
         超时(selected=null)时退回输入框原始内容（判错+TIMEOUT） */
      const input = WR.$('#spell-input');
      const raw = (selected != null) ? String(selected) : (input ? String(input.value || '') : '');
      const val = raw.trim().toLowerCase();
      correct = val === q.word.w.toLowerCase();
    } else {
      correct = selected !== null && selected === q.correctIndex;
    }
    WR.noteReview(q.word);
    WR.recordAnswer(q.word, correct, S.config.mode);
    S.answered += 1;
    S.results.push({ w:q.word.w, correct, type:q.type });
    if (correct){
      S.correct += 1;
      S.combo += 1;
      S.maxCombo = Math.max(S.maxCombo, S.combo);
      const dmg = calcDamage();
      S.enemyHP = Math.max(0, S.enemyHP - dmg);
      WR.audio.correct(S.combo);
      if (S.combo > 1 && S.combo % 5 === 0) WR.audio.combo(S.combo);
      speakAnswerIfListen(q);
      hurt('enemy');
      attack('player');
      floatText('enemy', `-${dmg}`, 'damage');
      if (S.combo >= 5) floatText('enemy', `${S.combo} COMBO`, 'combo');
    } else {
      S.combo = 0;
      const dmg = playerDamage();
      S.playerHP = Math.max(0, S.playerHP - dmg);
      WR.audio.wrong();
      setTimeout(() => WR.audio.hit(), 80);
      hurt('player');
      attack('enemy');
      shakeArena();
      floatText('player', `-${dmg}`, 'damage');
    }
    markAnswerUI(q, selected, correct);
    showFeedback(q, correct, selected);
    updateHUD();
    updateProgress();
    const terminal = S.enemyHP <= 0 || S.playerHP <= 0 || (S.config.timeAttack && S.globalLeft <= 0);
    const delay = correct ? 820 : Math.min(3000, 1500 + q.word.w.length * 120);
    S.advanceTimer = setTimeout(() => {
      if (S.ended) return;
      if (terminal) finish();
      else nextQuestion();
    }, delay);
  }
  function speakAnswerIfListen(q){
    if (q.type === 'listen') setTimeout(() => WR.TTS.speak(q.word.w, { rate: WR.state.settings.ttsRate || .9 }), 120);
  }
  function markAnswerUI(q, selected, correct){
    if (q.type === 'spell'){
      /* 状态类加在格子容器上；不 disable 输入框——焦点保留键盘才不收起 */
      const slotsEl = WR.$('#spell-slots');
      if (slotsEl) slotsEl.classList.add(correct ? 'correct' : 'wrong');
      const hint = WR.$('#spell-hint');
      if (hint) hint.textContent = correct ? '✓ ' + q.word.w : '✗ 正确拼写：' + q.word.w;
      return;
    }
    WR.$$('#qpanel [data-answer]').forEach(btn => {
      const idx = Number(btn.dataset.answer);
      btn.disabled = true;
      if (idx === q.correctIndex) btn.classList.add('correct');
      else if (idx === selected) btn.classList.add('wrong');
      else btn.classList.add('dim');
    });
  }
  function showFeedback(q, correct, selected){
    const feed = WR.$('#feedback');
    if (!feed) return;
    const meaning = `${q.word.w} · ${q.word.short || q.word.meaning}`;
    if (correct){
      feed.className = 'battle-feedback';
      feed.innerHTML = `CORRECT <span class="fb-cn">${esc(meaning)}</span>`;
    } else {
      feed.className = 'battle-feedback bad';
      const timeout = selected === null;
      if (q.type === 'spell' && !timeout && selected !== null){
        const close = editDistance(String(selected).toLowerCase(), q.word.w.toLowerCase()) <= 2;
        feed.innerHTML = `${close ? 'CLOSE · ' : 'WRONG · '}正确答案 <span class="fb-cn">${esc(meaning)}</span>`;
      } else {
        feed.innerHTML = `${timeout ? 'TIME OUT · ' : 'WRONG · '}正确答案 <span class="fb-cn">${esc(meaning)}</span>`;
      }
    }
  }
  function editDistance(a, b){
    const m = a.length, n = b.length;
    if (Math.abs(m-n) > 3) return 9;
    const dp = Array.from({length:m+1}, (_, i) => [i]);
    for (let j=1;j<=n;j++) dp[0][j] = j;
    for (let i=1;i<=m;i++){
      for (let j=1;j<=n;j++){
        dp[i][j] = Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      }
    }
    return dp[m][n];
  }
  function nextQuestion(){
    if (S.ended) return;
    S.index += 1;
    S.locked = false;
    if (S.index >= S.questions.length){ finish(); return; }
    if (S.config.timeAttack && S.globalLeft <= 0){ finish(); return; }
    renderQuestion();
  }

  /* ---------------- items ---------------- */
  function useItem(id){
    if (!S.started || S.ended || S.locked) return;
    const inv = WR.state.inventory || {};
    if ((inv[id] || 0) <= 0){ WR.toast('道具用完', '去营地补给站买一点', 'bad', 'shop'); return; }
    if (id === 'hint'){
      if (S.usedHint) return;
      if (!WR.useItem('hint')) return;
      S.usedHint = true;
      WR.audio.hint();
      const q = S.currentQ;
      let hintMsg = '已排除两个错误选项';
      if (q && q.type === 'spell'){
        const letters = q.word.w.split('').map((c,i) => /[a-z]/i.test(c) ? i : -1).filter(i => i >= 0);
        const shownNow = spellShown();
        const candidates = letters.filter(i => !shownNow.includes(i) && !S.revealed.includes(i));
        const added = shuffle(candidates).slice(0, 2);
        /* 先把玩家已打进"即将揭示格"的字符从缓冲区移除，防止错位 */
        const dispBefore = spellDisplayed();
        const si = WR.$('#spell-input');
        if (si){
          const w = q.word.w, v = String(si.value || '');
          let k = 0, keep = '';
          for (let i = 0; i < w.length; i++){
            if (isFixedSlot(w, dispBefore, i)) continue;
            const ch = v.charAt(k);
            if (ch !== '' && !added.includes(i)) keep += ch;
            k++;
          }
          si.value = keep;
        }
        added.forEach(i => S.revealed.push(i));
        const wordEl = WR.$('#spell-word');
        if (wordEl) wordEl.textContent = spellPattern(q.word, S.revealed);
        /* 揭示字母直接锁进对应格子：玩家不用再打这几个字母 */
        paintSpellSlots();
        const hint = WR.$('#spell-hint');
        if (hint) hint.textContent = `又揭示了 ${added.length} 个字母，已帮你填好`;
        hintMsg = `又揭示了 ${added.length} 个字母，已帮你填好`;
      } else if (q && q.type !== 'spell'){
        const wrong = q.options.map((_,i)=>i).filter(i => i !== q.correctIndex);
        shuffle(wrong).slice(0, 2).forEach(i => {
          const btn = WR.$(`#qpanel [data-answer="${i}"]`);
          if (btn) { btn.classList.add('dim'); btn.disabled = true; }
        });
        floatText('enemy', 'HINT', 'combo');
      }
      updateItems();
      WR.toast('提示卷轴', hintMsg, 'good', 'bulb');
    } else if (id === 'freeze'){
      if (S.usedFreeze) return;
      if (!WR.useItem('freeze')) return;
      S.usedFreeze = true;
      S.timeLeft += 6000;
      S.duration += 6000;
      WR.audio.freeze();
      paintTimer();
      floatText('timer', '+6s', 'heal');
      updateItems();
      WR.toast('时间冻结', '倒计时增加了 6 秒', 'good', 'snow');
    } else if (id === 'heal'){
      if (S.playerHP >= S.playerMaxHP){ WR.toast('HP 已满', '先留着药水吧', 'bad', 'potion'); return; }
      if (!WR.useItem('heal')) return;
      S.playerHP = Math.min(S.playerMaxHP, S.playerHP + 30);
      WR.audio.heal();
      floatText('player', '+30', 'heal');
      updateHUD();
      WR.toast('词灵药水', '恢复了 30 HP', 'good', 'potion');
    }
  }

  /* ---------------- finish / result ---------------- */
  function finish(){
    if (S.ended) return;
    S.ended = true;
    S.started = false;
    clearInterval(S.timerId);
    clearInterval(S.globalId);
    clearTimeout(S.advanceTimer);
    if (S.keyHandler){ document.removeEventListener('keydown', S.keyHandler); S.keyHandler = null; }
    WR.TTS.stop();
    const cfg = S.config;
    const accuracy = S.answered ? Math.round((S.correct / S.answered) * 100) : 0;
    const victory = S.playerHP > 0 && S.answered > 0 && (S.enemyHP <= 0 || !!cfg.timeAttack);
    const stars = starsFor(accuracy, victory);
    const duration = Math.max(1, Math.round((Date.now() - S.startedAt) / 1000));
    const stage = cfg.stage || null;
    let firstClear = true;
    if (stage){
      firstClear = !WR.isStageCleared(stage.id);
      WR.completeStage(stage.id, {
        victory, stars, accuracy, duration, maxCombo:S.maxCombo
      });
    } else {
      WR.state.stats.sessions = (WR.state.stats.sessions || 0) + 1;
      WR.state.stats.timeSpent = (WR.state.stats.timeSpent || 0) + duration;
      WR.state.stats.maxCombo = Math.max(WR.state.stats.maxCombo || 0, S.maxCombo);
      if (victory && accuracy >= 100 && S.answered >= 8) WR.state.stats.perfect = (WR.state.stats.perfect || 0) + 1;
      WR.save();
    }
    const replay = stage && !firstClear;
    const rewardScale = replay ? .4 : 1;
    const bossBonus = cfg.boss ? 12 : 0;
    const baseXp = S.correct * (cfg.boss ? 9 : 8) + (victory ? 20 + bossBonus : 4);
    const baseCoins = S.correct * 2 + (victory ? stars * 5 + bossBonus : 0);
    const xp = Math.max(0, Math.round(baseXp * rewardScale));
    const coins = Math.max(0, Math.round(baseCoins * rewardScale));
    if (xp) WR.addXp(xp, { silent:true });
    if (coins) WR.addCoins(coins, { silent:true });
    WR.checkAchievements();
    WR.updateShell(WR.hashParam());
    if (victory) WR.audio.victory(); else WR.audio.defeat();
    renderResult({ cfg, victory, stars, accuracy, duration, xp, coins, firstClear });
    if (victory) setTimeout(() => WR.fxBurst(window.innerWidth/2, window.innerHeight*.4), 250);
  }
  function renderResult(r){
    const battle = WR.$('#battle-screen');
    if (!battle) return;
    const cfg = r.cfg;
    const stage = cfg.stage;
    let next = null;
    if (stage && r.victory){
      next = WR.STAGES.find(s => s.zoneId === stage.zoneId && s.no === stage.no + 1);
      if (!next && stage.zoneId < 8) next = WR.STAGES.find(s => s.zoneId === stage.zoneId + 1 && s.no === 1);
    }
    const words = S.results.map(x => `<div class="result-word"><b>${esc(x.w)}</b><span class="${x.correct ? 'rw-ok' : 'rw-bad'}">${x.correct ? '✓' : '✗'}</span></div>`).join('');
    const title = r.victory ? 'VICTORY' : 'DEFEAT';
    const kicker = cfg.boss && r.victory ? 'BOSS DEFEATED' : r.victory ? (stage ? 'STAGE CLEAR' : 'BATTLE CLEAR') : 'BATTLE OVER';
    const sub = r.victory
      ? (stage ? `${WR.zoneById(stage.zoneId).name} · ${stage.name} 已通过` : `${cfg.title} · 完成`)
      : (S.playerHP <= 0
        ? 'HP 归零。调整一下，再来一次。'
        : S.enemyHP > 0 ? `题目答完了，但敌人还剩 ${Math.ceil(S.enemyHP)} HP。再练一轮。` : '这次没有打完。');
    const starsHTML = [1,2,3].map(n => `<svg class="${n <= r.stars ? 'on' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>`).join('');
    const nextBtn = next ? `<a class="btn btn-primary" href="#/battle/${next.id}">${icon('arrowRight',15)} ${next.zoneId !== stage.zoneId ? '进入下一区域' : '下一关'}</a>` : '';
    const backHash = stage ? `#/map/${stage.zoneId}` : '#/home';
    const nextZone = stage && stage.no === 6 && stage.zoneId < 8 ? WR.zoneById(stage.zoneId + 1) : null;
    const overlay = `<div class="battle-result" id="battle-result">
      <div class="result-card">
        <div class="result-kicker">${kicker}</div>
        <h2 class="result-title ${r.victory ? '' : 'defeat'}">${title}</h2>
        <div class="result-sub">${esc(sub)}</div>
        <div class="result-stars">${starsHTML}</div>
        <div class="result-stats">
          <div class="result-stat"><b>${r.accuracy}%</b><span>正确率</span></div>
          <div class="result-stat teal"><b>${S.maxCombo}</b><span>最高连击</span></div>
          <div class="result-stat"><b>${S.correct}/${S.answered}</b><span>答对 / 已答</span></div>
          <div class="result-stat gold"><b>${fmtTime(r.duration)}</b><span>用时</span></div>
        </div>
        <div class="result-rewards">
          <span class="reward-pill">${icon('zap',13)} +${r.xp} XP</span>
          <span class="reward-pill">${icon('coin',13)} +${r.coins} 金币</span>
          ${!r.firstClear ? `<span class="reward-pill" style="opacity:.6">重复挑战 · 40% 奖励</span>` : ''}
        </div>
        ${r.victory && nextZone ? `<div class="tag teal" style="margin-bottom:8px">${icon('flag',11)} 已解锁 ${esc(nextZone.name)}</div>` : ''}
        <div class="result-words">${words || '<div class="tiny dim center" style="padding:8px">没有已答题目</div>'}</div>
        <div class="result-actions">
          <button class="btn" data-act="retry">${icon('refresh',14)} 再来一次</button>
          <a class="btn" href="${backHash}">${icon('map',14)} 返回地图</a>
          ${nextBtn}
          <a class="btn btn-ghost" href="#/home">营地</a>
        </div>
      </div>
    </div>`;
    battle.insertAdjacentHTML('beforeend', overlay);
    const result = WR.$('#battle-result');
    if (result){
      const retry = result.querySelector('[data-act="retry"]');
      if (retry) retry.addEventListener('click', () => { WR.Battle.start(S.params); });
    }
  }

  /* ---------------- start / stop ---------------- */
  function start(param){
    stop();
    const cfg = buildConfig(param);
    const view = WR.$('#view');
    if (!view) return;
    if (!cfg){
      view.innerHTML = `<div class="empty">${icon('alert',38)}<p>没有找到这场战斗。</p><a class="btn" href="#/map">返回地图</a></div>`;
      return;
    }
    S.active = true;
    S.started = false;
    S.ended = false;
    S.locked = false;
    S.params = String(param || '');
    S.config = cfg;
    S.questions = buildQuestions(cfg);
    S.index = 0;
    S.playerMaxHP = cfg.playerMaxHP;
    S.playerHP = cfg.playerMaxHP;
    S.enemyMaxHP = cfg.enemyMaxHP;
    S.enemyHP = cfg.enemyMaxHP;
    S.combo = 0;
    S.maxCombo = 0;
    S.correct = 0;
    S.answered = 0;
    S.results = [];
    S.timeLeft = 0;
    S.duration = 1;
    S.usedHint = false;
    S.usedFreeze = false;
    S.revealed = [];
    S.globalLeft = (cfg.timeAttack || 0) * 1000;
    S.globalDuration = S.globalLeft;
    S.startedAt = Date.now();
    view.innerHTML = battleHTML(cfg);
    renderQuestion();
    updateHUD();
    updateProgress();
    const introStart = WR.$('#intro-start');
    if (introStart) introStart.addEventListener('click', begin);
    const quit = WR.$('#battle-quit');
    if (quit) quit.addEventListener('click', quitBattle);
    const items = WR.$('#battle-items');
    if (items) items.addEventListener('click', e => {
      const btn = e.target.closest('[data-item]');
      if (btn) useItem(btn.dataset.item);
    });
    WR.audio.open();
    if (cfg.kind === 'quick' && cfg.words.length === 0){
      WR.toast('没有可用的词', '先去词库或主线里打几个词', 'bad', 'alert');
    }
  }
  function begin(){
    if (S.started || S.ended || !S.active) return;
    S.started = true;
    S.startedAt = Date.now();
    const intro = WR.$('#battle-intro');
    if (intro) intro.remove();
    if (S.config.timeAttack){
      S.globalLeft = S.config.timeAttack * 1000;
      clearInterval(S.globalId);
      S.globalId = setInterval(globalTick, 100);
    }
    bindKeys();
    startQuestionFresh();
    WR.audio.open();
  }
  function startQuestionFresh(){
    S.locked = false;
    renderQuestion();
  }
  function bindKeys(){
    if (S.keyHandler) document.removeEventListener('keydown', S.keyHandler);
    S.keyHandler = e => {
      if (!S.active || !S.started || S.ended || S.locked) return;
      if (WR.isModalOpen && WR.isModalOpen()) return;
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (S.currentQ && S.currentQ.type === 'spell'){
        if (e.key === 'Enter'){ e.preventDefault(); submitSpell(); }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= 4) submitAnswer(n - 1);
    };
    document.addEventListener('keydown', S.keyHandler);
  }
  function stop(){
    clearInterval(S.timerId);
    clearInterval(S.globalId);
    clearTimeout(S.advanceTimer);
    S.timerId = S.globalId = S.advanceTimer = null;
    if (S.keyHandler){ document.removeEventListener('keydown', S.keyHandler); S.keyHandler = null; }
    WR.TTS.stop();
    S.active = false;
    S.started = false;
    S.ended = true;
    S.locked = true;
  }
  function quitBattle(){
    stop();
    location.hash = S.config ? S.config.backHash : '#/map';
  }

  WR.Battle = {
    start, stop, begin,
    isActive: () => S.active,
    quit: quitBattle,
    state: S
  };
})();
