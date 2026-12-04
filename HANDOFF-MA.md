# 交接：Word Realm（cet4-word-quest）→ 孖猪手

> 2026-12-05 由嫩猪手移交。此后本项目的开发由孖猪手负责。

## 项目一句话

纯前端静态 PWA 单词闯关游戏（RPG 战斗学单词），CET-4 与雅思双考试模式。数据全部走 `<script>` 标签进 `window.*` 全局变量，**禁止 fetch 词数据**（file:// 兼容是铁律）。

## 现状（交接时）

- 分支 `main`，工作树干净，最新提交 `9fe1244`（四期：规范音标显示并补齐 Lazynote 四级词库）。
- 已完成四期：音标显示规范、词性徽章化（posHtml）、多词性分段、Lazynote 详解（三期）、雅思详解集成（三期）。
- `TODO-word-detail-tabs.md` 是**三期已完成**的任务规格存档，不是待办；新项目待办请新开文件并写清阶段。
- 没有部署：默认只本地 commit，push / GH Pages 等老板发话。

## 开发约定（必读）

- **`cet4-word-quest` 技能**（共享技能，`~/.hermes/shared-skills/cet4-word-quest/`）：仓库规则、词库 11 字段数据契约、详解数据契约、前端小坑、交付前验证 9 条。开工前 `skill_view` 加载。
- **`dogfood` 技能**：浏览器验证流程与陷阱（单 tab、清缓存整页重载、视口覆盖、截图附件规则）。
- 关键铁律（重复强调，详见技能）：
  1. 词数据禁止 fetch，一律 script 标签；
  2. 任何词库/渲染层改动都要递增 `sw.js` 的 `CACHE_NAME` 版本号并把新文件加进预缓存；
  3. 改一个考试模式必须回归另一个；
  4. 排版/UI 改动必须补 375×812 手机视口验证（老板嘴上 PC 优先，实际会拿手机试）；
  5. Git：仓库级身份 `周子涵 / zhoulb@users.noreply.local`，提交信息中文 + 阶段前缀（「五期：…」），禁止写 global config。

## 怎么跑

- `python3 -m http.server` 起本地服务，或 `file://` 直接开 `index.html`（`启动.bat` 是 Windows 侧的）。
- 打包交付：`python3 zipfile` 排除 `.git`/`data-src`/`__pycache__`，输出 `/tmp/word-realm-vN.zip`（N 跟 SW 版本走）。

## 本地词源

- 词典详情源（Lazynote）抓取器：`tools/fetch_lazynote_dict.py`（全量约 40 分钟，支持 `--only <slug>`）。
- 雅思词库/详解由 `tools/build_ielts_words.py` 从 kajweb 源重建，勘误要走 `MEMO_OVERRIDES` 双写，只改 .js 会被重跑冲回。
