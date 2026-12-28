import type { Localized } from '@/types/api';

import type { Language } from './store';

/** Category IDs that belong to the General Tamil subject. */
const TAMIL_CATEGORY_IDS = new Set([
  'grammar',
  'vocabulary',
  'writing-skills',
  'technical-terms',
  'reading-comprehension',
  'simple-translation',
  'literature-scholars-tamil-service',
]);

/** Returns true when a category, paper subject, or ID belongs to the Tamil subject. */
export function isTamilSubject(value?: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  if (TAMIL_CATEGORY_IDS.has(normalized)) return true;
  return (
    normalized === 'tamil' ||
    normalized.includes('general tamil') ||
    normalized.includes('general-tamil') ||
    normalized.startsWith('tamil ') ||
    normalized.startsWith('tam-')
  );
}

/**
 * Tamil subject questions, options, and explanations must always remain in Tamil
 * regardless of the user's preferred app language.
 */
export const effectiveQuestionLanguage = (preferred: Language, forceTamil: boolean): Language =>
  forceTamil ? 'ta' : preferred;

export const localName = (item: Localized, language: Language) => (language === 'ta' ? item.nameTa : item.nameEn);
