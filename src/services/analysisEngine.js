import { championCatalog } from '../data/championData.js';
import { getHistoryByChampion } from './database.js';
import { buildPublicChampionPool, fetchChampionBuildSnapshot } from './opggScraper.js';

const normalizeRune = (rune) => String(rune || '').trim();

// Minimum number of local samples before we trust a rune's win rate to shift
// the external high-win-rate baseline. Smaller samples are treated as noise,
// so a single lucky match cannot distort the recommendation pool.
const MIN_RUNE_SAMPLES = 3;
const MIN_PAIR_SAMPLES = 2;

const runeDisplayMap = {
  "Death's Ring": '死亡之环',
  'Protein Shake': '蛋白粉奶昔',
  'Glass Cannon': '玻璃大炮',
  Stormsurge: '风暴浪涌',
  Juggernaut: '主宰者',
  'Glacial Buckler': '冰川护盾',
  Guardian: '守护者',
};

const equipmentDisplayMap = {
  "Runaan's Hurricane": '鲁纳恩的狂风',
  "Infinity Edge": '无尽之刃',
  "Rabadon's Deathcap": '死亡之帽',
  "Titanic Hydra": '泰坦的巨核',
  'Bloodthirster': '吸血鬼刀',
  'Stormrazor': '风暴狂暴之刃',
  'Guardian Angel': '守护天使',
  'Warmog\'s Armor': '温迪戈的盔甲',
  'Randuin\'s Omen': '蓝霸者',
  'Frozen Heart': '冰封之心',
  'Thornmail': '荆棘铠甲',
  'Sunfire Cape': '日炎斗篷',
  'Goredrinker': '嗜血饮者',
  'Riftmaker': '裂隙制造者',
  'Spirit Visage': '精神护面',
  'The Collector': '收集者',
  'Deathfire Grasp': '死亡火焰',
  'Sterak\'s Gage': '斯塔克的护手',
  'Mortal Reminder': '不灭战意',
  'Righteous Glory': '正义荣耀',
  'Frozen Fist': '冰封之拳',
};

const skillTagDisplayMap = {
  远程压制: '远程压制',
  控线: '控线',
  单体爆发: '单体爆发',
  持续输出: '持续输出',
  '前中期稳定': '前中期稳定',
  团战续航: '团战续航',
  高爆发: '高爆发',
  快击杀: '快击杀',
  站位牺牲: '站位牺牲',
  打脸输出: '打脸输出',
  转化收益: '转化收益',
  追击节奏: '追击节奏',
  粘住敌人: '粘住敌人',
  持续站位: '持续站位',
  扛住打架: '扛住打架',
  前排护盾: '前排护盾',
  控制站位: '控制站位',
  扛住压力: '扛住压力',
  强开团: '强开团',
  前排压制: '前排压制',
  扛住击杀: '扛住击杀',
  持续压制: '持续压制',
  追击强度: '追击强度',
  正面开团: '正面开团',
  扛住爆发: '扛住爆发',
  强行追击: '强行追击',
  打牌节奏: '打牌节奏',
  补刀输出: '补刀输出',
  贴脸破发: '贴脸破发',
  开团控场: '开团控场',
  强硬前排: '强硬前排',
  追击承受: '追击承受',
  保命能力: '保命能力',
  减速输出: '减速输出',
  弹射输出: '弹射输出',
  无脑上头: '无脑上头',
  拐点击杀: '拐点击杀',
  贴脸分发: '贴脸分发',
  稳住节奏: '稳住节奏',
  补血输出: '补血输出',
  打脸站位: '打脸站位',
  前中期击杀: '前中期击杀',
  切入爆发: '切入爆发',
  混线输出: '混线输出',
  稳住站位: '稳住站位',
  补刀节奏: '补刀节奏',
  远程压制: '远程压制',
  纯输出: '纯输出',
};

const decisionSourceDisplayMap = {
  'third-party-priority': '外部高胜率优先',
  'hybrid-local-validate': '本地数据校验',
  'fallback-template': '保守模板推荐',
  complete: '已选满',
  fallback: '兜底推荐',
};

const championDisplayMap = {
  Ashe: '艾希',
  Vi: '蔚',
  Samira: '莎弥拉',
  Xayah: '逆羽',
};

export function localizeRuneName(rune) {
  const value = normalizeRune(rune);
  return runeDisplayMap[value] || value;
}

