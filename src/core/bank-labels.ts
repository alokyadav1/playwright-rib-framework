import { resolve } from 'node:path';
import { readJson, SOURCE_ROOT } from './json-file.js';
import { getRuntimeContext } from './runtime-context.js';

export type Labels = Record<string, string>;
const DEFAULT_LOCALE = 'en-in';
const labelCache = new Map<string, Labels>();

export function readBankLabels(): Labels {
  const { bank, locale } = getRuntimeContext();
  const cacheKey = `${bank}/${locale}`;
  const cached = labelCache.get(cacheKey);
  if (cached) return { ...cached };

  const dir = resolve(SOURCE_ROOT, 'labels', bank);
  const fallback = readJson<Labels>(resolve(dir, `${DEFAULT_LOCALE}.json`));
  let labels = fallback;
  if (locale !== DEFAULT_LOCALE) {
    const localized = readJson<Labels>(resolve(dir, `${locale}.json`), true);
    const missing = Object.keys(fallback).filter((k) => !(k in localized));
    if (missing.length) console.warn(`[labels] ${bank}/${locale} missing keys: ${missing.join(', ')}`);
    labels = { ...fallback, ...localized };
  }
  labelCache.set(cacheKey, labels);
  return { ...labels };
}
