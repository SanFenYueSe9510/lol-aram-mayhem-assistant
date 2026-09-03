import fs from 'node:fs';
import path from 'node:path';
import { getDataRoot } from './paths.js';

// Log directory follows the same userData/data-root rule as the database so
// packaged builds never try to write next to an ASAR.
const logDir = path.join(await getDataRoot(), 'logs');

// Migrate legacy log filename once (aram_mayhem.log -> hex_mayhem.log).
const legacyLogFile = path.join(logDir, 'aram_mayhem.log');
const logFile = path.join(logDir, 'hex_mayhem.log');
if (!fs.existsSync(logFile) && fs.existsSync(legacyLogFile)) {
  try {
    fs.mkdirSync(logDir, { recursive: true });
    fs.renameSync(legacyLogFile, logFile);
  } catch {
    // If migration fails (e.g. file locked), fall back to the new empty file.
  }
}

function ensureLogger() {
  fs.mkdirSync(logDir, { recursive: true });
  if (!fs.existsSync(logFile)) {
    fs.writeFileSync(logFile, '', 'utf8');
  }
}

function getTimestamp() {
  return new Date().toISOString();
}

function formatMessage(level, message, context) {
  const meta = context ? ` ${JSON.stringify(context)}` : '';
  return `[${getTimestamp()}] [${level}] ${message}${meta}\n`;
}

export function writeLog(level, message, context = null) {
  ensureLogger();
  const line = formatMessage(level, message, context);
  fs.appendFileSync(logFile, line, 'utf8');
  return line;
}

export function logInfo(message, context = null) {
  return writeLog('INFO', message, context);
}

export function logWarn(message, context = null) {
  return writeLog('WARN', message, context);
}

export function logError(message, context = null) {
  return writeLog('ERROR', message, context);
}

export function tailLogs(lines = 200) {
  ensureLogger();
  const content = fs.readFileSync(logFile, 'utf8');
  const allLines = content.split(/\r?\n/).filter(Boolean);
  return allLines.slice(-Math.max(1, Number(lines) || 200));
}

export function exportLogs() {
  ensureLogger();
  return fs.readFileSync(logFile, 'utf8');
}

export const LOG_PATH = logFile;
