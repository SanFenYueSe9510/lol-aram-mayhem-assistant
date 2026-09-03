import * as cheerio from 'cheerio';
import { championCatalog, championNames } from '../data/championData.js';
import { getPublicDataSnapshot, savePublicDataSnapshot } from './database.js';
import { logInfo, logWarn, logError } from './logger.js';

const FALLBACK_LOOKUP = Object.fromEntries(
  Object.entries(championCatalog).map(([key, value]) => [key, value.publicBuilds || []])
);

function normalizePublicWinRate(value) {
  const normalized = Number(value ?? 0.5);
  if (!Number.isFinite(normalized) || normalized <= 0) {
    return 0.5;
  }
  return normalized;
}

function extractBuildsFromHtml(html) {
  const $ = cheerio.load(html);
  const buildCandidates = [];
  const text = $.root().text();

  const candidateNames = [
    "Death's Ring",
    'Protein Shake',
    'Glass Cannon',
    'Stormsurge',
    'Juggernaut',
    'Glacial Buckler',
    'Guardian',
  ];

  const matches = candidateNames.filter((name) => text.includes(name));
  if (matches.length) {
    buildCandidates.push({
      name: 'OP.GG build snapshot',
      winRate: 0.53,
      source: 'opgg',
      augments: matches.slice(0, 3),
    });
  }

  const scripts = $('script').toArray();
  scripts.forEach((script) => {
    const content = $(script).html() || '';
    const matchJson = content.match(/\{\s*"name"\s*:\s*"[^"]+"\s*,\s*"augments"\s*:\s*\[[^\]]+\]/i);
    if (matchJson) {
      try {
        const parsed = JSON.parse(matchJson[0].replace(/'/g, '"'));
        if (Array.isArray(parsed.augments) && parsed.augments.length) {
          buildCandidates.push({
            name: parsed.name || 'OP.GG build snapshot',
            winRate: normalizePublicWinRate(parsed.winRate),
            augments: parsed.augments,
            source: 'opgg',
          });
        }
      } catch {
        // Ignore malformed script matches and keep fallback parsing.
      }
    }
  });

  const unique = new Map();
  buildCandidates.forEach((build) => {
    const key = JSON.stringify(build.augments.slice(0, 3));
    if (!unique.has(key)) {
      unique.set(key, build);
    }
  });

  return [...unique.values()];
}

export async function fetchRiotChampionMetadata(championName, { forceRefresh = false } = {}) {
  const championKey = String(championName || '').trim();
  if (!championKey) {
    return null;
  }

  if (!forceRefresh) {
    const cached = getPublicDataSnapshot(championKey, 'riot', 24 * 60 * 60 * 1000);
    if (cached) {
      logInfo('riot cache hit', { champion: championKey });
      return { ...cached, cacheHit: true };
    }
  }

  try {
    const versionsResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
    const versions = await versionsResponse.json();
    const latest = Array.isArray(versions) ? versions[0] : 'latest';
    const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${latest}/data/zh_CN/champion.json`);
    const data = await response.json();
    const championMeta = data?.data?.[championKey] || null;

    if (!championMeta) {
      logWarn('riot metadata not found', { champion: championKey, patch: latest });
      return null;
    }

    const payload = {
      champion: championKey,
      source: 'riot',
      patch: latest,
      data: championMeta,
      fallbackUsed: false,
    };

    savePublicDataSnapshot({ champion: championKey, source: 'riot', payload });
    logInfo('riot metadata refreshed', { champion: championKey, patch: latest });
    return payload;
  } catch (error) {
    logError('riot metadata fetch failed', { champion: championKey, error: error instanceof Error ? error.message : String(error) });
    return null;
  }
}

export async function fetchChampionBuildSnapshot(championName, { forceRefresh = false } = {}) {
  const championKey = String(championName || '').trim();
  const fallback = FALLBACK_LOOKUP[championKey] || [];

  if (!forceRefresh) {
    const cached = getPublicDataSnapshot(championKey, 'opgg', 24 * 60 * 60 * 1000);
    if (cached) {
      logInfo('opgg cache hit', { champion: championKey, source: cached.source || 'opgg' });
      return {
        ...cached,
        cacheHit: true,
      };
    }
  }

  // Real ARAM Mayhem (海克斯大乱斗) build pages on OP.GG. These are the actual
  // URLs for the mode; the older `?role=aram` build pages were a different mode
  // and no longer represent Mayhem augments.
  const urls = [
    `https://op.gg/zh-cn/lol/modes/aram-mayhem/${encodeURIComponent(championKey.toLowerCase())}/build`,
    `https://www.op.gg/modes/aram-mayhem/${encodeURIComponent(championKey.toLowerCase())}/build`,
  ];

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: 'https://www.op.gg/',
        },
      });

      if (!response.ok) {
        continue;
      }

      const html = await response.text();
      const builds = extractBuildsFromHtml(html);
      if (builds.length) {
        const result = {
          champion: championKey,
          source: 'opgg',
          builds,
          fetchedFrom: url,
          fallbackUsed: false,
        };
        savePublicDataSnapshot({ champion: championKey, source: 'opgg', payload: result });
        logInfo('opgg snapshot refreshed', { champion: championKey, fetchedFrom: url, buildCount: builds.length });
        return result;
      }
    } catch (error) {
      logWarn('opgg fetch try failed', { champion: championKey, url, error: error instanceof Error ? error.message : String(error) });
    }
  }

  const result = {
    champion: championKey,
    source: 'local-catalog',
    builds: fallback,
    fetchedFrom: 'local-fallback',
    fallbackUsed: true,
  };
  savePublicDataSnapshot({ champion: championKey, source: 'opgg', payload: result });
  logWarn('using fallback catalog for opgg data', { champion: championKey, fallbackCount: fallback.length });
  return result;
}

