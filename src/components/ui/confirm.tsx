import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { Button, type ButtonVariant } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';

type Props = {
  visible: boolean;
  title: string;
  children: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  onCancel: () => void;
  onConfirm: () => void;
};

export function Confirm({ visible, title, children, cancelLabel, confirmLabel, confirmVariant, onCancel, onConfirm }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{children}</Text>
          <View style={styles.actions}>
            <Button label={cancelLabel} variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <Button label={confirmLabel} variant={confirmVariant} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(17,17,17,0.45)' },
  card: { width: '100%', maxWidth: 380, borderRadius: 16, padding: 22, backgroundColor: UI.bg },
  title: { fontSize: 18, fontWeight: '700', color: UI.text },
  message: { fontSize: 14.5, lineHeight: 21, color: UI.grey, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
});
