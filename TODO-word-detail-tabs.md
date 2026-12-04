# 任务：词条详情 Modal 改造（详情/真题 tab + 按钮修复 + 详解样式 + IELTS 详情）

静态单词闯关应用，纯前端、file:// 兼容（数据必须来自 window 全局变量或 <script> 动态加载，禁止 fetch 词数据）。
所有改动只涉及以下文件，不要动其他文件：

- `assets/js/app.js` —— `WR.openWord` 模板与交互（第 1257 行附近起，"词条详情" modal）
- `assets/css/views.css` —— 词条详情样式（`.wd-*` 区，从第 384 行起）
- `assets/js/core.js` —— 新增 IELTS_DETAIL 查询 helper
- `index.html` —— 数据 script 列表
- `sw.js` —— 缓存版本

## 1. core.js：新增 IELTS 详情 helper

仿照现有 `WR.hasLnDetail` / `WR.loadLnDetail`（core.js 第 156 行附近），在 `// ── 真题详解(Lazynote 数据)` 区块后加：

```js
// ── 雅思词条详情(kajweb 数据)
WR.ieltsDetail = word => (window.IELTS_DETAIL || {})[word] || null;
WR.hasIeltsDetail = word => !!(window.IELTS_DETAIL || {})[word];
```

## 2. index.html

在 `<script src="assets/data/ielts-words.js"></script>` 后面加一行：
```html
<script src="assets/data/ielts-detail.js"></script>
```

## 3. sw.js

- `CACHE_NAME` 从 `'word-realm-v3'` 改为 `'word-realm-v4'`
- APP_FILES 数组中 `'assets/data/ielts-words.js',` 后加 `'assets/data/ielts-detail.js',`

## 4. 数据形状（已验证，按此渲染，全部字段可能缺失，逐个判空）

CET4（window.LN_DETAIL[word]，动态 <script> 加载，已有 loadLnDetail）：
```
{ pos, gloss, n,
  sents: [{ src, cefr, en, zh, sense, pos, note }],
  dict: {
    cefr: "B2", freq: 772, ipa_syll: "/əˈbændən/ · 3 个音节 · 重音第二音节",
    senses: [{ no:"义项 1", zh, pos, cefr, per:"45%", en, anal }],
    sylls: [{ s:"a", ipa:"/ə/", hint }],
    derived: [{ w, zh, a:["说明1","说明2"] }],
    phrases: [{ g:"完全放弃类 abandon ship", p:"abandon ship", zh, a:["说明"] }],
    synant: [{ g:"义项 1 离弃…", t:"同"|"反", w, d }],
    stats: { "CET4":16, "CET6":22, "考研":9 }
  } }
```

IELTS（window.IELTS_DETAIL[word]，静态同步可用）：
```
{ en: [{ pos:"v", t:"to leave someone, especially…" }],
  memo: "a + band(乐队) + on → 乐队解散，放弃演出 → 放弃",   // 可缺
  syn: [{ pos:"n", cn:"狂热；放任", w:"loose, mania" }],        // 可缺
  ant: "reclaim",                                              // 字符串，可缺
  rel: [{ pos:"adj", w:"abandoned", cn:"被抛弃的" }],
  exs: [{ en, zh }],                                           // 可缺
  phrs: [{ p:"with abandon", zh:"恣意地" }] }
```
IELTS 词表行 window.IELTS_WORDS[i] = [word, ipa, meaning(纯中文), short, ex, exCn, phrase, …]。

## 5. app.js：WR.openWord 改造

保留现有 hero 区原样（.wd-hero / .wd-meaning / .wd-tags / .wd-stats / .wd-actions，含 TTS 朗读、收藏、生词本按钮）。把 hero 之后的所有内容（现在直接堆的 .wd-ln-gloss + 真题卡片）改成 tab 结构：

### tab 条
用现有 CSS 类 `.tabs` / `.tab`（views.css 425-428 行已有，金色下划线风格）：
- CET4 且有 LN_DETAIL：tab = `详情`、`真题`
- IELTS 且有 IELTS_DETAIL：tab = `详情`、`例句`
- 两者都没有：不显示 tab 条，直接显示兜底内容（.wd-ln-gloss 的 pos + 词表释义，现有逻辑）

tab 点击切换：button 加 `.active`，对应 panel 去掉 `hidden`。每次 openWord 打开时重置到第一个 tab。用 modal 内事件委托（data-act="wd-tab" + data-tab 属性）实现，和现有 ln-note/ln-speak 的委托方式一致。

