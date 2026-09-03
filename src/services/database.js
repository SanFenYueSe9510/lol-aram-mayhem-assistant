import fs from 'node:fs';
import path from 'node:path';
import { getDataRoot, getAppRoot } from './paths.js';

// ---------------------------------------------------------------------------
// Pure file/JSON store (no native / node:sqlite dependency).
//
// Why: the shipped Electron (v31) embeds Node 20, which has NO node:sqlite.
// Requiring it at import time made the app crash on startup under Electron even
// though it ran under the system Node 24 console. A plain JSON file store is
// portable across Electron (any Node) and any standalone Node, and is more than
// enough for this small amount of history plus a small public-data cache.
//
// The exported API stays identical to the previous sqlite-backed module, so
// callers (analysisEngine / opggScraper / server) do not need to change.
// ---------------------------------------------------------------------------

const dataDir = await getDataRoot();
fs.mkdirSync(dataDir, { recursive: true });

const STORE_PATH = path.join(dataDir, 'hex_mayhem.runtime.json');

function emptyShape() {
  return { matches: [], publicCache: {} };
}

function readStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      return {
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
        publicCache:
          parsed.publicCache && typeof parsed.publicCache === 'object' ? parsed.publicCache : {},
      };
    }
  } catch {
    // Corrupt store -> start clean but do not silently drop data.
    try {
      fs.copyFileSync(STORE_PATH, `${STORE_PATH}.corrupt-${Date.now()}`);
    } catch {
      // ignore
    }
  }
  return emptyShape();
}

function writeStore(value) {
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_PATH);
}

let store = readStore();

function persist() {
  writeStore(store);
}

// One-time migration from the legacy sqlite database (made on Node >= 22, where
// node:sqlite exists). Runs only when JSON is still empty. On machines / under
// Electron where node:sqlite is unavailable it safely becomes a no-op.
async function migrateFromLegacySqlite() {
  if (store.matches.length || Object.keys(store.publicCache).length) {
    return;
  }
  const candidates = [
    path.join(dataDir, 'hex_mayhem.sqlite'),
    path.join(dataDir, 'aram_mayhem.sqlite'),
  ].filter((p) => fs.existsSync(p));
  if (!candidates.length) {
    return;
  }
  let migrated = false;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    for (const dbPath of candidates) {
      const db = new DatabaseSync(dbPath);
      try {
        const matchRows = db.prepare('SELECT * FROM match_history').all();
        for (const m of matchRows || []) {
          let runes = [];
          try {
            runes = JSON.parse(m.selected_runes || '[]');
          } catch {
            runes = [];
          }
          store.matches.push({
            id: Number(m.id) || store.matches.length + 1,
            champion: m.champion,
            selected_runes: runes,
            outcome: m.outcome,
            created_at: m.created_at || new Date().toISOString(),
          });
        }
        const cacheRows = db.prepare('SELECT champion, source, payload FROM public_data_cache').all();
        for (const row of cacheRows || []) {
          const key = `${String(row.champion || '').trim()}|${String(row.source || '').trim()}`;
          if (!key || key === '|') continue;
          try {
            store.publicCache[key] = JSON.parse(row.payload);
          } catch {
            // ignore a malformed legacy row
          }
        }
      } finally {
        try {
          db.close();
        } catch {
          // ignore
        }
      }
      migrated = true;
      break; // import only from the first legacy file that exists
    }
  } catch {
    // node:sqlite unavailable -> no migration possible; safe no-op.
  }
  if (migrated) {
    persist();
  }
}

export { getAppRoot };

await migrateFromLegacySqlite();

// ------------------------------ public API --------------------------------

export function savePublicDataSnapshot({ champion, source, payload }) {
  const normalizedChampion = String(champion || '').trim();
  const normalizedSource = String(source || '').trim();
  const key = `${normalizedChampion}|${normalizedSource}`;
  if (!key || key === '|') {
    return null;
  }
  store.publicCache[key] = {
    payload: payload ?? null,
    fetchedAtMs: Date.now(),
    fetchedAt: new Date().toISOString(),
  };
  persist();
  return { champion: normalizedChampion, source: normalizedSource, fetchedAt: new Date().toISOString() };
}

export function getPublicDataSnapshot(champion, source, maxAgeMs = 24 * 60 * 60 * 1000) {
  const key = `${String(champion || '').trim()}|${String(source || '').trim()}`;
  if (!key || key === '|') {
    return null;
  }
  const entry = store.publicCache[key];
  if (!entry) {
    return null;
  }
  const fetchedMs = Number(entry.fetchedAtMs);
  if (!Number.isFinite(fetchedMs) || Date.now() - fetchedMs > maxAgeMs) {
    return null;
  }
  return entry.payload ?? null;
}

export function recordMatch({ champion, selectedRunes, outcome }) {
  const seen = new Set();
  const rawRunes = Array.isArray(selectedRunes) ? selectedRunes : [];
  const normalizedRunes = rawRunes
    .map((rune) => String(rune || '').trim())
    .filter((rune) => Boolean(rune) && !seen.has(rune) && seen.add(rune))
    .slice(0, 3);
  const normalizedChampion = String(champion || '').trim();
  const normalizedOutcome = outcome === 'win' ? 'win' : 'loss';

  if (!normalizedChampion || !normalizedRunes.length) {
    return null;
  }

  const nextId = store.matches.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0) + 1;
  const match = {
    id: nextId,
    champion: normalizedChampion,
    selected_runes: normalizedRunes,
    outcome: normalizedOutcome,
    created_at: new Date().toISOString(),
  };
  store.matches.unshift(match);
  persist();
  return {
    id: match.id,
    champion: normalizedChampion,
    selectedRunes: normalizedRunes,
    outcome: normalizedOutcome,
  };
}

export function getHistoryByChampion(champion) {
  const normalizedChampion = String(champion || '').trim();
  return store.matches
    .filter((m) => m.champion === normalizedChampion)
    .map((m) => ({
      champion: m.champion,
      selectedRunes: Array.isArray(m.selected_runes) ? m.selected_runes : [],
      outcome: m.outcome,
      created_at: m.created_at,
    }));
}

export function getChampionSummary(champion) {
  const history = getHistoryByChampion(champion);
  const total = history.length;
  const wins = history.filter((m) => m.outcome === 'win').length;
  return {
    champion: String(champion || '').trim(),
    totalMatches: total,
    winRate: total ? Number(((wins / total) * 100).toFixed(1)) : 0,
    history,
  };
}
