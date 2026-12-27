import { useWindowDimensions } from 'react-native';

/** The widest a column of text stays comfortable to read. */
export const COLUMN = 600;

/** Side padding: `min` on phones, more on tablets so the content stays a centred column. */
export function useGutter(min: number) {
  const { width } = useWindowDimensions();
  return { paddingHorizontal: Math.max(min, (width - COLUMN) / 2) };
}
