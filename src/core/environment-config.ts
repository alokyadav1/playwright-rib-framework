import { resolve } from 'node:path';
import { readJson, SOURCE_ROOT } from './json-file.js';
import { getRuntimeContext } from './runtime-context.js';

export type EnvConfig = { baseURL: string; apiBaseURL?: string };

export function readEnvConfig(): EnvConfig {
  const { env, bank } = getRuntimeContext();
  const all = readJson<Record<string, EnvConfig>>(resolve(SOURCE_ROOT, 'config', 'environments', `${env}.json`));
  const cfg = all[bank];
  if (!cfg) throw new Error(`No config for bank "${bank}" in environments/${env}.json`);

  const apiBaseURL = process.env.API_BASE_URL?.trim() || cfg.apiBaseURL?.trim();
  const merged: EnvConfig = {
    baseURL: process.env.BASE_URL ?? cfg.baseURL,
    ...(apiBaseURL ? { apiBaseURL } : {}),
  };
  for (const [name, value] of Object.entries(merged)) {
    if (value === undefined) continue;
    if (!URL.canParse(value) || !/^https?:\/\//i.test(value)) {
      throw new Error(`${name} must be an absolute HTTP(S) URL`);
    }
  }
  return merged;
}
