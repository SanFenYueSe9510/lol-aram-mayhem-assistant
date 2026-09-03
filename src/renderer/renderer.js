const championSelect = document.getElementById('champion-select');
const heroRecommendationsEl = document.getElementById('hero-recommendations');
const selectedRunesEl = document.getElementById('selected-runes');
const suggestionTextEl = document.getElementById('suggestion-text');
const runeGridEl = document.getElementById('rune-grid');
const closeWindowBtn = document.getElementById('close-window');
const statusBadgeEl = document.getElementById('status-badge');
const exportLogsBtn = document.getElementById('export-logs');

const apiPort = Number(new URLSearchParams(window.location.search).get('port') || 3000);
const API_BASE = `http://localhost:${apiPort}`;

const championPoolMap = {
  Ashe: ["Death's Ring", 'Protein Shake', 'Glass Cannon', 'Stormsurge', 'Juggernaut', 'Glacial Buckler'],
  Vi: ['Glacial Buckler', 'Protein Shake', 'Juggernaut', 'Stormsurge', 'Guardian', 'Glass Cannon'],
  Samira: ['Glass Cannon', 'Stormsurge', "Death's Ring", 'Protein Shake', 'Glacial Buckler', 'Juggernaut'],
};

const state = {
  champion: 'Ashe',
  recommendedChampions: [],
  selectedRunes: [],
  runeOptions: championPoolMap.Ashe,
};

function normalizeRune(rune) {
  return String(rune || '').trim();
}

function localizeRuneName(rune) {
  const map = {
    "Death's Ring": '死亡之环',
    'Protein Shake': '蛋白粉奶昔',
    'Glass Cannon': '玻璃大炮',
    Stormsurge: '风暴浪涌',
    Juggernaut: '主宰者',
    'Glacial Buckler': '冰川护盾',
    Guardian: '守护者',
  };
  return map[normalizeRune(rune)] || normalizeRune(rune);
}

function localizeChampionName(champion) {
  const map = {
    Ashe: '艾希',
    Vi: '蔚',
    Samira: '莎弥拉',
    Xayah: '逆羽',
  };
  return map[normalizeRune(champion)] || normalizeRune(champion);
}

function localizeDecisionSource(source) {
  const map = {
    'third-party-priority': '外部高胜率优先',
    'hybrid-local-validate': '本地数据校验',
    'fallback-template': '保守模板推荐',
    complete: '已选满',
    fallback: '兜底推荐',
  };
  return map[source] || source || '推荐';
}

function localizeEquipmentName(item) {
  const map = {
    "Runaan's Hurricane": '鲁纳恩的狂风',
    "Infinity Edge": '无尽之刃',
    "Rabadon's Deathcap": '死亡之帽',
    "Titanic Hydra": '泰坦的巨核',
    'Bloodthirster': '吸血鬼刀',
    'Stormrazor': '风暴狂暴之刃',
    'Guardian Angel': '守护天使',
    "Sterak's Gage": '斯塔克的护手',
    "Warmog's Armor": '温迪戈的盔甲',
    "Randuin's Omen": '蓝霸者',
    'Frozen Heart': '冰封之心',
    'Thornmail': '荆棘铠甲',
    'Sunfire Cape': '日炎斗篷',
    'Goredrinker': '嗜血饮者',
    'Riftmaker': '裂隙制造者',
    'Spirit Visage': '精神护面',
    'The Collector': '收集者',
    'Deathfire Grasp': '死亡火焰',
    'Mortal Reminder': '不灭战意',
    "Righteous Glory": '正义荣耀',
    'Frozen Fist': '冰封之拳',
  };
  return map[normalizeRune(item)] || normalizeRune(item);
}

function localizeSkillTag(tag) {
  const map = {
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
    纯输出: '纯输出',
  };
  return map[normalizeRune(tag)] || normalizeRune(tag);
}

async function fetchJson(url, options = {}) {
  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    return response.json();
  } catch (error) {
    reportClientError('request failed', {
      url,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

function reportClientError(message, context = {}) {
  fetch(`${API_BASE}/api/logs/client`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, context }),
  }).catch(() => undefined);
}

function renderSelectedRunes() {
  if (!state.selectedRunes.length) {
    selectedRunesEl.innerHTML = '<span class="chip">未选择</span>';
    return;
  }

  selectedRunesEl.innerHTML = state.selectedRunes
    .map((rune) => `<span class="chip">${localizeRuneName(rune)}</span>`)
    .join('');
}