export function localizeEquipmentName(item) {
  const value = normalizeRune(item);
  return equipmentDisplayMap[value] || value;
}

export function localizeSkillTag(tag) {
  const value = normalizeRune(tag);
  return skillTagDisplayMap[value] || value;
}

export function localizeDecisionSource(source) {
  return decisionSourceDisplayMap[source] || source || '推荐';
}

export function localizeChampionName(champion) {
  return championDisplayMap[String(champion || '').trim()] || String(champion || '').trim();
}

function getHeroTierByWinRate(winRate) {
  if (winRate >= 0.58) return '夯爆了';
  if (winRate >= 0.54) return '夯';
  if (winRate >= 0.5) return '普通';
  if (winRate >= 0.47) return '拉';
  return '拉完了';
}

function getRuneTierForOption(item, index, normalizedSelected) {
  if (index === 0) return '夯爆了';
  if (item.publicWinRate >= 0.56 || item.localWinRate >= 0.62) return '夯';
  if (item.publicWinRate >= 0.52 || item.localWinRate >= 0.55) return '普通';
  if (item.isPublicBuild || item.conditionalBoost >= 0.55 || normalizedSelected.length >= 2) return '拉';
  return '拉完了';
}

function getAugmentBundle(championEntry, runeName) {
  const baseMeta = championEntry.augmentMeta?.[runeName] || {};
  const equipmentSuggestions = [...new Set([...(baseMeta.equipment || championEntry.defaultEquipment || []), ...(championEntry.defaultEquipment || [])])].slice(0, 3).map(localizeEquipmentName);
  const skillSuggestions = [...new Set([...(baseMeta.skillTags || championEntry.defaultSkillTags || []), ...(championEntry.defaultSkillTags || [])])].slice(0, 3).map(localizeSkillTag);
  return {
    equipmentSuggestions,
    skillSuggestions,
  };
}

function toMatchStats(champion) {
  const history = getHistoryByChampion(champion);
  const countMap = new Map();
  const winMap = new Map();
  const pairCountMap = new Map();
  const pairWinMap = new Map();

  history.forEach((match) => {
    const selectedRunes = match.selectedRunes || [];

    selectedRunes.forEach((rune) => {
      const key = normalizeRune(rune);
      countMap.set(key, (countMap.get(key) || 0) + 1);
      const stats = winMap.get(key) || { wins: 0, attempts: 0 };
      stats.attempts += 1;
      if (match.outcome === 'win') {
        stats.wins += 1;
      }
      winMap.set(key, stats);
    });

    for (let index = 0; index < selectedRunes.length - 1; index += 1) {
      const first = normalizeRune(selectedRunes[index]);
      const second = normalizeRune(selectedRunes[index + 1]);
      const pairKey = `${first}|${second}`;
      pairCountMap.set(pairKey, (pairCountMap.get(pairKey) || 0) + 1);

      const pairStats = pairWinMap.get(pairKey) || { wins: 0, attempts: 0 };
      pairStats.attempts += 1;
      if (match.outcome === 'win') {
        pairStats.wins += 1;
      }
      pairWinMap.set(pairKey, pairStats);
    }
  });

  return { history, countMap, winMap, pairCountMap, pairWinMap };
}

function getRuneWinRate(rune, winMap) {
  const stats = winMap.get(normalizeRune(rune)) || { wins: 0, attempts: 0 };
  return stats.attempts ? stats.wins / stats.attempts : 0.5;
}

function getConditionalWinRate(previousRune, nextRune, pairWinMap) {
  const pairKey = `${normalizeRune(previousRune)}|${normalizeRune(nextRune)}`;
  const pairStats = pairWinMap.get(pairKey) || { wins: 0, attempts: 0 };
  return pairStats.attempts ? pairStats.wins / pairStats.attempts : 0.5;
}

function buildPublicCandidateMap(entry) {
  const buildMap = new Map();
  (entry.publicBuilds || []).forEach((build) => {
    (build.augments || []).forEach((rune) => {
      const normalized = normalizeRune(rune);
      buildMap.set(normalized, Math.max(buildMap.get(normalized) || 0, Number(build.winRate || 0.5)));
    });
  });
  return buildMap;
}

