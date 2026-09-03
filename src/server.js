import cors from 'cors';
import express from 'express';
import { championCatalog, championNames } from './data/championData.js';
import { getChampionInsight, getChampionLeaderboard, getChampionPool, getRecommendation } from './services/analysisEngine.js';
import { evalRound, getDirection } from './services/adviser.js';
import { getChampionSummary, recordMatch } from './services/database.js';
import { refreshPublicDataCache } from './services/opggScraper.js';
import { exportLogs, LOG_PATH, logError, tailLogs } from './services/logger.js';

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'Hex Mayhem Assistant',
    status: 'healthy',
    mode: 'local-file',
  });
});

app.get('/api/champions', (_req, res) => {
  res.json({
    ok: true,
    data: championNames,
  });
});

app.get('/api/champions/leaderboard', (_req, res) => {
  res.json({
    ok: true,
    data: getChampionLeaderboard(),
  });
});

app.get('/api/champions/pool', async (req, res) => {
  const limit = Number(req.query.limit || 5);
  const pool = await getChampionPool(limit);
  res.json({
    ok: true,
    data: pool,
    mode: 'system-recommended-pool',
  });
});

app.get('/api/champions/:name/recommend', async (req, res) => {
  const { name } = req.params;
  const selected = String(req.query.selected || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const recommendation = await getRecommendation(name, selected);
  res.json({ ok: true, data: recommendation });
});

app.get('/api/champions/:name/summary', (req, res) => {
  const summary = getChampionSummary(req.params.name);
  res.json({ ok: true, data: summary });
});

app.get('/api/champions/:name/insight', async (req, res) => {
  const insight = await getChampionInsight(req.params.name);
  res.json({ ok: true, data: insight });
});

// 口径 B（辅助）：只知道当前英雄时给出增幅方向短名单。
app.get('/api/champions/:name/direction', (req, res) => {
  const direction = getDirection(req.params.name);
  if (!direction) {
    return res.status(404).json({ ok: false, error: 'Champion not in catalog.' });
  }
  return res.json({ ok: true, data: direction });
});

// 口径 A（主）：局内本轮随机 3 张卡逐张评估。
app.post('/api/champions/:name/round', (req, res) => {
  const offered = req.body && Array.isArray(req.body.offered) ? req.body.offered : [];
  const result = evalRound(req.params.name, offered);
  if (!result.catalogFound) {
    return res.status(404).json({ ok: false, error: 'Champion not in catalog.', data: result });
  }
  return res.json({ ok: true, data: result });
});

app.post('/api/matches', (req, res) => {
  const { champion, selectedRunes, outcome } = req.body || {};

  if (!champion || !Array.isArray(selectedRunes) || !selectedRunes.length || !outcome) {
    return res.status(400).json({
      ok: false,
      error: 'champion, non-empty selectedRunes and outcome are required.',
    });
  }

  const match = recordMatch({ champion, selectedRunes, outcome });
  if (!match) {
    return res.status(400).json({
      ok: false,
      error: 'Unable to record match. Please select at least one hexcore rune first.',
    });
  }
  return res.json({ ok: true, data: match });
});

app.get('/api/logs', (req, res) => {
  const lines = Math.min(500, Math.max(20, Number(req.query.lines || 200)));
  res.json({
    ok: true,
    data: {
      path: LOG_PATH,
      lines: tailLogs(lines),
    },
  });
});

app.post('/api/logs/client', (req, res) => {
  const { message, context } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ ok: false, error: 'message is required.' });
  }

  logError(`renderer: ${message}`, context && typeof context === 'object' ? context : null);
  return res.json({ ok: true });
});

app.get('/api/logs/export', (_req, res) => {
  const payload = exportLogs();
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="hex_mayhem_logs.txt"');
  res.send(payload);
});

function scheduleDailyRefresh() {
  if (globalThis.__aramMayhemRefreshTimer) {
    clearTimeout(globalThis.__aramMayhemRefreshTimer);
  }

  const refreshMs = 24 * 60 * 60 * 1000;
  globalThis.__aramMayhemRefreshTimer = setTimeout(() => {
    refreshPublicDataCache().catch(() => undefined).finally(() => scheduleDailyRefresh());
  }, refreshMs);
}

export async function startServer(preferredPort = Number(process.env.PORT || 3000)) {
  const firstPort = validPort(preferredPort) ? preferredPort : 3000;
  const lastPort = firstPort + 20;
  for (let port = firstPort; port <= lastPort; port += 1) {
    try {
      const server = await new Promise((resolve, reject) => {
        const instance = app.listen(port);
        instance.once('listening', () => resolve(instance));
        instance.once('error', (error) => {
          instance.close();
          reject(error);
        });
      });
      console.log(`Hex Mayhem API listening on http://localhost:${port}`);

      scheduleDailyRefresh();
      refreshPublicDataCache().catch(() => undefined);
      return { server, port };
    } catch (error) {
      if (!error || error.code !== 'EADDRINUSE') {
        throw error;
      }
    }
  }

  throw new Error('No free port available in the preferred range.');
}

function validPort(value) {
  return Number.isInteger(value) && value > 0 && value <= 65535;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('server.js');
if (isDirectRun) {
  startServer().catch((error) => {
    console.error('Failed to start server:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
