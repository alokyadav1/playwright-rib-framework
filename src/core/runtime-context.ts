const DEFAULT_LOCALE = 'en-in';

export type RuntimeContext = { env: string; bank: string; locale: string; browserLocale: string };

export function getRuntimeContext(): RuntimeContext {
  const env = (process.env.TEST_ENV ?? 'dev').toLowerCase();
  const bank = (process.env.BANK ?? 'demo').toLowerCase();
  const locale = (process.env.LOCALE ?? DEFAULT_LOCALE).toLowerCase();
  for (const [name, value] of Object.entries({ TEST_ENV: env, BANK: bank, LOCALE: locale })) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new Error(`Invalid ${name}`);
  }
  return { env, bank, locale, browserLocale: new Intl.Locale(locale).toString() };
}
