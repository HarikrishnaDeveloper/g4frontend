import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { useToday } from '@/hooks/use-today';
import {
  buildNotifications,
  loadReadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  useReadNotifications,
  type AppNotification,
  type NotificationKind,
} from '@/lib/notifications';
import { useStore } from '@/lib/store';

type Filter = 'all' | NotificationKind;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'reminder', label: 'Reminders' },
  { id: 'update', label: 'Updates' },
  { id: 'activity', label: 'Activity' },
];

export default function NotificationsScreen() {
  const { days, goalMinutes, reminders, stars, papers, drafts } = useStore();
  const today = useToday();
  const readIds = useReadNotifications();
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    loadReadNotifications();
  }, []);

  const allItems = useMemo(
    () => buildNotifications({ days, goalMinutes, reminders, stars, papers, drafts, today }),
    [days, goalMinutes, reminders, stars, papers, drafts, today],
  );

  const visibleItems = useMemo(
    () => (filter === 'all' ? allItems : allItems.filter((n) => n.kind === filter)),
    [allItems, filter],
  );

  const unreadCount = useMemo(
    () => allItems.filter((n) => !readIds.has(n.id)).length,
    [allItems, readIds],
  );

  function openItem(item: AppNotification) {
    markNotificationRead(item.id);
    router.push(item.route);
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.headerWrap}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color={UI.text} />
          </Pressable>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 ? (
            <Pressable
              onPress={() => markAllNotificationsRead(allItems.map((n) => n.id))}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.markAll}>Mark all read</Text>
            </Pressable>
          ) : (
            <View style={styles.spacer} />
          )}
        </View>

        <View style={styles.tabs}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.tab, active && styles.tabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {visibleItems.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={30} color={UI.greyLight} />
            <Text style={styles.emptyTitle}>All caught up</Text>
            <Text style={styles.emptySub}>No notifications in this category right now.</Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {visibleItems.map((item, idx) => {
              const unread = !readIds.has(item.id);
              const isReminder = item.kind === 'reminder';
              return (
                <Pressable
                  key={item.id}
                  onPress={() => openItem(item)}
                  style={({ pressed }) => [
                    styles.row,
                    idx > 0 && styles.rowBorder,
                    unread && styles.rowUnread,
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}. ${item.body}`}
                >
                  <View
                    style={[
                      styles.iconBox,
                      isReminder ? styles.iconReminder : item.kind === 'activity' ? styles.iconActivity : styles.iconUpdate,
                    ]}
                  >
                    <Ionicons
                      name={
                        isReminder
                          ? 'alarm-outline'
                          : item.kind === 'activity'
                            ? 'checkmark-circle-outline'
                            : 'megaphone-outline'
                      }
                      size={18}
                      color={isReminder ? UI.flame : item.kind === 'activity' ? UI.green : UI.accent}
                    />
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {unread ? <View style={styles.unreadDot} /> : null}
                    </View>
                    <Text style={styles.rowBody}>{item.body}</Text>
                    <Text style={styles.rowTime}>{item.timeLabel}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={UI.greyLight} />
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  flex: { flex: 1 },
  headerWrap: {
    backgroundColor: UI.bg,
    borderBottomWidth: 1,
    borderBottomColor: UI.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: UI.radius,
    backgroundColor: UI.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 20, fontWeight: '800', color: UI.text, letterSpacing: -0.3 },
  markAll: { fontSize: 13, fontWeight: '700', color: UI.accent },
  spacer: { width: 12 },

  tabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: UI.radius,
    backgroundColor: UI.subtle,
  },
  tabActive: { backgroundColor: UI.accent },
  tabText: { fontSize: 13, fontWeight: '600', color: UI.grey },
  tabTextActive: { color: UI.bg, fontWeight: '700' },

  body: {
    padding: 20,
    paddingBottom: 32,
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
  },
  empty: { alignItems: 'center', paddingTop: 72, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: UI.text },
  emptySub: { fontSize: 13.5, color: UI.grey, textAlign: 'center' },

  listCard: {
    borderRadius: UI.radius,
    borderWidth: 1,
    borderColor: UI.border,
    overflow: 'hidden',
    backgroundColor: UI.bg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: UI.border },
  rowUnread: { backgroundColor: '#F7FAFD' },
  rowPressed: { backgroundColor: UI.subtle },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: UI.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconReminder: { backgroundColor: '#FDF0E9' },
  iconUpdate: { backgroundColor: UI.accentSoft },
  iconActivity: { backgroundColor: UI.greenSoft },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: UI.text },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: UI.flame },
  rowBody: { fontSize: 13, color: UI.grey, marginTop: 3, lineHeight: 18 },
  rowTime: { fontSize: 11.5, fontWeight: '600', color: UI.greyLight, marginTop: 5 },
});
