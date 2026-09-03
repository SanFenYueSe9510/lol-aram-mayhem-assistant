export const championCatalog = {
  Ashe: {
    displayName: 'Ashe',
    heroWinRate: 0.543,
    augments: [
      "Death's Ring",
      'Protein Shake',
      'Glass Cannon',
      'Stormsurge',
      'Juggernaut',
      'Glacial Buckler',
    ],
    recommendedPath: ["Death's Ring", 'Protein Shake', 'Glass Cannon'],
    defaultEquipment: ["Runaan's Hurricane", "Infinity Edge", "Rabadon's Deathcap"],
    defaultSkillTags: ['远程压制', '稳住站位', '补刀节奏'],
    augmentMeta: {
      "Death's Ring": {
        equipment: ["Runaan's Hurricane", "Infinity Edge", 'Stormrazor'],
        skillTags: ['远程压制', '控线', '单体爆发'],
      },
      'Protein Shake': {
        equipment: ['Titanic Hydra', "Rabadon's Deathcap", 'Bloodthirster'],
        skillTags: ['持续输出', '前中期稳定', '团战续航'],
      },
      'Glass Cannon': {
        equipment: ["Rabadon's Deathcap", "Infinity Edge", 'Deathfire Grasp'],
        skillTags: ['高爆发', '快击杀', '站位牺牲'],
      },
      Stormsurge: {
        equipment: ['Stormrazor', "Runaan's Hurricane", 'Guardian Angel'],
        skillTags: ['打脸输出', '转化收益', '追击节奏'],
      },
      Juggernaut: {
        equipment: ['Titanic Hydra', 'Sterak\'s Gage', 'Warmog\'s Armor'],
        skillTags: ['粘住敌人', '持续站位', '扛住打架'],
      },
      'Glacial Buckler': {
        equipment: ['Randuin\'s Omen', 'Frozen Heart', 'Guardian Angel'],
        skillTags: ['前排护盾', '控制站位', '扛住压力'],
      },
    },
    publicBuilds: [
      {
        name: 'OP.GG Highest Win Rate',
        winRate: 0.543,
        augments: ["Death's Ring", 'Protein Shake', 'Glass Cannon'],
        source: 'opgg',
      },
      {
        name: 'Most Common',
        winRate: 0.511,
        augments: ["Death's Ring", 'Protein Shake', 'Stormsurge'],
        source: 'opgg',
      },
    ],
  },
  Vi: {
    displayName: 'Vi',
    heroWinRate: 0.528,
    augments: [
      'Glacial Buckler',
      'Protein Shake',
      'Juggernaut',
      'Stormsurge',
      'Guardian',
      'Glass Cannon',
    ],
    recommendedPath: ['Glacial Buckler', 'Protein Shake', 'Juggernaut'],
    defaultEquipment: ['Goredrinker', 'Titanic Hydra', "Sterak's Gage"],
    defaultSkillTags: ['强开团', '前排压制', '扛住击杀'],
    augmentMeta: {
      'Glacial Buckler': {
        equipment: ['Randuin\'s Omen', 'Righteous Glory', 'Frozen Heart'],
        skillTags: ['开团控场', '强硬前排', '追击承受'],
      },
      'Protein Shake': {
        equipment: ['Goredrinker', 'Titanic Hydra', 'Warmog\'s Armor'],
        skillTags: ['持续压制', '团战续航', '追击强度'],
      },
      Juggernaut: {
        equipment: ['Goredrinker', 'Sterak\'s Gage', 'Titanic Hydra'],
        skillTags: ['正面开团', '扛住爆发', '强行追击'],
      },
      Stormsurge: {
        equipment: ['Goredrinker', 'Riftmaker', 'Spirit Visage'],
        skillTags: ['打牌节奏', '补刀输出', '贴脸破发'],
      },
      Guardian: {
        equipment: ['Thornmail', 'Sunfire Cape', 'Warmog\'s Armor'],
        skillTags: ['抗压站位', '拖住前排', '保护队友'],
      },
      'Glass Cannon': {
        equipment: ['Riftmaker', 'The Collector', 'Infinity Edge'],
        skillTags: ['快速击杀', '起手爆发', '打脸输出'],
      },
    },
    publicBuilds: [
      {
        name: 'OP.GG Highest Win Rate',
        winRate: 0.528,
        augments: ['Glacial Buckler', 'Protein Shake', 'Juggernaut'],
        source: 'opgg',
      },
    ],
  },
  Samira: {
    displayName: 'Samira',
    heroWinRate: 0.521,
    augments: [
      'Glass Cannon',
      'Stormsurge',
      "Death's Ring",
      'Protein Shake',
      'Glacial Buckler',
      'Juggernaut',
    ],
    recommendedPath: ['Glass Cannon', 'Stormsurge', "Death's Ring"],
    defaultEquipment: ['Infinity Edge', 'The Collector', 'Rabadon\'s Deathcap'],
    defaultSkillTags: ['前中期击杀', '切入爆发', '混线输出'],
    augmentMeta: {
      'Glass Cannon': {
        equipment: ["Infinity Edge", "The Collector", "Rabadon's Deathcap"],
        skillTags: ['弹射输出', '快速击杀', '无脑上头'],
      },
      Stormsurge: {
        equipment: ['Stormrazor', 'The Collector', 'Runaan\'s Hurricane'],
        skillTags: ['持续压制', '追击输出', '补刀节奏'],
      },
      "Death's Ring": {
        equipment: ['Infinity Edge', 'Bloodthirster', 'Rabadon\'s Deathcap'],
        skillTags: ['单体爆发', '拐点击杀', '贴脸分发'],
      },
      'Protein Shake': {
        equipment: ['Bloodthirster', 'Guardian Angel', 'Mortal Reminder'],
        skillTags: ['稳住节奏', '补血输出', '打脸站位'],
      },
      'Glacial Buckler': {
        equipment: ['Mortal Reminder', 'Frozen Heart', 'Randuin\'s Omen'],
        skillTags: ['耐打站位', '保命能力', '减速输出'],
      },
      Juggernaut: {
        equipment: ['Titanic Hydra', 'Bloodthirster', 'Warmog\'s Armor'],
        skillTags: ['拉扯节奏', '维持前排', '强行回手'],
      },
    },
    publicBuilds: [
      {
        name: 'OP.GG Highest Win Rate',
        winRate: 0.521,
        augments: ['Glass Cannon', 'Stormsurge', "Death's Ring"],
        source: 'opgg',
      },
    ],
  },
  // 真实数据基准样例（依据 OP.GG「海克斯大乱斗」逆羽 build 页实测，2026-09，站点 patch 16.17）：
  //   https://op.gg/zh-cn/lol/modes/aram-mayhem/xayah/build
  // 「增幅装置」是这个模式下随英雄不同的真实强化牌集合（非全局六种旧占位符文）。
  // 其余英雄建议用 scripts/pull-aram-mayhem.mjs 在能联网环境中抓取回填替换旧数据。
  Xayah: {
    displayName: '逆羽',
    augmentSource: 'opgg-aram-mayhem@16.17',
    isVerified: true,
    augments: [
      '暴击飞弹',
      '升级：无尽之刃',
      '小小的额外帮助',
      '灵魂虹吸',
      '暴击律动',
      '双刀流',
      '更万用的瞄准镜',
      '灵巧',
      '台风',
      '双发快射',
    ],
    recommendedPath: ['暴击飞弹', '升级：无尽之刃', '小小的额外帮助'],
    // 真实加点序（来自页面技能加点区，节选）与其后真实命中数据待联网回填
    verifiedSkillOrder: ['E', 'W', 'W', 'Q', 'Q', 'W', 'E', 'E', 'E', 'R'],
    defaultEquipment: [],
    defaultSkillTags: [],
    augmentMeta: {},
    publicBuilds: [
      {
        name: 'OP.GG ARAM Mayhem 增幅装置（实测）',
        winRate: 0.543,
        augments: ['暴击飞弹', '升级：无尽之刃', '小小的额外帮助', '灵魂虹吸', '暴击律动', '双刀流', '更万用的瞄准镜', '灵巧', '台风', '双发快射'],
        source: 'opgg-aram-mayhem',
      },
    ],
  },
};

export const championNames = Object.keys(championCatalog);
