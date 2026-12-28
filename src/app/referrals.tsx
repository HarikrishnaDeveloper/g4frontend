import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { authFetch, isSignedIn } from '@/lib/auth';
import { playSound } from '@/lib/sounds';
import type { ReferralSummary } from '@/types/features';

const rupees = (paise: number) => `₹${Math.round(paise / 100)}`;

export default function ReferralsScreen() {
  const [data, setData] = useState<ReferralSummary | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cheers, setCheers] = useState(0);

  useEffect(() => {
    if (!isSignedIn()) {
      setLoading(false);
      return;
    }
    authFetch<ReferralSummary>('/referrals')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function shareCode() {
    if (!data) return;
    await Share.share({
      message: `Join me on Radience Group 4 for TNPSC Group 4 prep! Use my referral code ${data.referralCode} and we both get ${rupees(data.bonusPerReferralPaise)} wallet credit + ${data.bonusPerReferralDays} bonus days.`,
    });
  }

  async function applyCode() {
    if (!codeInput.trim()) return;
    setBusy(true);
    try {
      const updated = await authFetch<ReferralSummary>('/referrals/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput.trim().toUpperCase() }),
      });
      setData(updated);
      setCodeInput('');
      setCheers((c) => c + 1);
      playSound('success');
      Alert.alert(
        'Bonus Applied!',
        `You and your friend both received ${rupees(updated.bonusPerReferralPaise)} wallet credit and ${updated.bonusPerReferralDays} bonus days!`,
      );
    } catch {
      Alert.alert('Invalid code', 'Check the referral code and make sure you haven’t already used one.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.topTitle}>Refer & Earn</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#0D4C80', UI.accent, '#011C34']} style={styles.hero}>
          <BlinkingMascot size={82} cheers={cheers} />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Share & Earn Together</Text>
            <Text style={styles.heroSub}>
              {data
                ? `You and your friend both get ${rupees(data.bonusPerReferralPaise)} credit + ${data.bonusPerReferralDays} bonus days!`
                : 'Earn wallet credit & bonus Pro days for every friend who joins!'}
            </Text>
          </View>
        </LinearGradient>

        {!isSignedIn() ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign in to unlock your referral code</Text>
            <Text style={styles.muted}>Create a free account to share your code, earn rewards, and track bonuses.</Text>
            <Button size="large" label="Sign in" onPress={() => router.push('/sign-in')} />
          </View>
        ) : loading ? (
          <ActivityIndicator color={UI.accent} style={{ marginVertical: 24 }} />
        ) : !data ? (
          <View style={styles.card}>
            <Text style={styles.muted}>Could not load your referral details. Try again later.</Text>
          </View>
        ) : (
          <>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{rupees(data.walletPaise)}</Text>
                <Text style={styles.statLabel}>Wallet Credit</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{data.bonusDays}</Text>
                <Text style={styles.statLabel}>Bonus Days</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{data.totalReferrals}</Text>
                <Text style={styles.statLabel}>Referrals</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Your Referral Code</Text>
              <View style={styles.codeBox}>
                <Text style={styles.codeText}>{data.referralCode}</Text>
                <Pressable onPress={shareCode} style={styles.shareBtn} accessibilityRole="button">
                  <Ionicons name="share-social" size={18} color="#FFFFFF" />
                  <Text style={styles.shareBtnText}>Share</Text>
                </Pressable>
              </View>
            </View>

            {!data.alreadyReferred && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Have a friend’s code?</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={codeInput}
                    onChangeText={setCodeInput}
                    placeholder="RAD-XXXXXX"
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                  <Button label="Apply" onPress={applyCode} loading={busy} disabled={!codeInput.trim()} />
                </View>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Referral History</Text>
              {data.referrals.length === 0 ? (
                <Text style={styles.muted}>No referrals yet. Share your code to earn your first bonus!</Text>
              ) : (
                data.referrals.map((r) => (
                  <View key={r.id} style={styles.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>{r.name}</Text>
                      <Text style={styles.historyDate}>{new Date(r.createdAt).toLocaleDateString('en-IN')}</Text>
                    </View>
                    <Text style={styles.historyReward}>
                      +{rupees(r.bonusPaise)} · {r.bonusDays}d
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16 },
  topTitle: { fontSize: 17, fontWeight: '700', color: UI.text },
  body: { padding: 20, gap: 16, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 16 },
  heroTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 13.5, lineHeight: 19, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: UI.accentSoft },
  statValue: { fontSize: 20, fontWeight: '800', color: UI.accent },
  statLabel: { fontSize: 11.5, fontWeight: '600', color: UI.grey, marginTop: 2 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg, gap: 12 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: UI.text },
  muted: { fontSize: 13.5, color: UI.grey, lineHeight: 20 },
  codeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, paddingLeft: 16, borderRadius: 12, backgroundColor: UI.subtle, borderWidth: 1, borderColor: UI.border },
  codeText: { fontSize: 20, fontWeight: '900', letterSpacing: 1.2, color: UI.text },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: UI.accent, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  shareBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, height: 46, borderRadius: 10, borderWidth: 1.5, borderColor: UI.border, paddingHorizontal: 12, fontSize: 15, fontWeight: '700', color: UI.text },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: UI.border },
  historyName: { fontSize: 14.5, fontWeight: '700', color: UI.text },
  historyDate: { fontSize: 12, color: UI.grey },
  historyReward: { fontSize: 14, fontWeight: '800', color: UI.green },
});
