// The app's single palette: white background, black text, grey secondary
// text, and the deep navy + orange bookmark from the Group 4 app icon.
// Green/red are kept only to mark right and wrong answers.
export const UI = {
  bg: '#FFFFFF',
  subtle: '#F4F6F9',

  text: '#0C1B2A',
  grey: '#5A6776',
  greyLight: '#94A0AD',

  border: '#E2E8F0',

  accent: '#013057',
  accentPressed: '#012240',
  accentSoft: '#EAF1F7',

  green: '#1E8E4E',
  greenSoft: '#E9F6EE',
  red: '#D33A2C',
  redSoft: '#FDECEA',

  /** The bookmark orange from the logo, also used for streaks. */
  flame: '#E14E05',

  radius: 8,
} as const;

/** The background must match the native splash screen in app.json. */
export const SPLASH = { background: '#013057', gradient: ['#0D4C80', '#013057', '#011C34'] } as const;