function renderHeroRecommendations(entries = []) {
  const items = Array.isArray(entries) && entries.length ? entries : [];
  if (!items.length) {
    heroRecommendationsEl.innerHTML = '<div class="legend">暂无系统推荐池，等待数据回填。</div>';
    return;
  }

  state.recommendedChampions = items.slice(0, 4);
  heroRecommendationsEl.innerHTML = state.recommendedChampions
    .map((entry) => `
      <div class="hero-card" data-champion="${entry.champion}">
        <strong>${localizeChampionName(entry.champion)}</strong>
        <div class="win">
          <span class="tier-tag ${entry.tier}">${entry.tier}</span>
          <span> ${entry.winRate}%</span>
        </div>
      </div>
    `)
    .join('');

  championSelect.innerHTML = state.recommendedChampions
    .map((entry) => `<option value="${entry.champion}">${localizeChampionName(entry.champion)}</option>`)
    .join('');

  if (!state.recommendedChampions.some((entry) => entry.champion === state.champion)) {
    state.champion = state.recommendedChampions[0].champion;
  }
  championSelect.value = state.champion;

  heroRecommendationsEl.querySelectorAll('.hero-card').forEach((card) => {
    card.addEventListener('click', async () => {
      const champion = card.dataset.champion;
      championSelect.value = champion;
      state.champion = champion;
      state.selectedRunes = [];
      state.runeOptions = championPoolMap[champion] || [];
      renderSelectedRunes();
      await refreshRecommendation();
    });
  });
}

function applyStatusBadge(status) {
  const tier = String(status || '普通');
  statusBadgeEl.textContent = tier;
  statusBadgeEl.className = `status-badge ${tier}`;
}

function renderRuneChoices(options = []) {
  const remaining = options.length
    ? options
    : state.runeOptions.filter((rune) => !state.selectedRunes.includes(rune));

  if (!remaining.length) {
    runeGridEl.innerHTML = '<div class="legend">本局海克斯符文已选满，建议记录本局结果。</div>';
    return;
  }

  runeGridEl.innerHTML = remaining
    .map((entry) => {
      const rune = typeof entry === 'string' ? entry : entry.rune;
      const type = typeof entry === 'string' ? '拉' : entry.type;
      const displayRune = localizeRuneName(rune);
      return `
        <button class="rune-option" data-rune="${rune}" data-type="${type}">
          <div>${displayRune}</div>
          <small class="tier-tag ${type}">${type}</small>
        </button>
      `;
    })
    .join('');

  runeGridEl.querySelectorAll('.rune-option').forEach((button) => {
    button.addEventListener('click', async () => {
      const rune = button.dataset.rune;
      // Ignore duplicates and enforce the 3-run hexcore limit.
      if (state.selectedRunes.includes(rune)) {
        return;
      }
      if (state.selectedRunes.length >= 3) {
        suggestionTextEl.textContent = '本局三格海克斯符文已选满，请记录本局结果。';
        return;
      }
      state.selectedRunes.push(rune);
      renderSelectedRunes();
      await refreshRecommendation();
    });
  });
}

async function refreshRecommendation() {
  try {
    const selected = state.selectedRunes.join(',');
    const response = await fetchJson(`${API_BASE}/api/champions/${encodeURIComponent(state.champion)}/recommend?selected=${encodeURIComponent(selected)}`);

    const data = response.data || {};
    const optionList = Array.isArray(data.options) && data.options.length ? data.options : state.runeOptions
      .filter((rune) => !state.selectedRunes.includes(rune))
      .map((rune) => ({ rune, type: '拉' }));

    state.runeOptions = championPoolMap[state.champion] || [];
    renderRuneChoices(optionList);

    if (!data.recommendation) {
      const fallbackStatus = data.step > 0 ? '普通' : '拉';
      applyStatusBadge(fallbackStatus);
      suggestionTextEl.textContent = data.reason || '没有更多建议。';
      return;
    }

    const recommendedTier = optionList[0]?.type || '普通';
    const equipmentText = Array.isArray(data.equipmentSuggestions) && data.equipmentSuggestions.length
      ? data.equipmentSuggestions.map(localizeEquipmentName).join(' / ')
      : '暂无装备建议';
    const skillText = Array.isArray(data.skillSuggestions) && data.skillSuggestions.length
      ? data.skillSuggestions.map(localizeSkillTag).join(' / ')
      : '暂无技能建议';
    const recommendedText = data.recommendationZh || data.recommendationDisplay || data.recommendation || '当前建议';
    const sourceText = data.decisionSourceLabel || localizeDecisionSource(data.decisionSource);

    applyStatusBadge(recommendedTier);
    suggestionTextEl.innerHTML = `
      <div class="meta-row">
        <div><strong>${recommendedText}</strong>（${data.confidence}%）</div>
        <span class="tiny-badge">${sourceText}</span>
      </div>
      <div>${data.reason}</div>
      <div class="legend">装备：${equipmentText}</div>
      <div class="legend">技能：${skillText}</div>
      <div class="legend">外部胜率：${data.publicBuildWinRate ? `${(data.publicBuildWinRate * 100).toFixed(1)}%` : 'N/A'} | 本地胜率：${data.localWinRate ? `${(data.localWinRate * 100).toFixed(1)}%` : 'N/A'}</div>
    `;
  } catch (error) {
    applyStatusBadge('拉完了');
    suggestionTextEl.textContent = `无法连接推荐服务（${API_BASE}）。请确认应用已启动后重试。`;
  }
}