export async function getChampionPublicSnapshot(championName, { forceRefresh = false } = {}) {
  const championKey = String(championName || '').trim();
  const opggSnapshot = await fetchChampionBuildSnapshot(championKey, { forceRefresh });
  const riotSnapshot = await fetchRiotChampionMetadata(championKey, { forceRefresh });

  const publicBuilds = opggSnapshot?.builds?.length ? opggSnapshot.builds : (championCatalog[championKey]?.publicBuilds || []);
  const riotPatch = riotSnapshot?.patch || championCatalog[championKey]?.patch || 'unknown';
  const winRateSource = publicBuilds[0]?.winRate || championCatalog[championKey]?.heroWinRate || 0.5;

  return {
    champion: championKey,
    source: 'multi-source',
    sources: [opggSnapshot?.source || 'local-catalog', riotSnapshot ? 'riot' : null].filter(Boolean),
    patch: riotPatch,
    riotMeta: riotSnapshot?.data || null,
    builds: publicBuilds,
    publicBuildWinRate: normalizePublicWinRate(winRateSource),
    fallbackUsed: Boolean(opggSnapshot?.fallbackUsed) || !riotSnapshot,
  };
}

export async function refreshPublicDataCache(force = false) {
  const startedAt = Date.now();
  logInfo('starting public data cache refresh', { force, championCount: championNames.length });
  for (const champion of championNames) {
    try {
      await fetchChampionBuildSnapshot(champion, { forceRefresh: force });
      await fetchRiotChampionMetadata(champion, { forceRefresh: force });
    } catch (error) {
      logError('cache refresh failed for champion', { champion, error: error instanceof Error ? error.message : String(error) });
    }
  }
  logInfo('public data cache refresh complete', { elapsedMs: Date.now() - startedAt });
}

export async function buildPublicChampionPool(limit = 5) {
  const ranked = await Promise.all(
    championNames.map(async (champion) => {
      const snapshot = await getChampionPublicSnapshot(champion);
      const top = snapshot.builds?.[0] || { winRate: championCatalog[champion]?.heroWinRate || 0.5 };
      const winRate = normalizePublicWinRate(top.winRate || championCatalog[champion]?.heroWinRate || 0.5);
      return {
        champion,
        winRate: Number((winRate * 100).toFixed(1)),
        tier: winRate >= 0.58 ? '夯爆了' : winRate >= 0.54 ? '夯' : winRate >= 0.5 ? '普通' : winRate >= 0.47 ? '拉' : '拉完了',
        sources: snapshot.sources || ['local-catalog'],
        patch: snapshot.patch || 'unknown',
      };
    })
  );

  return ranked.sort((left, right) => right.winRate - left.winRate).slice(0, Math.max(1, Number(limit) || 5));
}
