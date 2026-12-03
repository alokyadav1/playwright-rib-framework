import { resolve } from 'node:path';
import { decryptDeep } from './crypto.js';
import { readJson, SOURCE_ROOT } from './json-file.js';
import { getRuntimeContext } from './runtime-context.js';

export type BankData = Record<string, unknown>;
type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => v !== null && typeof v === 'object' && !Array.isArray(v);
const dataCache = new Map<string, BankData>();

function deepMerge(base: Json, over: Json): Json {
  const out: Json = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = out[k];
    out[k] = isObject(v) && isObject(b) ? deepMerge(b, v) : v;
  }
  return out;
}

export function readBankData(options: { decrypt?: boolean } = {}): BankData {
  const { env, bank, locale } = getRuntimeContext();
  const cacheKey = `${env}/${bank}/${locale}`;
  if (!dataCache.has(cacheKey)) {
    const dir = resolve(SOURCE_ROOT, 'data', env, bank);
    const common = readJson<Json>(resolve(dir, 'common.json'));
    const localized = readJson<Json>(resolve(dir, `${locale}.json`), true);
    dataCache.set(cacheKey, deepMerge(common, localized));
  }
  const merged = structuredClone(dataCache.get(cacheKey) as BankData);
  return options.decrypt === false ? merged : (decryptDeep(merged) as BankData);
}
