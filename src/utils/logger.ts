/**
 * Structured, level-aware console logger.
 * Outputs timestamped log lines to stdout/stderr.
 * No external dependencies — purely console-based.
 */

import type { LogLevel } from "../types/index.js";

/** Numeric weight for log level comparison */
const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/** ANSI color codes for terminal output */
const COLORS = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  blue: "\x1b[34m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
} as const;

/** Global minimum log level — set once via setLogLevel() */
let currentLevel: LogLevel = "info";

/**
 * Set the minimum log level. Messages below this level are suppressed.
 * Should be called once during application startup with config.logLevel.
 */
export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

/**
 * Returns true if a message at the given level should be emitted.
 */
function shouldLog(level: LogLevel): boolean {
  return LOG_LEVEL_WEIGHT[level] >= LOG_LEVEL_WEIGHT[currentLevel];
}

/**
 * Format a log line: [TIMESTAMP] [LEVEL] message {meta}
 */
function formatMessage(level: LogLevel, message: string, meta?: object): string {
  const ts = new Date().toISOString();
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";
  return `[${ts}] [${level.toUpperCase().padEnd(5)}] ${message}${metaStr}`;
}

/** Log a debug message (suppressed unless LOG_LEVEL=debug) */
export function debug(message: string, meta?: object): void {
  if (!shouldLog("debug")) return;
  console.debug(`${COLORS.dim}${formatMessage("debug", message, meta)}${COLORS.reset}`);
}

/** Log an informational message */
export function info(message: string, meta?: object): void {
  if (!shouldLog("info")) return;
  console.info(`${COLORS.cyan}${formatMessage("info", message, meta)}${COLORS.reset}`);
}

/** Log a warning message */
export function warn(message: string, meta?: object): void {
  if (!shouldLog("warn")) return;
  console.warn(`${COLORS.yellow}${formatMessage("warn", message, meta)}${COLORS.reset}`);
}

/** Log an error message — always writes to stderr */
export function error(message: string, err?: Error | unknown, meta?: object): void {
  if (!shouldLog("error")) return;
  const errorMeta = err instanceof Error
    ? { ...meta, errorName: err.name, errorMessage: err.message }
    : meta;
  console.error(`${COLORS.red}${formatMessage("error", message, errorMeta)}${COLORS.reset}`);
}

/** Convenience logger object for passing around as a dependency */
export const logger = { debug, info, warn, error, setLogLevel } as const;