### CET4「详情」panel（渲染 dict）
dict 存在时按顺序渲染（每块用现有 `.wd-ln-title` 风格的小节标题：`词义`、`发音`、`派生词`、`常用短语`、`同反义词`、`跨考试`；块之间 18px 间距）：
1. 顶部 meta 行：CEFR 徽章（`B2`，用 .chip 风格）+ 热度（`热度 772` dim 小字）+ ipa_syll（mono 13px dim）
2. senses：每义项一张卡片 `.wd-def`：
   - 头部行：义项编号（mono 11px 大写字距 dim）、zh（15px 600 ink）、pos（mono 12px dim）、cefr 小徽章、右侧 per（mono 13px 600）
   - en：衬线斜体 15px ink-dim
   - anal：13px/1.7 muted
3. sylls：表格 `.wd-pron`，表头 `音节 | 发音 | 记忆`（mono 11px 大写字距 dim），3 行；行底色区分
4. derived：每词一格 `.wd-form`：w（mono 14px 600）+ zh（13px muted）+ a[] 列表（12.5px/1.6 dim，每行前小破折号）
5. phrases：每格 `.wd-phrase`：p（mono 15px 600）+ zh（13px）+ a[] 列表（同 derived 样式）
6. synant：每行 `.wd-synant`：左 t 徽章（同=teal 色系小徽章 / 反=coral 色系小徽章）、w（mono 14px 600）、d（13px/1.65 muted 占 1.6fr）
7. stats：横排数字：考试名（mono 11px 大写 dim）+ 数字（mono 28px 600 ink）

dict 缺失时（部分词正在后台补抓）：显示 `.wd-ln-gloss`（pos + gloss）+ 一行 dim 12px 文案「完整详解数据抓取中，稍后再来」。

### CET4「真题」panel
就是现有 sents 渲染代码原样搬进 panel（卡片、src 徽章、cefr chip、en/zh、展开详解 .wd-ln-note、按钮行）。无 sents 时显示 dim 文案「暂无真题例句」。

### IELTS「详情」panel（渲染 IELTS_DETAIL）
按顺序（小节标题用 .wd-ln-title：`英文释义`、`记忆法`、`同义词`、`反义词`、`同根词`、`常用搭配`）：
1. en：每项一行：pos 小徽章（.chip 风格）+ t（衬线斜体 15px ink-dim）
2. memo：详解盒子样式（见第 6 节 .wd-analysis）：标签 `记忆法` + 内容文本
3. syn：每行：pos 小徽章 + w（mono 14px 600）+ cn（13px muted）
4. ant：单行：徽章 `反`（coral 系）+ 词（mono 15px 600 coral 色）
5. rel：`.wd-form` 同款格子：pos 徽章 + w（mono 14px 600）+ cn（13px muted）
6. phrs：`.wd-phrase` 同款（无 a[] 列表）
缺失的块跳过不渲染；全部缺失时显示 dim 文案「暂无详细数据」。

### IELTS「例句」panel
渲染词表的 ex / exCn（现有 .wd-ln-en / .wd-ln-zh 样式块，标题 `例句`）+ detail.phrs（标题 `常用搭配`，.wd-phrase 格子）。都为空时显示 dim 文案「暂无例句数据」。

## 6. 按钮修复 + 详解样式（用户重点反馈）

### 6a. 按钮对齐（问题 3）
现有代码里 `本句详解` 按钮和 `朗读` 按钮是裸的内联兄弟节点（中间夹着 hidden 的 note div），不对齐没间隔。改成：把两个按钮包进 `<div class="wd-ln-actions">`（flex、gap:8px、margin-top:10px、align-items:center），note 盒子放在这个 actions div 之后。

### 6b. 本句详解样式（问题 4，参考 lazynote 的 analysis 盒）
现状：note 是 `[sense, pos, note].join(' · ')` 一锅端的 dim 段落。改为结构化盒子 `.wd-ln-analysis`：
```html
<div class="wd-ln-analysis" hidden>
  <div class="wd-ln-analysis-head">
    <span class="wd-ln-analysis-label">本句释义</span>
    <span class="wd-ln-analysis-zh">{sense}</span>
    <span class="wd-ln-analysis-pos">{pos}</span>
  </div>
  <p class="wd-ln-analysis-text">{note}</p>
</div>
```
样式（暗色主题适配，lazynote 原值是浅色主题，色板按下面映射）：
- 盒子：margin-top:12px; padding:12px 14px; background:rgba(255,206,92,.05); border-left:2px solid var(--gold); border-radius:0 6px 6px 0
- head：flex、align-items:baseline、gap:10px、flex-wrap:wrap
- label：font-family:var(--font-mono); font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:var(--dim)
- zh：font-size:14px; color:var(--ink)
- pos：font-family:var(--font-mono); font-size:12px; color:var(--dim)
- text：font-size:13.5px; line-height:1.75; color:var(--ink-dim)（去掉现有 .wd-ln-note 的 12.5px/60% 透明度，太糊）
展开/收起逻辑保留（点击"本句详解"切换 hidden + 按钮文字切换）。

