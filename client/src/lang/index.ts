import { ref } from 'vue';
import zhCN from './zh-CN';
import enUS from './en-US';

export type Locale = 'zh-CN' | 'en-US';

export const SUPPORTED_LOCALES: Locale[] = ['zh-CN', 'en-US'];
export const LOCALE_LABELS: Record<Locale, string> = {
  'zh-CN': '中文',
  'en-US': 'English',
};

const messages: Record<Locale, Record<string, unknown>> = {
  'zh-CN': zhCN as unknown as Record<string, unknown>,
  'en-US': enUS as unknown as Record<string, unknown>,
};

const STORAGE_KEY = 'mwm-lang';

function isLocale(value: string | null): value is Locale {
  return value === 'zh-CN' || value === 'en-US';
}

function detectLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
    const nav = window.navigator.language;
    if (nav && nav.toLowerCase().startsWith('zh')) return 'zh-CN';
  } catch {
    // Storage or navigator unavailable; fall through to default.
  }
  return 'zh-CN';
}

export const locale = ref<Locale>(detectLocale());

function applyHtmlAttrs(): void {
  try {
    document.documentElement.setAttribute('lang', locale.value);
  } catch {
    // Document may be unavailable during SSR/import.
  }
}

export function setLocale(next: Locale): void {
  locale.value = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
  applyHtmlAttrs();
}

applyHtmlAttrs();

function resolvePath(source: Record<string, unknown>, path: string): unknown {
  let current: unknown = source;
  for (const part of path.split('.')) {
    if (current && typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const value: unknown =
    resolvePath(messages[locale.value], key) ?? resolvePath(messages['zh-CN'], key);
  let text = typeof value === 'string' ? value : key;
  if (vars) {
    for (const [name, replacement] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(replacement));
    }
  }
  return text;
}

export function useI18n() {
  return { locale, t, setLocale, locales: SUPPORTED_LOCALES, labels: LOCALE_LABELS };
}
