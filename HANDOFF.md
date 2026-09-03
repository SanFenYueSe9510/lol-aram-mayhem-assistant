# 海克斯助手 — 断点接续（HANDOFF）

> 最后更新：2026-09-03
> 模式服务：**海克斯大乱斗 / ARAM Mayhem**（OP.GG 中文文案“海克斯大乱斗”）。

本文用于“换了会话/机器后接着做”的权威接续。

## 1) 一页版项目速览
- Electron 桌面 always-on-top 覆盖层 + Express API；推荐当前英雄的“增幅装置/局内增幅卡”。
- 数据目录：开发 `./data`；打包(Electron userData)/见 `src/services/paths.js`。
- 存储：**纯 JSON 文件** `data/hex_mayhem.runtime.json`（无 node:sqlite / 无 native，Electron 31 也能跑）。
- 英雄数据：`src/data/championData.js`（Xayah 为 `isVerified` 真实样例，Ashe/Vi/Samira 为旧占位待替换）。

## 2) 已完成并验证（本轮 2026-09-03）
- 品牌统一「Hex Mayhem Assistant / 海克斯助手」；DB/log 更名 hex_*；库迁移到 JSON（含用户历史 Ashe 胜局 + 4 缓存）。
- 删死表 rune_history（sqlite 时代）；现在 storage 已是 JSON。
- 打包路径修复：新增 `src/services/paths.js`（`getAppRoot`/`getDataRoot`）；main 加载 renderer 用 `app.getAppPath()`。
- 端口自适应：`startServer` EADDRINUSE +1..+20 并返回 {server,port}；main 经 `?port=` 传给 renderer（`API_BASE`）。
- 分析引擎加固（`analysisEngine.js`）：本地小样本门槛 MIN_RUNE_SAMPLES=3/MIN_PAIR_SAMPLES=2；decisionSource 改为“本地强证据才 hybrid，否则外部/兜底”）；recordMatch 规范化（去空/去重/限3）。
- 真实链接打通并把 URL 改成 OP.GG **ARAM Mayhem** 页：
  `https://op.gg/zh-cn/lol/modes/aram-mayhem/{champion}/build`
  及 `https://www.op.gg/modes/aram-mayhem/{champion}/build`（`opggScraper.js`）。
- 新增 `src/services/adviser.js`（口径 A `evalRound` + 口径 B `getDirection`）+ 路由：
  - `GET  /api/champions/:name/direction`
  - `POST /api/champions/:name/round`  body `{"offered":["卡1","卡2","卡3"]}`
  - 实测（server@3901 curl）：Xayah direction 正确；round best=暴击飞弹，uncovered=[不动如山]。
- renderer 两阶段面板（手输即用）：窗口 490→600 可滚动；“局内卡组建议(A)”+“本英雄增幅方向(B)”。
- start.bat 审计：检查 `node_modules\electron\dist\electron.exe`，缺失自动 npm install；打印版本。
- README 更新（真实数据、两口径、跨机运行）。
- 全项目 `get_errors` = 0；`npm run validate` 输出正常（乱码仅为 PowerShell 显示，数据正确）。

## 3) 待接续（断点）
### A. OCR 自动感知（未做——须目标实机标定）
- 目标：选人阶段识别我英雄→锁英雄+预热 B；增幅阶段识别中央 3 张卡名→填进 A。
- 现实：本开发环境连不上 OP.GG，且无真实游戏画面/分辨率，无法在此保证识别准确；
  需在**目标实机**一次性“OCR 标定向导”：desktopCapturer 截屏 → 圈 3 张卡标题矩形 + 英雄名矩形 → 存模板 JSON → 之后转自动。
- 目前已保证“无 OCR 也能用(手输 A/B)”。做实机向导时可从 renderer 这两个面板直接接管输入。

### B. 全英雄 + 全增幅/强化卡真值表
- 旧 Ashe/Vi/Samira 占位、Xayah 真实样例；其余需在“能上 op.gg 的机器”跑：
  `npm run data:pull -- <Champ1> <Champ2> ...`（输出 `data/pulls/opgg-aram-mayhem-pull.json`，见脚本 `scripts/pull-aram-mayhem.mjs`）。
- 局内“通用 Artifact/基石”牌（护盾/+血/基石…）不在各英雄增幅卡集，是另一层全卡表 → A 要打通用牌需把 OP.GG 全增幅卡收录；未收录前引擎返回 `uncovered`，绝不臆造。

### C. 已知待办/可选
- start.bat 有冗余重复的 node/node -v 检测（无害，可精简）。
- 把 `data/pulls`（空）纳入 .gitignore 更干净。
- renderer 里失效旧“选满三格”与真实“每轮三选一”的记录模型若不一致可后续统一（对局记录现在按 current model）。

## 4) 常用命令
- 启动：`npm start` / 双击 `start.bat`
- 仅后端：`npm run server`
- 校验推荐：`npm run validate`
- 导出日志：`npm run logs`
- 联网采集：`npm run data:pull -- Xayah Ashe`
- 打包：`npm run build:win`

## 5) 环境/反爬事实
- 本会话环境：TCP 443 到 op.gg 通，但 TLS 数据请求全部超时 000（区域/反爬阻断）→ 无法在本环境抓 op.gg。
- main SSR HTML 可达（可读增幅装置中文顺序），数据 API XHR 被断。
- OP.GG 该模式逆羽页 patch=16.17。
