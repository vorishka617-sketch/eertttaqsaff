import ru from '../locales/ru.json';
import en from '../locales/en.json';
import type { LanguageCode } from '../types/game';

export type LocaleDict = typeof ru;

const DICTS: Record<LanguageCode, LocaleDict> = {
  ru,
  en,
};

export function getDict(lang: LanguageCode = 'ru'): LocaleDict {
  return DICTS[lang] ?? DICTS.ru;
}

export function formatStr(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  let out = template;
  for (const k in vars) {
    out = out.replace(`{${k}}`, String(vars[k]));
  }
  return out;
}
