// Shared settings for the browser tests (see tests/README.md).
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const R0 = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
export const PORT = process.env.HB_TEST_PORT || '8798';
export const OUT = join(R0, 'tests', 'out') + '/';
mkdirSync(OUT, { recursive: true });

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
export const CHROME = CANDIDATES.find((p) => p && existsSync(p));
if (!CHROME) throw new Error('Chrome not found: set the CHROME environment variable to its path');