async function loadChampions() {
  let recommendedEntries = [];
  try {
    const poolResponse = await fetchJson(`${API_BASE}/api/champions/pool?limit=5`);
    const pool = Array.isArray(poolResponse.data) && poolResponse.data.length
      ? poolResponse.data
      : [];

    if (pool.length) {
      recommendedEntries = pool;
    } else {
      const leaderboardResponse = await fetchJson(`${API_BASE}/api/champions/leaderboard`);
      recommendedEntries = (leaderboardResponse && leaderboardResponse.data) || [];
    }
  } catch {
    // Backend unavailable yet -> fall back to the local tier hint so the UI
    // is not stuck. refreshRecommendation will surface a clear message later.
    recommendedEntries = Object.keys(championPoolMap).map((champion) => ({
      champion,
      winRate: 50,
      tier: champion === state.champion ? '夯' : '普通',
    }));
  }

  renderHeroRecommendations(recommendedEntries.slice(0, 5));
  state.runeOptions = championPoolMap[state.champion] || [];

  renderSelectedRunes();
  try {
    await refreshRecommendation();
  } catch {
    // Already surfaced inside refreshRecommendation; keep going.
  }
}

championSelect.addEventListener('change', async () => {
  const nextChampion = championSelect.value;
  if (!nextChampion) {
    return;
  }

  state.champion = nextChampion;
  state.selectedRunes = [];
  state.runeOptions = championPoolMap[state.champion] || [];
  renderSelectedRunes();
  await refreshRecommendation();
});

closeWindowBtn.addEventListener('click', () => {
  window.close();
});

exportLogsBtn.addEventListener('click', async () => {
  const response = await fetch(`${API_BASE}/api/logs/export`);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'hex_mayhem_logs.txt';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
});

document.querySelectorAll('.outcome-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    const outcome = button.dataset.outcome;
    const payload = {
      champion: state.champion,
      selectedRunes: state.selectedRunes,
      outcome,
    };

    await fetchJson(`${API_BASE}/api/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    state.selectedRunes = [];
    renderSelectedRunes();
    await refreshRecommendation();
  });
});

loadChampions();

const roundInput = document.getElementById('round-input');
const roundSubmit = document.getElementById('round-submit');
const roundResult = document.getElementById('round-result');
const directionSubmit = document.getElementById('direction-submit');
const directionResult = document.getElementById('direction-result');

function currentChampion() {
  // 回退：下拉选中的英雄名是英文 key（如 Xayah）。
  return state.champion || championSelect.value || 'Xayah';
}

async function showDirection() {
  const champion = currentChampion();
  try {
    const res = await fetchJson(`${API_BASE}/api/champions/${encodeURIComponent(champion)}/direction`);
    const data = res.data || {};
    directionResult.innerHTML = data.direction && data.direction.length
      ? `<strong>${localizeChampionName(champion)}</strong> 增幅方向：${data.direction.join(' → ')}`
      : '暂无该英雄方向数据。';
  } catch (error) {
    directionResult.textContent = '获取方向失败，请确认英雄在本地目录。';
  }
}

async function submitRound() {
  const champion = currentChampion();
  const raw = String(roundInput.value || '').trim();
  const offered = raw.split(/[,，\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  if (!offered.length) {
    roundResult.innerHTML = '<span class="uncovered-card">请先输入本轮出现的 1~3 张卡名。</span>';
    return;
  }
  try {
    const res = await fetchJson(`${API_BASE}/api/champions/${encodeURIComponent(champion)}/round`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offered }),
    });
    const data = res.data || {};
    if (!res.ok) {
      roundResult.innerHTML = `<span class="uncovered-card">${data.error || '请求失败'}</span>`;
      return;
    }
    if (data.best) {
      roundResult.innerHTML = `本轮建议选：<span class="pick-card">${data.best}</span>；顺序：${data.byOrder.join(' → ')}`;
    } else {
      roundResult.innerHTML = '本轮 3 张都未收录，无法评估。<span class="uncovered-card">（收录全卡后即可给出建议）</span>';
    }
    if (Array.isArray(data.uncovered) && data.uncovered.length) {
      const extra = document.createElement('div');
      extra.className = 'uncovered-card';
      extra.textContent = `未收录（待录入增幅表）: ${data.uncovered.join('、')}`;
      roundResult.appendChild(extra);
    }
  } catch (error) {
    roundResult.innerHTML = '<span class="uncovered-card">评估失败，请确认服务已启动。</span>';
  }
}

roundSubmit && roundSubmit.addEventListener('click', submitRound);
directionSubmit && directionSubmit.addEventListener('click', showDirection);
if (roundInput) {
  roundInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      submitRound();
    }
  });
}

window.addEventListener('error', (event) => {
  reportClientError('uncaught renderer error', {
    message: event.message,
    source: event.filename,
    line: event.lineno,
    column: event.colno,
  });
});

window.addEventListener('unhandledrejection', (event) => {
  reportClientError('unhandled renderer rejection', {
    reason: event.reason instanceof Error ? event.reason.message : String(event.reason),
  });
});
