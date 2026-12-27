import type Ionicons from '@expo/vector-icons/Ionicons';

import type { Language } from '@/lib/store';
import type { Category } from '@/types/api';

type Look = { icon: keyof typeof Ionicons.glyphMap; en: string; ta: string };

// Short names that fit up the side of a subject card, keyed by category id.
const LOOKS: Record<string, Look> = {
  grammar: { icon: 'text-outline', en: 'Grammar', ta: 'இலக்கணம்' },
  vocabulary: { icon: 'chatbubbles-outline', en: 'Vocabulary', ta: 'சொல்லகராதி' },
  'writing-skills': { icon: 'create-outline', en: 'Writing', ta: 'எழுதும் திறன்' },
  'technical-terms': { icon: 'construct-outline', en: 'Terms', ta: 'கலைச்சொற்கள்' },
  'reading-comprehension': { icon: 'reader-outline', en: 'Reading', ta: 'வாசித்தல்' },
  'simple-translation': { icon: 'language-outline', en: 'Translation', ta: 'மொழிபெயர்ப்பு' },
  'literature-scholars-tamil-service': { icon: 'library-outline', en: 'Literature', ta: 'இலக்கியம்' },
  'general-science': { icon: 'flask-outline', en: 'Science', ta: 'அறிவியல்' },
  geography: { icon: 'earth-outline', en: 'Geography', ta: 'புவியியல்' },
  'history-culture-of-india-national-movement': { icon: 'hourglass-outline', en: 'India History', ta: 'இந்திய வரலாறு' },
  'indian-polity': { icon: 'business-outline', en: 'Polity', ta: 'அரசியலமைப்பு' },
  'indian-economy-development-administration-in-tn': { icon: 'trending-up-outline', en: 'Economy', ta: 'பொருளாதாரம்' },
  'history-culture-heritage-movements-of-tn': { icon: 'flag-outline', en: 'TN History', ta: 'தமிழக வரலாறு' },
  aptitude: { icon: 'calculator-outline', en: 'Aptitude', ta: 'திறனறிவு' },
  reasoning: { icon: 'bulb-outline', en: 'Reasoning', ta: 'பகுத்தறிவு' },
};

export const categoryIcon = (id: string) => LOOKS[id]?.icon ?? 'book-outline';

export const shortName = (category: Pick<Category, 'id' | 'nameEn' | 'nameTa'>, language: Language) =>
  LOOKS[category.id]?.[language] ?? (language === 'ta' ? category.nameTa : category.nameEn);
