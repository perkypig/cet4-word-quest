/* ============================================================
   App bootstrap: onboarding / shop / word detail / import-export
   ============================================================ */
(function(){
  const WR = window.WR;
  const { esc, icon, fmt, dayKey } = WR;

  const MODE_INFO = {
    standard: ['标准战', '选择题为主，适合第一次遇到这些词。'],
    speed: ['极速战', '每题 9 秒，答得越快伤害越高。'],
    spell: ['拼写战', '看中文和音标，把单词完整输入。'],
    listen: ['听音战', '只播放发音，从四个释义里选出正确的。'],
    mixed: ['混战', '选择、反向、拼写、听音随机出现。'],
    boss: ['BOSS 战', '16 题高压连战，Boss 血量更厚、攻击更疼。']
  };
  const ITEMS = {
    hint: { name:'提示卷轴', desc:'选择题排除两个错误选项；拼写题揭示两个字母。', price:30, icon:'bulb' },
    freeze: { name:'时间冻结', desc:'暂停本题倒计时 6 秒，喘口气再答。', price:45, icon:'snow' },
    heal: { name:'词灵药水', desc:'立即恢复 30 HP，把战线再拖长一点。', price:60, icon:'potion' }
  };

  /* ---------------- stage briefing ---------------- */
  WR.openStageBrief = function(stageId){
    const stage = WR.stageById(stageId);
    if (!stage) return;
    const zone = WR.zoneById(stage.zoneId);
    const unlocked = WR.isStageUnlocked(stage);
    const stars = WR.stageStars(stage.id);
    const info = MODE_INFO[stage.mode] || ['战斗', ''];
    const words = stage.words.slice(0, 8);
    const body = `
      <div class="row" style="gap:16px;align-items:flex-start">
        <div style="width:96px;flex:none;filter:drop-shadow(0 8px 14px rgba(0,0,0,.4))">${WR.monsterSVG(zone.monster)}</div>
        <div class="grow">
          <div class="row wrap" style="gap:6px"><span class="tag gold">ZONE 0${zone.id}</span><span class="tag ${stage.isBoss?'coral':'teal'}">${info[0]}</span><span class="tag dim">${stage.words.length} 词</span></div>
          <h3 style="font-size:22px;margin:9px 0 3px">${esc(stage.name)}</h3>
          <p class="small muted" style="line-height:1.7">${esc(info[1])}</p>
          <div class="row" style="margin-top:8px;gap:5px">${[1,2,3].map(n => `<span style="color:${n<=stars?'var(--gold)':'#33496a'}">${icon('star',18)}</span>`).join('')}<span class="mono tiny dim" style="margin-left:5px">BEST ${stars}/3</span></div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="tiny mono dim" style="letter-spacing:.12em;margin-bottom:7px">WORD POOL PREVIEW</div>
      <div class="row wrap" style="gap:5px">${words.map(w => `<span class="tag dim">${esc(w.w)}</span>`).join('')}${stage.words.length>8?`<span class="tag dim">+${stage.words.length-8}</span>`:''}</div>
      <div class="row between" style="margin-top:14px"><span class="tiny dim">胜利条件</span><span class="small">在 HP 归零前击败 ${esc(stage.isBoss?zone.bossName:WR.monsterName(zone.monster))}</span></div>
      <div class="row between" style="margin-top:6px"><span class="tiny dim">奖励</span><span class="small gold">+XP · +金币 · 计入 SRS</span></div>`;
    const foot = unlocked
      ? `<button class="btn" data-modal-close>取消</button><a class="btn btn-primary" href="#/battle/${stage.id}" onclick="WR.closeModal()">${icon('sword',15)} 开始战斗</a>`
      : `<button class="btn" data-modal-close>关闭</button><span class="tag dim">${icon('lock',11)} 先通关上一关</span>`;
    WR.modal({ title:`${zone.name} · ${stage.no}/6`, sub: stage.isBoss ? `BOSS：${zone.bossName}` : 'STAGE BRIEFING', body, foot, wide:true });
  };

  /* ---------------- word detail ---------------- */
  WR.openWord = function(wordKey){
    const w = WR.wordByKey(wordKey);
    if (!w) return;
    const s = WR.wordState(w);
    const box = s ? (s.box || 0) : 0;
    const fav = !!(s && s.fav);
    const due = !s || !s.seen ? '未学习' : (s.due <= Date.now() ? '现在到期' : `${Math.max(1, Math.ceil((s.due-Date.now())/86400000))} 天后`);
    const isIelts = WR.examId === 'ielts';
    const hasLn = WR.hasLnDetail(w.w);
    const ielts = isIelts ? WR.ieltsDetail(w.w) : null;
    const hasIelts = !!ielts;
    const body = `
      <div class="word-detail-hero">
        <div class="grow">
          <div class="wd-word">${esc(w.w)}</div>
          <div class="wd-phone">${WR.phoneHtml(w.phone) || '暂无音标'}</div>
        </div>
        <div class="wd-actions">
          <button class="icon-btn" data-act="speak" title="朗读单词">${icon('volume', 15)}</button>
          <button class="icon-btn" data-act="fav" title="${fav?'取消收藏':'收藏'}" style="color:${fav?'var(--coral)':''}">${icon('heart', 15)}</button>
        </div>
      </div>
      <div class="wd-meaning">${WR.posHtml(w.meaning || w.short || '', 'stack')}</div>
      <div class="row wrap" style="gap:5px">
        <span class="tag ${w.tier===1?'teal':w.tier===2?'gold':'coral'}">${w.tier===1?'基础':w.tier===2?'进阶':'挑战'}</span>
        <span class="tag dim">词频 #${w.rank>=99999?'—':fmt(w.rank)}</span>
        ${WR.hasLnDetail(w.w) ? '<span class="tag gold">高频真题</span>' : ''}
        <span class="tag ${box>=5?'teal':'dim'}">MASTERY ${box}/6</span>
        <span class="tag ${due==='现在到期'?'coral':'dim'}">${due}</span>
      </div>
      ${(hasLn || hasIelts) ? `<div class="tabs wd-tabs" role="tablist"><button class="tab active" type="button" data-act="wd-tab" data-tab="detail">详情</button><button class="tab" type="button" data-act="wd-tab" data-tab="${hasLn?'sents':'examples'}">${hasLn?'真题':'例句'}</button></div><div class="wd-tab-panel" data-panel="detail">${hasLn?'<div data-ln-detail><div class="wd-ln-loading dim">加载中…</div></div>':renderIeltsDetail(ielts)}</div><div class="wd-tab-panel" data-panel="${hasLn?'sents':'examples'}" hidden>${hasLn?'<div data-ln-sents><div class="wd-ln-loading dim">加载中…</div></div>':renderIeltsExamples(w)}</div>` : `<div class="wd-block wd-ln-gloss"><b>${esc(w.phone || '词义')}</b><span>${esc(w.meaning || w.short || '')}</span></div>`}
      <div class="wd-stats">
        <div class="wd-stat"><b>${s?s.seen||0:0}</b><span>出现次数</span></div>
        <div class="wd-stat"><b style="color:var(--teal)">${s?s.ok||0:0}</b><span>答对</span></div>
        <div class="wd-stat"><b style="color:var(--coral)">${s?s.bad||0:0}</b><span>答错</span></div>
        <div class="wd-stat"><b>${box}</b><span>SRS BOX</span></div>
      </div>
      <div class="divider"></div>
      <div class="row wrap" style="gap:7px">
        <button class="btn btn-small" data-act="review">${icon('refresh',13)} 现在复习</button>
        <button class="btn btn-small btn-teal" data-act="master">${icon('check',13)} 标记已掌握</button>
        <button class="btn btn-small btn-ghost" data-act="reset">${icon('trash',13)} 重置记忆</button>
      </div>`;
    const foot = `<button class="btn" data-modal-close>关闭</button>`;
    const root = WR.modal({ title:'词条详情', sub:`LEXICON · ${esc(w.w)}`, body, foot, wide:true, onOpen:(root) => {
      const boxEl = root.querySelector('.modal');
      boxEl.addEventListener('click', e => {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === 'wd-tab') { const name = btn.dataset.tab; boxEl.querySelectorAll('[data-act="wd-tab"]').forEach(tab => tab.classList.toggle('active', tab === btn)); boxEl.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== name; }); }
        if (act === 'speak') WR.TTS.speak(w.w, { rate: WR.state.settings.ttsRate });
        if (act === 'speak-ex') WR.TTS.speak(w.ex, { rate: WR.state.settings.ttsRate * 0.92 });
        if (act === 'fav'){
          const ws = WR.ensureWordState(w);
          ws.fav = !ws.fav;
          WR.save(); WR.openWord(w.w); WR.toast('收藏', ws.fav ? '已加入收藏' : '已取消收藏', 'good', 'heart');
        }
        if (act === 'review'){
          const ws = WR.ensureWordState(w);
          ws.seen = Math.max(1, ws.seen || 0); ws.due = 0; ws.last = Date.now();
          WR.save(); WR.openWord(w.w); WR.toast('已加入复习', '这个词会出现在今日复习队列里', 'good', 'refresh');
        }
        if (act === 'master'){
          const ws = WR.ensureWordState(w);
          ws.box = 6; ws.seen = Math.max(1, ws.seen || 0); ws.ok = Math.max(1, ws.ok || 0);
          ws.due = Date.now() + 30*86400000; ws.last = Date.now();
          WR.save(); WR.checkAchievements(); WR.openWord(w.w);
          WR.toast('已掌握', `${w.w} · SRS BOX 6`, 'good', 'check');
        }
        if (act === 'reset'){
          delete WR.state.words[w.w.toLowerCase()];
          WR.save(); WR.openWord(w.w);
          WR.toast('已重置', `${w.w} 回到未学习状态`, 'bad', 'refresh');
        }
        if (act === 'ln-expand') {
          const section = btn.closest('[data-ln-sents]');
          const list = section && section.querySelector('.wd-ln-list');
          if (list) { const expanded = list.dataset.expanded === '1'; list.dataset.expanded = expanded ? '0' : '1'; list.querySelectorAll('.wd-ln-sentence').forEach((item, i) => { if (i >= 2) item.hidden = expanded; }); btn.textContent = expanded ? `展开全部 ${btn.dataset.total} 条` : '收起'; }
        }
        if (act === 'ln-note') { const panel = btn.closest('.wd-ln-actions')?.nextElementSibling; if (panel) { const open = panel.hidden; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? '收起详解' : '本句详解'; } }
        if (act === 'ln-speak') { const sentence = btn.dataset.en; if (sentence) WR.TTS.speak(sentence, { rate: WR.state.settings.ttsRate * 0.92 }); }
      });
      if (hasLn) {
        WR.loadLnDetail(w.w, data => {
        if (!root.isConnected || !root.classList.contains('open')) return;
        const detailTarget = root.querySelector('[data-ln-detail]'), sentTarget = root.querySelector('[data-ln-sents]');
        if (!data) { if(detailTarget) detailTarget.innerHTML='<div class="wd-empty">完整详解数据抓取中，稍后再来</div>'; if(sentTarget) sentTarget.innerHTML='<div class="wd-empty">暂无真题例句</div>'; return; }
        if(detailTarget) detailTarget.innerHTML = renderCETDetail(data, w);
        if (!sentTarget) return;
        if (!Array.isArray(data.sents) || !data.sents.length) { sentTarget.innerHTML='<div class="wd-empty">暂无真题例句</div>'; return; }
        const sentences = data.sents.map(item => {
          const en = String(item.en || '');
          const escaped = esc(en);
          const re = new RegExp(esc(w.w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*', 'gi');
          const highlighted = escaped.replace(re, match => `<mark class="wd-ln-hit">${match}</mark>`);
          return `<article class="wd-ln-sentence"><div class="wd-ln-meta"><span>${esc(item.src || '')}</span>${item.cefr ? `<span class="tag teal">${esc(item.cefr)}</span>` : ''}</div><div class="wd-ln-en">${highlighted}</div><div class="wd-ln-zh dim">${esc(item.zh || '')}</div><div class="wd-ln-actions">${item.note || item.sense || item.pos ? `<button type="button" class="btn btn-small btn-ghost wd-ln-note-btn" data-act="ln-note" aria-expanded="false">本句详解</button>` : ''}<button type="button" class="btn btn-small btn-ghost" data-act="ln-speak" data-en="${esc(en)}">${icon('volume',13)} 朗读</button></div>${item.note || item.sense || item.pos ? `<div class="wd-ln-analysis" hidden><div class="wd-ln-analysis-head"><span class="wd-ln-analysis-label">本句释义</span><span class="wd-ln-analysis-zh">${esc(item.sense||'')}</span><span class="wd-ln-analysis-pos">${esc(item.pos||'')}</span></div>${item.note?`<p class="wd-ln-analysis-text">${esc(item.note)}</p>`:''}</div>`:''}</article>`;
        }).join('');
        sentTarget.innerHTML = `<div class="wd-ln-title">真题例句 · ${data.sents.length} 条</div><div class="wd-ln-list" data-expanded="0">${sentences}</div>${data.sents.length > 2 ? `<button type="button" class="btn btn-small wd-ln-expand" data-act="ln-expand" data-total="${data.sents.length}">展开全部 ${data.sents.length} 条</button>` : ''}`;
        sentTarget.querySelectorAll('.wd-ln-sentence').forEach((item, i) => { if (i >= 2) item.hidden = true; });
        });
      }
    }});
  };

  function escHtml(value){ return esc(value == null ? '' : String(value)); }
  function block(title, content){ return content ? `<section class="wd-block"><div class="wd-ln-title">${title}</div>${content}</section>` : ''; }
  function renderCETDetail(data, w){
    const d=data.dict; if(!d) return `<div class="wd-ln-gloss"><b>${escHtml(data.pos)}</b><span>${escHtml(data.gloss)}</span></div><div class="wd-empty">完整详解数据抓取中，稍后再来</div>`;
    let out=`<div class="wd-meta">${d.cefr?`<span class="chip wd-meta-cefr">${escHtml(d.cefr)}</span>`:''}${d.freq!=null?`<span class="wd-meta-freq">热度 ${escHtml(d.freq)}</span>`:''}${d.ipa_syll?`<span class="wd-meta-ipa">${escHtml(d.ipa_syll)}</span>`:''}</div>`;
    out+=block('词义',(d.senses||[]).map(x=>`<article class="wd-def"><div class="wd-def-head"><span class="wd-def-no">${escHtml(x.no)}</span><span class="wd-def-zh">${escHtml(x.zh)}</span><span class="wd-def-pos">${escHtml(x.pos)}</span>${x.cefr?`<span class="chip wd-def-cefr">${escHtml(x.cefr)}</span>`:''}<span class="wd-def-per">${escHtml(x.per)}</span></div>${x.en?`<div class="wd-def-en">${escHtml(x.en)}</div>`:''}${x.anal?`<div class="wd-def-anal">${escHtml(x.anal)}</div>`:''}</article>`).join(''));
    out+=block('发音',(d.sylls||[]).length?`<table class="wd-pron"><thead><tr><th>音节</th><th>发音</th><th>记忆</th></tr></thead><tbody>${d.sylls.map(x=>`<tr><td>${escHtml(x.s)}</td><td>${escHtml(x.ipa)}</td><td>${escHtml(x.hint)}</td></tr>`).join('')}</tbody></table>`:'');
    out+=block('派生词',(d.derived||[]).map(x=>`<div class="wd-form"><div class="wd-form-head"><b>${escHtml(x.w)}</b><span class="wd-form-zh">${escHtml(x.zh)}</span></div>${listHtml(x.a)}</div>`).join(''));
    out+=block('常用短语',(d.phrases||[]).length?(function(){
      const groups = new Map();
      for (const x of d.phrases){ const g=(x.g||'').trim(); const cat=g.split(' ')[0]||'常用'; if(!groups.has(cat)) groups.set(cat, []); groups.get(cat).push(x); }
      let h='';
      for (const [cat, items] of groups){
        h+=`<div class="wd-phr-cat">${escHtml(cat)}</div>`;
        for (const x of items) h+=`<div class="wd-form"><div class="wd-form-head"><b>${escHtml(x.p||x.g)}</b><span class="wd-form-zh">${escHtml(x.zh)}</span></div>${listHtml(x.a)}</div>`;
      }
      return h;
    })():'');
    out+=block('同反义词',(d.synant||[]).map(x=>`<div class="wd-synant ${x.t==='反'?'is-ant':''}"><span class="wd-synant-type ${x.t==='反'?'ant':''}">${escHtml(x.t)}</span><b>${escHtml(x.w)}</b><span>${escHtml(x.d)}</span></div>`).join(''));
    out+=block('跨考试',d.stats?`<div class="wd-stats">${Object.entries(d.stats).map(([k,v])=>`<div class="wd-stats-item"><span>${escHtml(k)}</span><b>${escHtml(v)}</b></div>`).join('')}</div>`:'');
    if(w.ex) out+=block('例句',`<div class="wd-ln-en">“${escHtml(w.ex)}”</div>${w.exCn?`<div class="wd-ln-zh dim">${escHtml(w.exCn)}</div>`:''}<div class="wd-ln-actions"><button type="button" class="btn btn-small btn-ghost" data-act="speak-ex">${icon('volume',13)} 朗读例句</button></div>`);
    if(w.phrase) out+=block('常用搭配',`<div class="wd-form"><div class="wd-form-head"><b>${escHtml(w.phrase)}</b><span class="wd-form-zh">${escHtml(w.phraseCn || '')}</span></div></div>`); return out||'<div class="wd-empty">暂无详细数据</div>';
  }
  function listHtml(items){return items&&items.length?`<ul class="wd-form-a">${items.map(x=>`<li>${escHtml(x)}</li>`).join('')}</ul>`:'';}
  function renderIeltsDetail(d){let out='';
    out+=block('英文释义',(d.en||[]).map(x=>`<div class="wd-def-en-row"><span class="chip wd-pos-chip">${escHtml(x.pos)}</span><span class="wd-def-en">${escHtml(x.t)}</span></div>`).join(''));
    if(d.memo) out+=block('记忆法',`<div class="wd-ln-analysis wd-analysis"><div class="wd-ln-analysis-head"><span class="wd-ln-analysis-label">记忆法</span></div><p class="wd-ln-analysis-text">${escHtml(d.memo)}</p></div>`);
    out+=block('同义词',(d.syn||[]).map(x=>`<div class="wd-syn"><span class="wd-pos-chip">${escHtml(x.pos)}</span><b>${escHtml(x.w)}</b><span>${escHtml(x.cn)}</span></div>`).join(''));
    if(d.ant) out+=block('反义词',`<div class="wd-ant-row"><span class="wd-synant-type ant">反</span><b>${escHtml(d.ant)}</b></div>`);
    out+=block('同根词',(d.rel||[]).map(x=>`<div class="wd-rel"><span class="wd-pos-chip">${escHtml(x.pos)}</span><b>${escHtml(x.w)}</b><span>${escHtml(x.cn)}</span></div>`).join(''));
    out+=block('常用搭配',(d.phrs||[]).map(x=>`<div class="wd-form"><div class="wd-form-head"><b>${escHtml(x.p)}</b><span class="wd-form-zh">${escHtml(x.zh)}</span></div></div>`).join('')); return out||'<div class="wd-empty">暂无详细数据</div>';
  }
  function renderIeltsExamples(w){const out=`${w.ex?block('例句',`<div class="wd-ln-en">${escHtml(w.ex)}</div>${w.exCn?`<div class="wd-ln-zh">${escHtml(w.exCn)}</div>`:''}`):''}${w.phrase?block('常用搭配',`<div class="wd-form"><div class="wd-form-head"><b>${escHtml(w.phrase)}</b><span class="wd-form-zh">${escHtml(w.phraseCn)}</span></div></div>`):''}`;return out||'<div class="wd-empty">暂无例句数据</div>';}

  /* ---------------- shop ---------------- */
  function shopBody(){
    const p = WR.state.player;
    return `
      <div class="row between" style="margin-bottom:12px"><span class="small muted">战斗道具会保留在背包里，随时可用。</span><span class="chip gold">${icon('coin',14)} ${fmt(p.coins)}</span></div>
      ${Object.entries(ITEMS).map(([id, item]) => {
        const have = WR.state.inventory[id] || 0;
        const can = p.coins >= item.price;
        return `<div class="shop-row" style="padding:11px;margin-bottom:8px">
          <div class="si" style="width:34px;height:34px">${icon(item.icon,17)}</div>
          <div class="grow"><b style="font-size:12px">${item.name} <span class="mono tiny dim">×${have}</span></b><span style="font-size:12px">${item.desc}</span></div>
          <button class="btn btn-small ${can?'btn-primary':''}" data-buy="${id}" ${can?'':'disabled'}>${icon('coin',12)} ${item.price}</button>
        </div>`;
      }).join('')}
      <div class="tiny dim" style="margin-top:10px">金币来源：战斗、每日任务、成就、升级。补给站只是加速，不买也能通关。</div>`;
  }
  WR.openShop = function(){
    const root = WR.modal({
      title:'补给站', sub:'SUPPLY DEPOT · 用金币换一点容错率', body: shopBody(), wide:false,
      foot:`<button class="btn" data-modal-close>关闭</button>`,
      onOpen:(root) => {
        root.querySelector('.modal').addEventListener('click', e => {
          const btn = e.target.closest('[data-buy]');
          if (!btn) return;
          WR.buyItem(btn.dataset.buy);
        });
      }
    });
  };
  WR.buyItem = function(id){
    const item = ITEMS[id];
    if (!item) return;
    const p = WR.state.player;
    if (p.coins < item.price){ WR.toast('金币不够', `还差 ${item.price - p.coins} 金币`, 'bad', 'coin'); return; }
    p.coins -= item.price;
    WR.addItem(id, 1);
    WR.save();
    WR.audio.coin();
    WR.toast('购买成功', `${item.name} +1`, 'good', item.icon);
    WR.openShop();
    if (WR.updateShell) WR.updateShell(WR.hashParam());
  };

  /* ---------------- save import/export ---------------- */
  WR.exportSave = function(){
    try {
      const blob = new Blob([JSON.stringify(WR.state, null, 2)], { type:'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wordrealm-save-${dayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      WR.toast('导出成功', '存档 JSON 已开始下载', 'good', 'download');
    } catch(e){ WR.toast('导出失败', e.message, 'bad', 'alert'); }
  };
  WR.importSave = function(){
    let input = WR.$('#import-file');
    if (!input){
      input = document.createElement('input');
      input.type = 'file'; input.accept = 'application/json,.json'; input.className = 'hide';
      input.id = 'import-file';
      document.body.appendChild(input);
    }
    input.value = '';
    input.onchange = () => WR.handleImportFile(input.files?.[0]);
    input.click();
  };
  WR.handleImportFile = function(file){
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try { data = JSON.parse(String(reader.result)); }
      catch(e){ WR.toast('导入失败', '文件不是合法的 JSON', 'bad', 'alert'); return; }
      if (!data || !data.player || typeof data.player.level !== 'number' || !data.words){
        WR.toast('导入失败', '这看起来不是词境远征的存档', 'bad', 'alert'); return;
      }
      WR.modal({
        title:'导入存档', sub:'这会覆盖当前进度', narrow:true,
        body:`<p class="small muted" style="line-height:1.8">检测到存档：<b class="gold">${esc(data.player.name || '旅人')}</b> · LV ${data.player.level} · ${fmt(Object.keys(data.words||{}).length)} 个词记录。<br>导入后当前进度会被替换，且无法撤销。</p>`,
        foot:`<button class="btn" data-modal-close>取消</button><button class="btn btn-primary" id="confirm-import">确认导入</button>`,
        onOpen:(root) => {
          root.querySelector('#confirm-import').addEventListener('click', () => {
            WR.replaceState(data);
            WR.closeModal();
            WR.toast('导入成功', '存档已替换，正在重新载入', 'good', 'check');
            setTimeout(() => location.reload(), 650);
          });
        }
      });
    };
    reader.onerror = () => WR.toast('导入失败', '无法读取文件', 'bad', 'alert');
    reader.readAsText(file);
  };
  WR.confirmReset = function(){
    WR.modal({
      title:'清空全部存档？', sub:'DANGER ZONE', narrow:true,
      body:`<p class="small muted" style="line-height:1.8">这会删除等级、词库进度、SRS 记忆、成就、写作与翻译记录。<br><b class="coral">没有云端备份，无法恢复。</b></p>`,
      foot:`<button class="btn" data-modal-close>取消</button><button class="btn btn-danger" id="confirm-reset">我确定，清空</button>`,
      onOpen:(root) => {
        root.querySelector('#confirm-reset').addEventListener('click', () => {
          try { localStorage.removeItem(WR.SAVE_KEY); } catch(e){}
          location.hash = '#/home';
          location.reload();
        });
      }
    });
  };

  /* ---------------- onboarding ---------------- */
  let onboardingShown = false;
  WR.showOnboarding = function(force=false){
    onboardingShown = true;
    const p = WR.state.player;
    const currentGoal = p.dailyGoal || 20;
    const isFirst = !WR.state.onboarding;
    const body = `
      <div class="ob-hero">
        <div class="ob-art"><svg viewBox="0 0 120 140"><use href="#mascot"/></svg></div>
        <div>
          <div class="eyebrow">${isFirst ? 'WELCOME TO WORD REALM' : 'WELCOME BACK'}</div>
          <h2 class="ob-title">把${esc(WR.exam.label)}词汇<br><span>打成一场 RPG</span></h2>
          <p class="ob-desc">主线闯关、Boss 战、连击、成就、SRS 复习${WR.examId==='cet4' ? '，再加上写作竞技场和翻译熔炉' : ''}。所有进度自动保存在本机。</p>
        </div>
      </div>
      <div class="ob-features">
        <div class="ob-feature"><div class="ob-ico">${icon('sword',18)}</div><b>战斗记忆</b><span>答对造成伤害，答错被反击。连击越高，记得越牢。</span></div>
        <div class="ob-feature"><div class="ob-ico teal">${icon('refresh',18)}</div><b>遗忘曲线</b><span>每个词有 0–6 级记忆盒，到期自动进入复习队列。</span></div>
        ${WR.examId==='cet4' ? '<div class="ob-feature"><div class="ob-ico violet">'+icon('pen',18)+'</div><b>写作 / 翻译</b><span>18 篇作文题、18 组翻译训练，本地批改 + 范文对照。</span></div>' : '<div class="ob-feature"><div class="ob-ico violet">'+icon('book',18)+'</div><b>'+fmt(WR.PLAYABLE_TOTAL)+' 词库</b><span>核心词汇全收录，例句与释义随词卡走。</span></div>'}
      </div>
      <div class="divider"></div>
      <label class="ob-label">你的称呼</label>
      <input class="input" id="ob-name" maxlength="12" placeholder="旅人" value="${esc(isFirst ? '' : (p.name || ''))}" autocomplete="off">
      <label class="ob-label" style="margin-top:15px">每日目标</label>
      <div class="ob-goals" id="ob-goals">
        ${[10,20,30,50].map(n => `<button class="ob-goal ${n===currentGoal?'active':''}" data-goal="${n}">${n} 词<span>/ 天</span></button>`).join('')}
      </div>
      <div class="ob-note">${icon('info',13)} 词库 ${fmt(WR.WORD_TOTAL)} 个 ${esc(WR.exam.label)} 词条 · 无账号 · 无广告 · 可导出存档</div>`;
    const root = WR.modal({
      title:'', sub:'', body, wide:true, closable:!isFirst,
      foot:`${isFirst?'':'<button class="btn" data-modal-close>返回</button>'}<button class="btn btn-primary btn-large" id="ob-start">${icon('play',16)} ${isFirst?'开始冒险':'保存并返回'}</button>`,
      onOpen:(root) => {
        let goal = currentGoal;
        const goals = root.querySelectorAll('.ob-goal');
        goals.forEach(g => g.addEventListener('click', () => {
          goal = Number(g.dataset.goal);
          goals.forEach(x => x.classList.toggle('active', x === g));
        }));
        const start = root.querySelector('#ob-start');
        start.addEventListener('click', () => {
          const nameEl = root.querySelector('#ob-name');
          const name = (nameEl.value || '').trim().slice(0,12);
          WR.state.player.name = name || (isFirst ? '旅人' : (WR.state.player.name || '旅人'));
          WR.state.player.dailyGoal = goal;
          WR.state.onboarding = true;
          WR.save();
          WR.closeModal();
          WR.audio.levelUp();
          WR.toast('欢迎来到词境', `${WR.state.player.name} · 每日目标 ${goal} 词`, 'achievement', 'spark');
          WR.updateShell(WR.hashParam());
          WR.render();
        });
        setTimeout(() => { const n = root.querySelector('#ob-name'); if (n && isFirst) n.focus(); }, 60);
      }
    });
  };
  WR.reshowOnboarding = function(){ WR.closeModal(); setTimeout(() => WR.showOnboarding(false), 60); };

  /* ---------------- settings apply ---------------- */
  function applySettings(){
    WR.audio.setEnabled(WR.state.settings.sound !== false);
    WR.audio.setVolume(0.22);
    document.documentElement.classList.toggle('reduce-motion', !!WR.state.settings.reduceMotion);
  }
  WR.applySettings = applySettings;

  /* ---------------- boot ---------------- */
  function boot(){
    if (!window[WR.exam.wordsVar] || !window[WR.exam.wordsVar].length){
      const view = WR.$('#view');
      if (view) view.innerHTML = '<div class="empty">词库数据没有加载成功，请确认 assets/js/words.js 存在。</div>';
      const bootEl = WR.$('#boot'); if (bootEl) bootEl.classList.add('done');
      return;
    }
    applySettings();
    WR.ensureDaily();
    WR.render();
    setTimeout(() => {
      const bootEl = WR.$('#boot');
      if (bootEl) bootEl.classList.add('done');
    }, 650);
    if (!WR.state.onboarding && !onboardingShown){
      setTimeout(() => WR.showOnboarding(), 950);
    }
  }

  /* keyboard shortcuts */
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented) return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === '/'){
      e.preventDefault();
      if (WR.hashParam().name === 'codex') WR.codexFocus();
      else location.hash = '#/codex';
    }
  });

  /* audio for buttons */
  document.addEventListener('click', e => {
    const shareButton = e.target.closest('[data-share-game]');
    if (!shareButton) return;
    const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
    if (isLocal) {
      WR.modal({
        title: '先发布，再邀请好友',
        sub: 'SHARE WORD REALM',
        body: '<p>现在打开的是你电脑上的本地地址，微信好友无法访问。</p><p>发布到 HTTPS 网站后，点右上角分享按钮就能复制链接；在微信里打开后，也可以用右上角菜单转发给好友。</p>',
        foot: '<button class="btn btn-primary" data-modal-close>知道了</button>'
      });
      return;
    }
    const url = location.href;
    const shareData = { title: '词境远征 · WORD REALM', text: `来和我一起闯关背 ${WR.exam.label} 单词！`, url };
    if (navigator.share) {
      navigator.share(shareData).catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => WR.toast('链接已复制，发给微信好友即可')).catch(() => {
        WR.modal({title:'分享给好友',sub:'SHARE WORD REALM',body:`<p>复制下面的链接，再粘贴到微信聊天中：</p><input class="input" readonly value="${WR.esc(url)}" onclick="this.select()">`,foot:'<button class="btn btn-primary" data-modal-close>完成</button>'});
      });
    } else {
      WR.modal({title:'分享给好友',sub:'SHARE WORD REALM',body:`<p>复制下面的链接，再粘贴到微信聊天中：</p><input class="input" readonly value="${WR.esc(url)}" onclick="this.select()">`,foot:'<button class="btn btn-primary" data-modal-close>完成</button>'});
    }
  });

  /* audio for buttons */
  document.addEventListener('click', e => {
    if (e.target.closest('.btn, .filter-chip, .ob-goal, .node-btn, .answer-btn, .item-btn')) {
      try { WR.audio.click(); } catch(err){}
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
