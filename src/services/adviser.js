// 海克斯大乱斗“本局建议”决策核心。
//
// 口径：
//  - A(主)：局内每轮随机给出 3 张增幅/强化卡，要逐张评估“本轮选哪张”。
//  - B(辅)：若只能知道当前英雄（例如尚无法逐卡识别时），显示该英雄的方向短名单。
//
// 数据现状：OP.GG 英雄增幅装置页(catalog.augments/recommendedPath)代表该英雄当下
// 该往哪几个官方/高胜率方向堆 = 相对优先级。对“已收录”的卡按牌面名匹配给分；
// 未收录的卡我们绝不臆造强度，返回“未收录”，需要靠 scripts/pull 拉全增幅卡表回填后
// 才具备精确评分（见 README）。这样不会第二次把拍脑袋的权重当真值。

import { championCatalog } from '../data/championData.js';

const normalizeName = (value) => String(value || '').trim();

// 前端/公告牌把英文符文显示成中文的名称：复用引擎的本地化映射思路（此处内联一份，
// 避免与 analysisEngine 产生循环依赖）。旧六种假符文仍保留兼容。
const ZH = {
  "Death's Ring": '死亡之环',
  'Protein Shake': '蛋白粉奶昔',
  'Glass Cannon': '玻璃大炮',
  Stormsurge: '风暴浪涌',
  Juggernaut: '主宰者',
  'Glacial Buckler': '冰川护盾',
  Guardian: '守护者',
};
const toZh = (name) => ZH[normalizeName(name)] || normalizeName(name);

function heroCatalog(champion) {
  const key = normalizeName(champion);
  const entry = championCatalog[key];
  if (!entry) return null;
  // 兼容 catalog 里存英文符号也存中文(真实增幅卡)两种情况，统一转成中文比较。
  const augments = (entry.augments || []).map(toZh);
  const recommendedPath = (entry.recommendedPath || []).map(toZh);
  return {
    key,
    displayName: entry.displayName || key,
    augments,
    recommendedPath,
  };
}

export function getDirection(champion) {
  const cat = heroCatalog(champion);
  if (!cat) {
    return null;
  }
  return {
    champion: cat.key,
    direction: cat.recommendedPath.length ? cat.recommendedPath : cat.augments.slice(0, 3),
    source: cat.isVerified ? 'opgg-aram-mayhem-verified' : 'local-catalog',
  };
}

/**
 * A 口径打分：把“本轮随机 3 张卡”逐个对照该英雄 catalog，给出 [推荐到次选]。
 * @param {string} champion 英雄英文 key（如 Xayah / Ashe）
 * @param {string[]} offered 本轮出现的 3 张卡名（可为中英文）
 * @returns {{cards: {raw:string, name:string, rank:number|null, matched:boolean}[],
 *            best:string|null, byOrder:number[], hero:string}}
 */
export function evalRound(champion, offered) {
  const cat = heroCatalog(champion);
  const cards = (offered || []).map((card) => normalizeName(card)).filter(Boolean);

  const fallback = {
    hero: normalizeName(champion),
    cards: cards.map((c) => ({ raw: c, name: c, rank: null, matched: false })),
    best: null,
    byOrder: [],
    catalogFound: Boolean(cat),
    note: cat ? '' : 'hero 不在本地目录',
  };
  if (!cat || cards.length < 1) {
    return fallback;
  }

  const indexOf = cat.augments; // 顺序即 OP.GG 相对优先级
  const evaluated = cards.map((card) => {
    const zh = toZh(card);
    const pos = indexOf.findIndex((x) => x === zh);
    const matched = pos >= 0;
    // rank 越小越优先；未收录 = null（不臆造）。
    return { raw: card, name: zh, position: matched ? pos : null, matched, rank: matched ? pos + 1 : null };
  });

  const ranked = evaluated
    .filter((e) => e.matched)
    .sort((a, b) => a.position - b.position)
    .map((e) => e.name);

  return {
    hero: cat.key,
    cards: evaluated,
    byOrder: ranked,
    best: ranked[0] || null,
    catalogFound: true,
    // 当前若 3 张均为“未收录”，说明需要把这三张写入增幅全表（采集），务必非臆造。
    uncovered: evaluated.filter((e) => !e.matched).map((e) => e.name),
  };
}
