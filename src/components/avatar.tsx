import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import type { Student } from '@/types/auth';

/** The student's Google photo over their initial, which shows if the photo cannot load. */
export function Avatar({ student, size }: { student: Student; size: number }) {
  const initial = (student.name || student.email).charAt(0).toUpperCase();
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
      {student.photoUrl && <Image source={student.photoUrl} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: UI.accentSoft },
  initial: { fontWeight: '700', color: UI.accent },
});
