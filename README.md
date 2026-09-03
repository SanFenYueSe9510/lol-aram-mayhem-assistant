# 海克斯助手 (Hex Mayhem Assistant)

针对英雄联盟“海克斯乱斗”的对局助手：符文推荐覆盖层 + 本地对局战绩，以及基于数据目录的第三方高胜率基线。

当前架构为「外部高胜率优先 + 本地战绩校验」：

- 以 OP.GG 的高胜率配置作为基线，不单纯凭空算符文组合
- 本地记录（JSON 文件，无原生依赖）只负责保存对局表现，用来验证和微调，不做全量“真伪主导”参考
- 从选英雄开始，直到游戏结束，整个过程都自动推荐，每一步都能给出下一格推荐
- 不要求用户手工填一堆参数，推荐是自动发生的

## 设计原则

1. 外部数据优先：先拿 OP.GG / 三方网站高胜率配置做基线，再看本地数据。这样不会因为算法过度自创，而把原本强配置改乱。
2. 本地数据校验：每局做胜负记录，可以判断某个符文组合真的更稳，只有证据足够强才会偏移外部推荐。
3. 自动化推荐：从英雄选择开始就自动推首个，后续每次选符文后继续给出下一个推荐。
4. 逐步理解：不是“一次性给完整三件套”，而是像游戏过程一样：第1格 → 第2格 → 第3格，且支持对战结束后的胜负回写。

## 当前实现

- Electron 桌面端覆盖层（always-on-top）
- Express API
- 本地记录文件（`data/hex_mayhem.runtime.json`）：match_history 与 public_data_cache
- OP.GG 采集入口（cheerio，尽量抓取真实页面，若页面不通则自动回退到本地高胜率模板）
- 混合推荐引擎：第三方高胜率配置 + 本地历史 + 关联规则 + 条件概率

## 真实数据（OP.GG ARAM Mayhem / 海克斯大乱斗）说明

主线服务的模式是 **ARAM Mayhem**（OP.GG 中文页称“海克斯大乱斗”），每个数据英雄对应
OP.GG 的真实 build 页面：

```
https://op.gg/zh-cn/lol/modes/aram-mayhem/{champion}/build
https://www.op.gg/modes/aram-mayhem/{champion}/build   (英文/全球，候选)
```

> 重要：这个模式里的“增幅装置”是每个英雄各不相同的真实强化牌集合，
> **并不存在**早期占位用的那套全局六种假符文（Death's Ring / Protein Shake / …）。
> 真实数据需从上面的英雄页逐英雄抓取。已内置一个基于真实逆羽页（patch 16.17）实测的
> 数据基准样例 `Xayah`，示范新 schema。

抓取与校验（在能访问 op.gg 的联网环境运行一次，产出可回填的规范化 JSON）：

```bash
npm run data:pull -- Xayah Ashe Katarina   # 多个英雄，空格分隔
# 或 node scripts/pull-aram-mayhem.mjs Xayah --raw   (--raw 会把原始 HTML 存到 data/pulls 供人工核对)
# 输出写进 data/pulls/opgg-aram-mayhem-pull.json
```

`opggScraper` 会优先抓真实 ARAM Mayhem 页并把快照缓存到本地 JSON 数据文件；抓取失败（如被反爬
/断网）时自动回退到 `championData.js` 的本地目录，显示为“保守模板”。其中带
`isVerified: true` 的英雄为已核实真实数据，其余为待被真实抓取替换的旧占位。

外部数据仍做主导基线，本地战绩只作校验与微调，二者遵循“外部优先、证据足够强才偏移”。

## 两口径推荐（A 主 + B 辅）+ 自动感知

这个模式在英雄落位后，对局内会**阶段性弹出 3 张游戏内增幅卡供三选一**（图源玩家）：
- **口径 A（主）逐张评估**：把本轮随机出现的 3 张卡逐张对照当前英雄收录给出“推荐优先
  序”。接口：`POST /api/champions/:name/round`，body `{"offered": ["卡1","卡2","卡3"]}`。
- **口径 B（辅）英雄方向**：只能确认当前英雄（尚未逐卡识别）时，给增幅方向短名单：
  `GET /api/champions/:name/direction`。

决策核心在 `src/services/adviser.js`（`evalRound` / `getDirection`）。

> 真值原则：只有“已收录”（命中该英雄 OP.GG 增幅序）的卡才给评分；未收录的卡返回
> `uncovered`，**绝不臆造强度**。局内常见“通用 Artifact 牌”（如护盾/加血/基石）并不在
> 各英雄增幅卡集里，属于另一层通用卡表——需要在能联网处把 OP.GG 的完整增幅/强化卡表
> 一次性拉入后，A 才能给这些牌打分。

自动感知（只读、绝不自动点击，符合“不要自动选择”）分两段，均从桌面截屏 + OCR/模板接入：
1. 选人阶段：识别我自己英雄 → 锁定英雄 → 预热 B（该英雄增幅方向）。
2. 增幅阶段：识别中央 3 张卡的卡名 → A 逐张评估 → 覆盖层高亮“本轮建议选 X”。
识别默认全屏截取、按画面坐标裁三种分辨率，需你那台实机跑一次校准后固定坐标/模板。