## 7. views.css：新增样式（追加到 .wd-* 区末尾）

色板映射（lazynote 浅色 → 本项目暗色）：
- #fbf9f4 卡片底 → var(--panel-2)
- #f4f0e6 深一档 → var(--panel-3)
- #e7e0d2 边框 → var(--line-soft)
- #241f16 主文 → var(--ink) / var(--ink-dim)
- #8a8577 辅文 → var(--muted)
- #56534b 弱文 → var(--dim)
- #164a41 深青强调 → var(--teal)
- #8a6b1f 金强调 → var(--gold)
- 反义暖色底 #fdf6ee → rgba(255,107,107,.06)，文字用 var(--coral)

需要的新类（命名以 wd- 前缀，避免和现有 .chip/.tabs 冲突）：
- .wd-tabs 直接用现有 .tabs/.tab
- .wd-tab-panel（padding-top:14px）
- .wd-meta（meta 行：flex gap:12px align-items:center；里面 .wd-meta-cefr 徽章、.wd-meta-freq、.wd-meta-ipa mono 13px dim）
- .wd-def / .wd-def-head / .wd-def-no / .wd-def-zh / .wd-def-pos / .wd-def-cefr / .wd-def-per / .wd-def-en / .wd-def-anal（卡片 padding:14px 16px; bg var(--panel-2); border:1px solid var(--line-soft); radius:8px; head 底部 1px dashed var(--line-soft) 分隔，flex baseline gap:10px，padding-bottom:8px；en: font-family:Georgia,'Times New Roman',serif; font-style:italic; font-size:15px; color:var(--ink-dim); margin-top:8px; line-height:1.6；anal: 13px/1.7 var(--muted); margin-top:8px）
- .wd-pron（width:100%; max-width:640px; border-collapse:collapse; th mono 11px 大写字距 .12em var(--dim) 底对齐; td padding:10px 12px; 行 border-bottom 1px var(--line-soft); 偶数行底 var(--panel-2)）
- .wd-form / .wd-form-head / .wd-form-zh / .wd-form-a（padding:12px 14px; bg var(--panel-2); border:1px solid var(--line-soft); radius:6px; head flex baseline gap:8px; w mono 14px 600; zh 13px var(--muted); a: margin-top:6px; padding-left:14px; li 12.5px/1.65 var(--dim) list-style 用 - 破折号（li::before 或 list-style:'-' 不可靠就用 ::marker color dim））
- .wd-phrase（同 .wd-form 底，p: mono 15px 600; zh: 13px var(--muted); 列表同 .wd-form-a）
- .wd-synant（display:grid; grid-template-columns:44px 140px 1fr; gap:12px; padding:10px 12px; border-bottom:1px solid var(--line-soft); 最后一行无 border; t 徽章 44px 宽居中 mono 11px 边框圆角; 反义行整行底 rgba(255,107,107,.05); w mono 14px 600; d 13px/1.65 var(--muted)）
- .wd-stats（flex gap:24px; padding:12px 0; .wd-stats-item; 名 mono 11px 大写 var(--dim); 数 mono 28px 600 var(--ink)）
- .wd-syn / .wd-rel 行（flex gap:8px align-items:baseline; padding:6px 0; border-bottom 1px dashed var(--line-soft) 最后一行无; pos 徽章 .wd-pos-chip: mono 10px 边框圆角 3px padding 1px 6px color var(--dim); w mono 14px 600; cn 13px var(--muted))
- .wd-ant-row（同 syn 行，词 color var(--coral)）
- .wd-ln-actions（flex; gap:8px; margin-top:10px; align-items:center）
- .wd-ln-analysis 系列（第 6b 节已给数值）
- .wd-empty（dim 13px 居中 padding:20px 0，用于空态文案）
- 小节标题：复用现有 .wd-ln-title；块间距 .wd-block{margin-top:18px}（第一块不加）

## 8. 验收
- CET4 图鉴点 abandon：详情 tab 显示 B2/热度 772/ipa_syll + 4 义项卡片 + 3 音节表 + 派生词 + 短语 + 同反义词 + 跨考试数字；切到真题 tab 是 17 条真题卡，展开"本句详解"显示新的 analysis 盒子，"本句详解"和"朗读"按钮横排对齐有间隔。
- IELTS 图鉴点 abandon：详情 tab 显示英文释义/记忆法/同义词/反义词/同根词/常用搭配；例句 tab 显示词表例句。
- 无详情数据的词：tab 兜底不报错（CET4 无 sents 的词、IELTS 无 detail 的词都手动点一下确认）。
- console 无报错。
- 不要跑 git 命令；不要动 assets/data/ 下任何文件（后台有抓取任务在写 cet4-detail/*.js）。
