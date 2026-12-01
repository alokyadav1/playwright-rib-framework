import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getRuntimeContext } from './runtime-context.js';

export const SOURCE_ROOT = resolve(process.cwd(), 'src');
const fileCache = new Map<string, unknown>();

export function readJson<T extends object>(file: string, optional = false): T {
  if (fileCache.has(file)) return fileCache.get(file) as T;
  if (!existsSync(file)) {
    if (optional) return {} as T;
    const { env, bank, locale } = getRuntimeContext();
    throw new Error(`Missing file: ${file} (TEST_ENV=${env}, BANK=${bank}, LOCALE=${locale})`);
  }
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as T;
  fileCache.set(file, parsed);
  return parsed;
}
