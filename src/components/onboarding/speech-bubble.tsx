import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';

type Props = {
  text: string;
  /** The side Di is on. */
  tail: 'down' | 'left';
  onDone: () => void;
};

/** Types out what Di says. Give it a new `key` for a new line. */
export function SpeechBubble({ text, tail, onDone }: Props) {
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (typed >= text.length) return onDone();
    const timer = setTimeout(() => setTyped(typed + 1), typed === 0 ? 250 : 24);
    return () => clearTimeout(timer);
    // onDone only matters when the typing ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, text]);

  return (
    <View style={[styles.wrap, tail === 'left' ? styles.row : styles.column]}>
      {tail === 'left' && <View style={[styles.tail, styles.tailLeft]} />}
      <View style={styles.bubble} accessible accessibilityLabel={`Di says: ${text}`} accessibilityLiveRegion="polite">
        {/* The full text reserves the final size; the typed part draws on top. */}
        <Text style={[styles.text, { opacity: 0 }]}>{text}</Text>
        <Text style={[styles.text, styles.typed]}>{text.slice(0, typed)}</Text>
      </View>
      {tail === 'down' && <View style={[styles.tail, styles.tailDown]} />}
    </View>
  );
}

const TAIL = 14;
const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  row: { flexDirection: 'row' },
  column: { maxWidth: 330 },
  bubble: { flexShrink: 1, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: UI.bg, borderWidth: 1.5, borderColor: UI.border, borderRadius: 16 },
  text: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: UI.text },
  typed: { position: 'absolute', top: 12, left: 16, right: 16 },
  // A bordered square turned 45° and tucked under the bubble's edge.
  tail: { width: TAIL, height: TAIL, backgroundColor: UI.bg, borderColor: UI.border, transform: [{ rotate: '45deg' }], zIndex: 1 },
  tailDown: { marginTop: -TAIL / 2 - 1, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  tailLeft: { marginRight: -TAIL / 2 - 1, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
});
