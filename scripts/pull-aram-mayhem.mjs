// OP.GG ARAM Mayhem（海克斯大乱斗）真实数据拉取/验证脚本。
//
// 用途：在可以访问 op.gg 的网络环境下运行，按你项目对接的真实 URL
//   https://op.gg/zh-cn/lol/modes/aram-mayhem/{champion}/build
// 提取「增幅装置」（该模式真实符文，随英雄不同）的当前顺序、技能加点、出装建议，
// 输出规范化 JSON，供固化进 src/data/championData.js。
//
// 用法：
//   node scripts/pull-aram-mayhem.mjs Xayah
//   node scripts/pull-aram-mayhem.mjs Xayah Ashe Katarina   (可一次多英雄)
//   加 --raw 可把原始 HTML 存到 data/pulls/<champion>.html 便于人工核对解析。
//
// 注意：这是“结构验证器”——不要照抄猜测。若某英雄解析为空，请把它的 --raw
// HTML 发回，我们按真实结构修正锚点后再填充数据，避免再造一套伪抓取。

import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';

const DEST = path.resolve('data', 'pulls');

function slug(champion) {
  return String(champion || '').trim().toLowerCase();
}

// 页内区块之间的中文锚点，用于把正文切成“增幅装置/技能/装备”等段落。
// （OP.GG 文案会随版本/语言变化，真机见 --raw 结果后可在下方补锚点。）
const SECTION_ANCHORS = ['增幅装置', '召唤师技能推荐', '技能加点', '核心装备', '装备', '出装', '技能'];
const SUBSECTION_ANCHORS = ['出门装', '鞋子', '核心装备'];

function jsonSafe(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * 从整页 body 文本中挑出 anchorSec 之后、下一个 sibling 锚点之前的那一段行。
 */
function sliceSection(bodyText) {
  const lines = jsonSafe(bodyText);
  const sections = {};
  let currentKey = 'head';

  for (const line of lines) {
    const matched = SECTION_ANCHORS.find((a) => line.includes(a));
    if (matched) {
      // 只当作新段起点（避免“技能加点”内部再重复切）。
      currentKey = matched;
      sections[currentKey] = sections[currentKey] || [];
      continue;
    }
    if (!sections[currentKey]) {
      sections[currentKey] = [];
    }
    sections[currentKey].push(line);
  }
  return sections;
}

async function fetchChampionHtml(champion) {
  const url = `https://op.gg/zh-cn/lol/modes/aram-mayhem/${slug(champion)}/build`;
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  const html = await response.text();
  return { url, html };
}

function guessWinlines(section, champion) {
  const out = [];
  for (const line of section.slice(1, 6)) {
    const m = line.match(/([\d.]+)\s*%/);
    if (m) {
      out.push({ champion, valueRaw: m[1] + '%', context: line.slice(-60) });
    }
  }
  return out;
}

async function run(champions) {
  fs.mkdirSync(DEST, { recursive: true });
  const result = { fetchedAt: new Date().toISOString(), champions: [] };

  for (const champion of champions) {
    const entry = { champion, url: null, error: null, augmentOrder: [], skillOrder: [], equipHints: [], percentLines: [], rawHtmlPath: null };
    try {
      const { url, html } = await fetchChampionHtml(champion);
      entry.url = url;

      if (process.argv.includes('--raw')) {
        const rawPath = path.join(DEST, `${slug(champion)}.html`);
        fs.writeFileSync(rawPath, html, 'utf8');
        entry.rawHtmlPath = rawPath;
      }

      const $ = cheerio.load(html);
      const bodyText = $('body').text();
      const sections = sliceSection(bodyText);

      // 增幅装置：一个有序的名字列表。OP.GG 通常同时给英文名(alt/title)与中文，
      // 正文中的这段我们取整段文本行并去掉明显非符文文案。
      const rawAug = sections['增幅装置'] || [];
      entry.augmentOrder = rawAug
        .filter((l) => l.length <= 40)
        .slice(0, 24);

      entry.skillOrder = (sections['技能加点'] || []).slice(0, 24);
      entry.equipHints = (sections['核心装备'] || []).slice(0, 24);
      entry.percentLines = guessWinlines(rawAug, champion);

      console.log(`\n=== ${champion} ===`);
      console.log('URL:', url);
      console.log('增幅装置序:', JSON.stringify(entry.augmentOrder, null, 0));
      console.log('胜率行:', JSON.stringify(entry.percentLines));
      console.log('技能加点(sample):', JSON.stringify(entry.skillOrder.slice(0, 6)));
    } catch (error) {
      entry.error = error instanceof Error ? error.message : String(error);
      console.error(`\n!!! ${champion}: ${entry.error}`);
    }
    result.champions.push(entry);
  }

  const outPath = path.join(DEST, 'opgg-aram-mayhem-pull.json');
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2), 'utf8');
  console.log('\n已写入:', outPath);
  return result;
}

const champions = process.argv.filter((a, i) => i >= 2 && !a.startsWith('--'));
if (!champions.length) {
  console.error('用法: node scripts/pull-aram-mayhem.mjs Xayah Ashe … [--raw]');
  process.exitCode = 1;
} else {
  await run(champions);
}