## 小白上手：一键启动

Windows 用户推荐直接双击：

```bat
start.bat
```

这个脚本会自动完成：

1. 检查 Node.js / npm 是否已安装
2. 若没有，自动调用 winget 安装 Node.js LTS
3. 自动切换 npm 到国内源（npmmirror）
4. 自动安装项目依赖
5. 自动启动应用
6. 记录安装与启动日志到 `data/logs/bootstrap.log`

### 在另一台电脑运行（迁移/离线）

本项目**无原生/编译依赖**（数据用纯 JSON 文件，不用 sqlite，Electron 自带可运行），
跨机最省事的方式是直接拷贝整个项目文件夹：

1. 拷贝整个项目目录（含 `node_modules/` 与 `data/`）到目标机相同/任意路径。
2. 在目标机双击 `start.bat`（或命令行 `npm start`）。
   - `start.bat` 会先检查 `node_modules\electron\dist\electron.exe` 是否完整：
     - 完整 → 直接启动；不完整 → 自动 `npm install`（需要能联网，走 npmmirror）。
   - 若目标机完全离线且没带 `node_modules`，则**必须**从联网机把 `node_modules`
     一并拷贝过去，否则无法安装。
3. 本地对局记录保存在 `data/hex_mayhem.runtime.json`（随项目走，跨机保留）。
4. 若这台机能上 OP.GG，可跑 `npm run data:pull -- <英雄...>` 生成真实增幅数据后
   回填，增强口径 A 的逐卡推荐。

若不想拷贝体积大的 `node_modules`，可在能联网的目标机上只拷贝源码后
执行 `npm install`（会从 npmmirror 拉取全部依赖与 Electron 二进制）。

如果不想双击，也可以在命令行手动运行：

```bash
npm install
npm start
```

如果只需要后端服务：

```bash
npm run server
```

导出最近日志：

```bash
npm run logs
```

可直接生成 Windows 可执行程序：

```bash
npm run build:win
```

生成产物会出现在 `dist/` 目录下，通常可以直接双击运行，无需额外安装 Node.js。

访问：

- http://localhost:3000/api/health
- http://localhost:3000/api/champions
- http://localhost:3000/api/champions/Ashe/recommend?selected=Death%27s%20Ring
- http://localhost:3000/api/logs
- http://localhost:3000/api/logs/export

### 电脑端使用建议

1. 启动后会弹出一个透明的 always-on-top 小窗口，建议放在英雄选择区附近。
2. 先看顶部的英雄推荐池，确认当前系统给出的候选英雄。
3. 进入游戏后，窗口会在每一轮推荐中给出下一步符文建议，不需要自己手工填复杂参数。
4. 每局结束时按胜/负按钮即可写入本地 JSON 数据文件，后续推荐会参考本地校验结果。
5. 本地数据只是“校验和微调”，不替代第三方高胜率数据基线。
6. 如果遇到推荐异常，点击“导出日志”，把日志文件发给开发者即可快速定位问题。

### 典型使用流程

1. 开局：看系统推荐池选择英雄
2. 英雄确认后：窗口自动给出第 1 个海克斯符文
3. 选中符文后：窗口自动给出第 2 个
4. 再选中后：窗口自动给出第 3 个
5. 本局结束：点击胜 / 负写入本地历史

### 日志与排查

- 启动脚本日志：`data/logs/bootstrap.log`
- 应用运行日志：`data/logs/hex_mayhem.log`
- 启动器自身只输出 ASCII 文本，避免 Windows 中文代码页导致乱码；应用日志使用 UTF-8 保存
- 程序会写入缓存刷新、抓取状态、推荐结果和异常信息
- 若第三方网站变更结构、网络堵塞或本地异常，日志会明确记录时间和错误类型，帮助定位问题
- 若用户电脑运行异常，直接发送 `bootstrap.log` + `hex_mayhem.log` 给开发者即可

## 目录结构

```text
src/
  data/
    championData.js
  renderer/
    index.html
    renderer.js
  services/
    analysisEngine.js
    database.js
    opggScraper.js
  main.js
  server.js
```

## 关键推荐逻辑

### 1. 外部高胜率基线
- 先读取 OP.GG / 三方数据里当前英雄的高胜率组合
- 如果有明显的高胜率构成，优先考虑其候选符文

### 2. 本地历史校验
- 每局记录英雄、符文顺序、胜负
- 统计每个符文的胜率与联动胜率
- 只有当本地证据更强时，才允许偏离高胜率基线

### 3. 自动推荐流程
1. 选择英雄
2. 系统直接给出第 1 个推荐符文
3. 用户点击/确认后，自动给出第 2 个
4. 再确认后给出第 3 个
5. 游戏结束时点击胜/负，写入本地 JSON 数据文件

## 后续规划

- 接入更多三方数据源，形成多源对比
- 对齐 OP.GG 的真实页面结构，扩大抓取覆盖率
- 把“单人本地数据”扩展为多人/团队聚合模式
- 增加版本切换和历史版本追踪