function getCandidatePriority(catalogEntry, candidateKey, selectedRunes, lastRune, localStats, publicBuildMap) {
  const basePathBoost = catalogEntry.recommendedPath.includes(candidateKey) ? 22 : 6;
  const publicWinRate = publicBuildMap.get(candidateKey) || 0.5;
  const localFrequency = localStats.countMap.get(candidateKey) || 0;
  const hasEnoughLocal = localFrequency >= MIN_RUNE_SAMPLES;
  const actualLocalWinRate = getRuneWinRate(candidateKey, localStats.winMap);
  // Only a statistically significant local sample is allowed to move the score
  // away from the external baseline; otherwise it holds the steady-state 0.5.
  const localWinRate = hasEnoughLocal ? actualLocalWinRate : 0.5;

  let conditionalBoost = 0.5;
  if (lastRune) {
    const pairKey = `${normalizeRune(lastRune)}|${candidateKey}`;
    const pairFrequency = localStats.pairCountMap.get(pairKey) || 0;
    conditionalBoost = pairFrequency >= MIN_PAIR_SAMPLES
      ? getConditionalWinRate(lastRune, candidateKey, localStats.pairWinMap)
      : 0.5;
  }

  const selectedSet = new Set(selectedRunes);
  const directPublicBuild = (catalogEntry.publicBuilds || []).find((build) =>
    (build.augments || []).map(normalizeRune).includes(candidateKey) && (build.augments || []).some((rune) => selectedSet.has(normalizeRune(rune)))
  );

  const score =
    basePathBoost +
    publicWinRate * 90 +
    (hasEnoughLocal ? localWinRate * 45 : publicWinRate * 20) +
    conditionalBoost * 24 +
    (hasEnoughLocal ? localFrequency * 12 : 0) +
    (directPublicBuild ? 16 : 0) +
    (selectedRunes.length === 0 ? 10 : 0);

  return {
    candidate: candidateKey,
    score,
    publicWinRate,
    localWinRate: actualLocalWinRate,
    conditionalBoost,
    isPublicBuild: Boolean(directPublicBuild),
  };
}

