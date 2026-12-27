import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Pressable } from '@/components/ui/pressable';
import { UI } from '@/constants/ui';
import { useStudent } from '@/lib/auth';

/** Opens the account screen from a header. */
export function AccountButton() {
  const student = useStudent();
  return (
    <Pressable
      onPress={() => router.push('/account')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={student ? 'Your account' : 'Sign in'}>
      {student ? <Avatar student={student} size={34} /> : <Ionicons name="person-circle-outline" size={34} color={UI.grey} />}
    </Pressable>
  );
}
