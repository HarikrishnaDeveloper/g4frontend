import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import type { Language } from '@/lib/store';
import type { PaperQuestion, PracticeQuestion } from '@/types/api';

export function Explanation({
  question,
  language,
  forceTamil = false,
}: {
  question: PracticeQuestion;
  language: Language;
  forceTamil?: boolean;
}) {
  const text = forceTamil ? question.explanationTa : language === 'ta' ? question.explanationTa : question.explanationEn;
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <BlinkingMascot size={34} />
        <View style={styles.pill}>
          <Ionicons name="bulb" size={13} color={UI.accent} />
          <Text style={styles.title}>Di explains</Text>
        </View>
      </View>
      <Text style={styles.body}>{text}</Text>
      {question.reference && <Text style={styles.reference}>{question.reference}</Text>}
    </View>
  );
}

/** What a student should know about a real paper's answer, if anything. */
export function PaperNote({ question, year }: { question: PaperQuestion; year: number }) {
  const lines: string[] = [];
  if (question.accepted.length === 4) lines.push('TNPSC accepted every option for this question.');
  else if (question.accepted.length > 1) lines.push(`TNPSC accepted ${question.accepted.join(' or ')}.`);
  if (question.usage.startsWith('Time-bound')) lines.push(`This was correct for the ${year} exam. The facts may have changed since.`);
  if (question.usage.startsWith('Hold')) lines.push('This is TNPSC’s answer, but the fact behind it is still being checked.');
  if (lines.length === 0) return null;
  return (
    <View style={styles.note}>
      <Ionicons name="information-circle-outline" size={18} color={UI.accent} />
      <Text style={styles.noteText}>{lines.join(' ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 18, borderRadius: UI.radius, padding: 16, backgroundColor: UI.accentSoft },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 11, backgroundColor: UI.bg },
  title: { fontSize: 12, fontWeight: '800', color: UI.accent },
  body: { fontSize: 14, lineHeight: 22, color: UI.text },
  reference: { fontSize: 12, lineHeight: 17, color: UI.grey, marginTop: 10 },
  note: { flexDirection: 'row', gap: 8, marginTop: 16, borderRadius: UI.radius, padding: 12, backgroundColor: UI.accentSoft },
  noteText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: UI.text },
});