export async function getRecommendation(champion, selectedRunes = []) {
  const name = String(champion || '').trim();
  const catalogEntry = championCatalog[name];
  const normalizedSelected = (selectedRunes || []).map(normalizeRune).filter(Boolean);

  if (!catalogEntry) {
    return {
      champion: name,
      selectedRunes: normalizedSelected,
      recommendation: null,
      options: [],
      reason: 'Champion not found in local catalog.',
      confidence: 0,
      step: normalizedSelected.length,
      decisionSource: 'fallback',
      equipmentSuggestions: [],
      skillSuggestions: [],
    };
  }

  const publicBuildInfo = await fetchChampionBuildSnapshot(name);
  const effectiveCatalogEntry = {
    ...catalogEntry,
    publicBuilds: (publicBuildInfo?.builds?.length ? publicBuildInfo.builds : catalogEntry.publicBuilds) || catalogEntry.publicBuilds || [],
  };

  const remaining = effectiveCatalogEntry.augments.filter((rune) => !normalizedSelected.includes(normalizeRune(rune)));
  if (!remaining.length) {
    return {
      champion: name,
      selectedRunes: normalizedSelected,
      recommendation: null,
      options: [],
      reason: '当前海克斯符文已全部选完，建议本局结束后记录胜负。',
      confidence: 0,
      step: normalizedSelected.length,
      decisionSource: 'complete',
      equipmentSuggestions: catalogEntry.defaultEquipment || [],
      skillSuggestions: catalogEntry.defaultSkillTags || [],
    };
  }

  const localStats = toMatchStats(name);
  const publicBuildMap = buildPublicCandidateMap(effectiveCatalogEntry);
  const lastRune = normalizedSelected[normalizedSelected.length - 1];
  const ranked = remaining
    .map((candidate) => getCandidatePriority(effectiveCatalogEntry, normalizeRune(candidate), normalizedSelected, lastRune, localStats, publicBuildMap))
    .sort((left, right) => right.score - left.score);

  const best = ranked[0];
  const confidence = Math.min(99, Math.max(58, Math.round(best.score * 1.1)));

  // External high-win-rate builds stay the baseline. Local history may only
  // override them once it holds enough samples AND clearly beats the baseline,
  // otherwise we keep trusting OP.GG/third-party data.
  const hasPublicBaseline = best.isPublicBuild && best.publicWinRate >= 0.52;
  const bestLocalCount = localStats.countMap.get(best.candidate) || 0;
  const strongLocalEdge = bestLocalCount >= MIN_RUNE_SAMPLES && best.localWinRate - Math.max(best.publicWinRate, 0.5) >= 0.06;
  const decisionSource = strongLocalEdge
    ? 'hybrid-local-validate'
    : hasPublicBaseline
      ? 'third-party-priority'
      : 'fallback-template';

  const options = ranked.map((item, index) => {
    const tier = getRuneTierForOption(item, index, normalizedSelected);
    return {
      rune: item.candidate,
      type: tier,
      typeLabel: tier,
      confidence: Math.min(99, Math.max(50, Math.round(item.score * 1.08))),
      winRate: item.publicWinRate,
      localWinRate: item.localWinRate,
    };
  });

  const decisionBundle = getAugmentBundle(catalogEntry, best.candidate);
  const localizedRecommendation = localizeRuneName(best.candidate);
  const localizedOptions = options.map((option) => ({
    ...option,
    rune: option.rune,
    runeLabel: localizeRuneName(option.rune),
    displayRune: localizeRuneName(option.rune),
    typeLabel: option.typeLabel,
    decisionText: localizeDecisionSource(decisionSource),
  }));

  return {
    champion: name,
    championLabel: localizeChampionName(name),
    selectedRunes: normalizedSelected,
    recommendation: best.candidate,
    recommendationZh: localizedRecommendation,
    recommendationDisplay: localizedRecommendation,
    options: localizedOptions,
    confidence,
    step: normalizedSelected.length + 1,
    decisionSource,
    decisionSourceLabel: localizeDecisionSource(decisionSource),
    publicBuildWinRate: best.publicWinRate,
    localWinRate: best.localWinRate,
    source: publicBuildInfo?.source || 'local-catalog',
    heroTier: getHeroTierByWinRate(catalogEntry.heroWinRate || best.publicWinRate || 0.5),
    equipmentSuggestions: decisionBundle.equipmentSuggestions,
    skillSuggestions: decisionBundle.skillSuggestions,
    reason:
      decisionSource === 'third-party-priority'
        ? `优先采用外部高胜率配置中的 ${localizedRecommendation}（${best.candidate}），并保留本地数据校验，避免算法随意打乱原本强配置。`
        : decisionSource === 'hybrid-local-validate'
          ? `本地历史对 ${localizedRecommendation} 显示有正向联动，且与外部高胜率配置方向一致，采用混合评分后继续推荐它。`
          : `当前本地历史不足，先采用 ${localizedRecommendation} 的平台模板与联动规则进行保守推荐。`,
  };
}

export async function getChampionInsight(champion) {
  const entry = championCatalog[champion];
  if (!entry) {
    return null;
  }

  const publicBuildInfo = await fetchChampionBuildSnapshot(champion);
  const history = toMatchStats(champion).history;
  const totalMatches = history.length;
  const wins = history.filter((match) => match.outcome === 'win').length;
  const winRate = totalMatches ? Number(((wins / totalMatches) * 100).toFixed(1)) : 0;

  return {
    champion,
    totalMatches,
    winRate,
    basedOnHeroRate: Number((entry.heroWinRate || (publicBuildInfo?.builds?.[0]?.winRate || 0.5)) * 100).toFixed(1),
    heroTier: getHeroTierByWinRate(entry.heroWinRate || (publicBuildInfo?.builds?.[0]?.winRate || 0.5)),
    publicBuilds: publicBuildInfo?.builds?.length ? publicBuildInfo.builds : entry.publicBuilds,
    recommendedPath: entry.recommendedPath,
    decisionPrinciple: '优先使用第三方高胜率配置做基线，再用本地历史和关联规则做校验；只有在本地证据明显更强时才做偏移。',
  };
}

export function getChampionLeaderboard() {
  return Object.entries(championCatalog)
    .map(([champion, details]) => ({
      champion,
      winRate: Number(((details.heroWinRate || 0.5) * 100).toFixed(1)),
      tier: getHeroTierByWinRate(details.heroWinRate || 0.5),
    }))
    .sort((left, right) => right.winRate - left.winRate);
}

export async function getChampionPool(limit = 5) {
  return buildPublicChampionPool(Math.max(1, Number(limit) || 5));
}
