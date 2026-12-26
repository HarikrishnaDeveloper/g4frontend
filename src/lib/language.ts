import type { Localized } from '@/types/api';

import type { Language } from './store';

export const localName = (item: Localized, language: Language) => (language === 'ta' ? item.nameTa : item.nameEn);
