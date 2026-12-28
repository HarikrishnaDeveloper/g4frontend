import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import type { Language } from '@/lib/store';
import type { Letter } from '@/types/api';

export const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

type Content = {
  textTa: string | null;
  textEn: string | null;
  optionsTa: string[];
  optionsEn: string[];
  figure?: string | null;
};

type Props = {
  question: Content;
  language: Language;
  /** When true (General Tamil subject), always render Tamil text and options only. */
  forceTamil?: boolean;
  selected: Letter | null;
  /** The right options, once the answer may be shown. */
  accepted: Letter[] | null;
  onSelect?: (letter: Letter) => void;
};

/** The question in the reader's language, or always Tamil for Tamil subjects. */
function localize(q: Content, language: Language, forceTamil = false) {
  const tamil = { text: q.textTa, options: q.optionsTa };
  if (forceTamil) return tamil;
  const english = { text: q.textEn, options: q.optionsEn };
  const [first, second] = language === 'ta' ? [tamil, english] : [english, tamil];
  return first.text ? first : second;
}

export function QuestionCard({ question, language, forceTamil = false, selected, accepted, onSelect }: Props) {
  const { text, options } = localize(question, language, forceTamil);
  const long = (text?.length ?? 0) > 180;

  return (
    <View>
      <Text style={[styles.question, long && styles.questionLong]}>{text}</Text>
      {question.figure && (
        <Image source={{ uri: question.figure }} style={styles.figure} contentFit="contain" accessibilityLabel="Figure for this question" />
      )}
      <View style={styles.options} accessibilityRole="radiogroup">
        {LETTERS.map((letter, i) => {
          const chosen = selected === letter;
          const right = !!accepted?.includes(letter);
          const wrong = !!accepted && chosen && !right;
          const look = right ? LOOK.right : wrong ? LOOK.wrong : chosen ? LOOK.chosen : LOOK.idle;
          return (
            <Pressable
              key={letter}
              onPress={onSelect && (() => onSelect(letter))}
              disabled={!onSelect}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen, disabled: !onSelect }}
              accessibilityLabel={`${letter}. ${options[i]}${right ? ', correct answer' : wrong ? ', your answer, wrong' : ''}`}
              style={[styles.option, { borderColor: look.border, backgroundColor: look.bg }, accepted && !right && !wrong && styles.dimmed]}>
              <View style={[styles.letter, { backgroundColor: look.letterBg }]}>
                <Text style={[styles.letterText, { color: look.letterColor }]}>{letter}</Text>
              </View>
              <Text style={styles.optionText}>{options[i]}</Text>
              {right && <Ionicons name="checkmark" size={18} color={UI.green} />}
              {wrong && <Ionicons name="close" size={18} color={UI.red} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const LOOK = {
  idle: { border: UI.border, bg: UI.bg, letterBg: UI.subtle, letterColor: UI.grey },
  chosen: { border: UI.accent, bg: UI.accentSoft, letterBg: UI.accent, letterColor: UI.bg },
  right: { border: UI.green, bg: UI.greenSoft, letterBg: UI.green, letterColor: UI.bg },
  wrong: { border: UI.red, bg: UI.redSoft, letterBg: UI.red, letterColor: UI.bg },
};

const styles = StyleSheet.create({
  question: { fontSize: 18, fontWeight: '700', color: UI.text, lineHeight: 28 },
  questionLong: { fontSize: 16, fontWeight: '500', lineHeight: 26 },
  figure: { width: '100%', height: 190, marginTop: 14, backgroundColor: UI.bg },
  options: { marginTop: 20, gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 2, borderRadius: UI.radius, padding: 13 },
  dimmed: { opacity: 0.6 },
  letter: { width: 30, height: 30, borderRadius: UI.radius, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontSize: 13, fontWeight: '700' },
  optionText: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '600', color: UI.text },
});
