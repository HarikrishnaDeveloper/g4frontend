import type Ionicons from '@expo/vector-icons/Ionicons';

export type Choice = {
  id: string;
  label: string;
  hint?: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** What Di says when this answer is tapped. */
  reply: string;
};

export const LANGUAGES: Choice[] = [
  { id: 'en', label: 'English', hint: 'Questions in English', icon: 'language', reply: 'Great, English it is!' },
  { id: 'ta', label: 'Tamil', hint: 'தமிழ்', icon: 'text', reply: 'Vanakkam! Tamil it is.' },
];

export const SOURCES: Choice[] = [
  { id: 'friends_family', label: 'Family / Friends', icon: 'people', reply: 'Say thanks to them from me!' },
  { id: 'instagram_facebook', label: 'Instagram / Facebook', icon: 'logo-instagram', reply: 'Glad you stopped scrolling for us!' },
  { id: 'youtube', label: 'YouTube', icon: 'logo-youtube', reply: 'Nice! Now let’s practise too.' },
  { id: 'google', label: 'Google Search', icon: 'logo-google', reply: 'Good searching! You found us.' },
  { id: 'other', label: 'Other', icon: 'ellipsis-horizontal', reply: 'However you got here, welcome!' },
];

export const EXPERIENCE: Choice[] = [
  { id: 'new', label: 'Newbie (Just Started)', icon: 'leaf', reply: 'Everyone starts here. I’ll guide you!' },
  { id: 'under_1_year', label: 'Less than 1 Year', icon: 'walk', reply: 'Good start! Let’s build on it.' },
  { id: '2_to_5_years', label: '2–5 Years', icon: 'barbell', reply: 'That’s real dedication!' },
  { id: 'over_5_years', label: 'More than 5 Years', icon: 'trophy', reply: 'Wow! This could be your year.' },
];

export const GOALS: (Choice & { minutes: number })[] = [
  { id: '3', minutes: 3, label: '3 Minutes', hint: 'Easy', icon: 'cafe', reply: 'Small steps every day add up!' },
  { id: '10', minutes: 10, label: '10 Minutes', hint: 'Regular', icon: 'time', reply: 'A great habit to build!' },
  { id: '15', minutes: 15, label: '15 Minutes', hint: 'Serious', icon: 'flash', reply: 'Serious practice. I like it!' },
  { id: '30', minutes: 30, label: '30 Minutes', hint: 'Intense', icon: 'rocket', reply: 'Amazing! Let’s aim for the top.' },
];
