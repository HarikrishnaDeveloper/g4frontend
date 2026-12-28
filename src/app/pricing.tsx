import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { apiFetch } from '@/lib/api';
import { setPremiumCache } from '@/lib/access';
import { authFetch, isSignedIn } from '@/lib/auth';
import { playSound } from '@/lib/sounds';
import type {
  CreateOrderResponse,
  CreateSubscriptionResponse,
  PaymentStatus,
  PricingConfig,
} from '@/types/features';

const rupees = (paise: number) => `₹${Math.round(paise / 100)}`;

const COMPARISON = [
  { label: 'Practice sessions', free: '1 free', pro: 'Unlimited' },
  { label: 'Question papers', free: '1 free', pro: 'All papers' },
  { label: 'Tamil & English subjects', free: 'Limited', pro: 'Full access' },
  { label: 'Exam mode & explanations', free: '—', pro: 'Included' },
  { label: 'All-India Leaderboard rank', free: '—', pro: 'Included' },
] as const;

const TRUST_BADGES = [
  { icon: 'shield-checkmark', label: 'Razorpay Secure' },
  { icon: 'flash', label: 'Instant Unlock' },
  { icon: 'refresh', label: 'Cancel Anytime' },
] as const;

export default function PricingScreen() {
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [selected, setSelected] = useState<'MONTHLY' | 'ANNUAL'>('ANNUAL');
  const [autopay, setAutopay] = useState(true);
  const [useWallet, setUseWallet] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([
      apiFetch<PricingConfig>('/payments/pricing').catch(() => null),
      isSignedIn() ? authFetch<PaymentStatus>('/payments/status').catch(() => null) : Promise.resolve(null),
    ]).then(([cfg, st]) => {
      setPricing(cfg);
      setStatus(st);
      if (st) setPremiumCache(Boolean(st.isPremium), st.freeStageLimit);
      setLoading(false);
    });

  useEffect(() => {
    load();
  }, []);

  const monthlyPaise = status?.monthlyAmountPaise ?? pricing?.monthlyAmountPaise ?? 4900;
  const annualPaise = status?.annualAmountPaise ?? pricing?.annualAmountPaise ?? 49900;
  const freeStages = status?.freeStageLimit ?? pricing?.freeStageLimit ?? 1;
  const walletPaise = status?.walletPaise ?? 0;
  const bonusDays = status?.bonusDays ?? 0;

  const autopayAvailable =
    selected === 'ANNUAL'
      ? Boolean(status?.autopayAnnualAvailable ?? pricing?.autopayAnnualAvailable)
      : Boolean(status?.autopayMonthlyAvailable ?? pricing?.autopayMonthlyAvailable);
  const usingAutopay = autopay && autopayAvailable;

  const basePaise = selected === 'ANNUAL' ? annualPaise : monthlyPaise;
  const discountPaise = !usingAutopay && useWallet ? Math.min(walletPaise, Math.max(0, basePaise - 100)) : 0;
  const finalPaise = basePaise - discountPaise;
  const annualSavings = Math.max(0, monthlyPaise * 12 - annualPaise);
  const annualPerDay = (annualPaise / 100 / 365).toFixed(2);
  const annualPerMonth = Math.round(annualPaise / 100 / 12);
  const monthlyPerDay = (monthlyPaise / 100 / 30).toFixed(2);

  const hasActiveAutopay = Boolean(
    status?.isPremium && status.subscription?.isAutopay && status.subscription.status === 'ACTIVE',
  );

  async function handleCheckout() {
    if (!isSignedIn()) {
      router.push('/sign-in');
      return;
    }
    setBusy(true);
    try {
      const RazorpayModule = await import('react-native-razorpay' as string).catch(() => null);
      const RazorpayCheckout = RazorpayModule?.default;

      if (usingAutopay) {
        const sub = await authFetch<CreateSubscriptionResponse>('/payments/create-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: selected }),
        });

        if (!RazorpayCheckout?.open) {
          Alert.alert(
            'Autopay Ready',
            `Subscription ${sub.subscriptionId} (${rupees(sub.amount)}) created. Install react-native-razorpay in your native build to open UPI/Card Autopay checkout.`,
          );
          return;
        }

        const result = (await RazorpayCheckout.open({
          key: sub.keyId,
          subscription_id: sub.subscriptionId,
          amount: sub.amount,
          currency: sub.currency,
          name: 'Radience Group 4',
          description: selected === 'ANNUAL' ? 'Annual Premium (Autopay)' : 'Monthly Premium (Autopay)',
          theme: { color: UI.accent },
        })) as { razorpay_subscription_id: string; razorpay_payment_id: string; razorpay_signature: string };

        await authFetch('/payments/verify-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result),
        });
      } else {
        const order = await authFetch<CreateOrderResponse>('/payments/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: selected, useWallet }),
        });

        if (!RazorpayCheckout?.open) {
          Alert.alert(
            'Order Ready',
            `Razorpay order ${order.orderId} (${rupees(order.amount)}) created. Install react-native-razorpay in your native build to open the checkout sheet.`,
          );
          return;
        }

        const result = (await RazorpayCheckout.open({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency,
          name: 'Radience Group 4',
          description: selected === 'ANNUAL' ? 'Annual Premium Plan' : 'Monthly Premium Plan',
          theme: { color: UI.accent },
        })) as { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

        await authFetch('/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result),
        });
      }

      playSound('success');
      await load();
      Alert.alert('Welcome to Pro!', 'All stages, papers, and exam tools are now unlocked.');
    } catch (e) {
      const desc = (e as { description?: string })?.description;
      if (desc) Alert.alert('Payment not completed', desc);
      else Alert.alert('Could not start payment', 'Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  function handleCancelAutopay() {
    Alert.alert('Cancel Autopay?', 'Your recurring Razorpay subscription will stop immediately.', [
      { text: 'Keep Autopay', style: 'cancel' },
      {
        text: 'Cancel Autopay',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await authFetch('/payments/cancel-subscription', { method: 'POST' });
            await load();
            Alert.alert('Autopay cancelled', 'You will not be charged again.');
          } catch {
            Alert.alert('Could not cancel', 'Please try again in a moment.');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={goHome} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.topTitle}>Radience Pro</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* High-converting Navy Hero */}
        <LinearGradient
          colors={['#0D4C80', UI.accent, '#011C34']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroGlow} pointerEvents="none" />
          <View style={styles.proPill}>
            <Ionicons name="sparkles" size={12} color="#FFE27A" />
            <Text style={styles.proPillText}>{status?.isPremium ? 'ACTIVE PRO MEMBER' : 'GROUP 4 PRO PASS'}</Text>
          </View>
          <BlinkingMascot size={78} cheers={status?.isPremium ? 1 : 0} />
          <Text style={styles.heroTitle}>
            {status?.isPremium ? 'You Have Full Access!' : 'Crack TNPSC Group 4 Faster'}
          </Text>
          <Text style={styles.heroSub}>
            {status?.isPremium && status.premiumUntil
              ? `Pro active until ${new Date(status.premiumUntil).toLocaleDateString('en-IN')}${hasActiveAutopay ? ' · Autopay on' : ''}.`
              : `${freeStages} practice session & 1 question paper are free. Unlock 10,000+ questions, all papers & rankings today.`}
          </Text>
        </LinearGradient>

        {/* Social proof bar */}
        <View style={styles.proofBar}>
          <View style={styles.proofItem}>
            <Text style={styles.proofVal}>10,000+</Text>
            <Text style={styles.proofLbl}>Questions</Text>
          </View>
          <View style={styles.proofDivider} />
          <View style={styles.proofItem}>
            <Text style={styles.proofVal}>Real PYQs</Text>
            <Text style={styles.proofLbl}>Official Keys</Text>
          </View>
          <View style={styles.proofDivider} />
          <View style={styles.proofItem}>
            <Text style={styles.proofVal}>TA + EN</Text>
            <Text style={styles.proofLbl}>Bilingual</Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={UI.accent} style={{ marginVertical: 24 }} />
        ) : (
          <>
            {/* Plan Selector */}
            <Text style={styles.sectionTitle}>Choose Your Plan</Text>

            <View style={styles.plans}>
              {/* Annual Plan (Highlighted Best Value) */}
              <Pressable
                onPress={() => setSelected('ANNUAL')}
                style={[styles.planCard, styles.planPopular, selected === 'ANNUAL' && styles.planSelected]}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected === 'ANNUAL' }}
              >
                <View style={styles.ribbon}>
                  <Ionicons name="flame" size={11} color="#FFFFFF" />
                  <Text style={styles.ribbonText}>BEST VALUE · SAVE {rupees(annualSavings)}</Text>
                </View>
                <View style={styles.planRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planName}>Annual Pro</Text>
                    <Text style={styles.planPerDay}>Only ₹{annualPerDay}/day · ₹{annualPerMonth}/mo</Text>
                  </View>
                  <View style={styles.priceBox}>
                    <Text style={styles.strike}>{rupees(monthlyPaise * 12)}</Text>
                    <Text style={styles.planPrice}>{rupees(annualPaise)}</Text>
                    <Text style={styles.planPeriod}>per year</Text>
                  </View>
                </View>
                <View style={styles.radioLine}>
                  <Ionicons
                    name={selected === 'ANNUAL' ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={selected === 'ANNUAL' ? UI.accent : UI.greyLight}
                  />
                  <Text style={[styles.radioLabel, selected === 'ANNUAL' && { color: UI.accent }]}>
                    {selected === 'ANNUAL' ? 'Selected — recommended for serious aspirants' : 'Tap to select Annual'}
                  </Text>
                </View>
              </Pressable>

              {/* Monthly Plan */}
              <Pressable
                onPress={() => setSelected('MONTHLY')}
                style={[styles.planCard, selected === 'MONTHLY' && styles.planSelected]}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected === 'MONTHLY' }}
              >
                <View style={styles.planRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planName}>Monthly Pro</Text>
                    <Text style={styles.planPerDay}>Only ₹{monthlyPerDay}/day · Flexible billing</Text>
                  </View>
                  <View style={styles.priceBox}>
                    <Text style={styles.planPrice}>{rupees(monthlyPaise)}</Text>
                    <Text style={styles.planPeriod}>per month</Text>
                  </View>
                </View>
                <View style={styles.radioLine}>
                  <Ionicons
                    name={selected === 'MONTHLY' ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={selected === 'MONTHLY' ? UI.accent : UI.greyLight}
                  />
                  <Text style={[styles.radioLabel, selected === 'MONTHLY' && { color: UI.accent }]}>
                    {selected === 'MONTHLY' ? 'Selected' : 'Tap to select Monthly'}
                  </Text>
                </View>
              </Pressable>
            </View>

            {/* Autopay / Wallet Toggles */}
            {autopayAvailable && !hasActiveAutopay && (
              <View style={styles.toggleCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Enable Razorpay Autopay</Text>
                  <Text style={styles.toggleSub}>Seamless UPI / Card renewal. Cancel anytime in Profile.</Text>
                </View>
                <Switch value={autopay} onValueChange={setAutopay} trackColor={{ true: UI.accent }} />
              </View>
            )}

            {!usingAutopay && (walletPaise > 0 || bonusDays > 0) && (
              <View style={styles.walletCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.walletTitle}>Referral Bonus Ready!</Text>
                  <Text style={styles.walletSub}>
                    Use {rupees(walletPaise)} credit + {bonusDays} bonus days on this purchase
                  </Text>
                </View>
                <Switch value={useWallet} onValueChange={setUseWallet} trackColor={{ true: UI.accent }} />
              </View>
            )}

            {/* Free vs Pro Table */}
            <View style={styles.compareCard}>
              <View style={styles.compareHead}>
                <Text style={[styles.compareCol, { flex: 1.5, textAlign: 'left', color: UI.text }]}>What You Get</Text>
                <Text style={styles.compareCol}>Free</Text>
                <Text style={[styles.compareCol, { color: UI.accent, fontWeight: '800' }]}>Pro</Text>
              </View>
              {COMPARISON.map((row, idx) => (
                <View key={row.label} style={[styles.compareRow, idx > 0 && styles.compareDivider]}>
                  <Text style={styles.compareLabel}>{row.label}</Text>
                  <Text style={styles.compareFree}>{row.free}</Text>
                  <Text style={styles.comparePro}>{row.pro}</Text>
                </View>
              ))}
            </View>

            {/* Trust Row */}
            <View style={styles.trustRow}>
              {TRUST_BADGES.map((b) => (
                <View key={b.label} style={styles.trustItem}>
                  <Ionicons name={b.icon} size={16} color={UI.green} />
                  <Text style={styles.trustText}>{b.label}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Persuasive Sticky Footer */}
      <View style={styles.footer}>
        {hasActiveAutopay ? (
          <Button size="large" label="Cancel Autopay" variant="secondary" onPress={handleCancelAutopay} loading={busy} />
        ) : (
          <Button
            size="large"
            label={
              usingAutopay
                ? `Start Pro Autopay — ${rupees(basePaise)}/${selected === 'ANNUAL' ? 'yr' : 'mo'}`
                : status?.isPremium
                  ? `Extend Pro — ${rupees(finalPaise)}`
                  : `Unlock Full Access — ${rupees(finalPaise)}`
            }
            onPress={handleCheckout}
            loading={busy}
          />
        )}
        {discountPaise > 0 && (
          <Text style={styles.discountNote}>Includes {rupees(discountPaise)} referral wallet discount</Text>
        )}
        {!status?.isPremium && (
          <Pressable onPress={() => router.replace('/')} style={styles.freeLink} accessibilityRole="button">
            <Text style={styles.freeLinkText}>Continue with 1 free session &amp; 1 free paper</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48, paddingHorizontal: 18 },
  topTitle: { fontSize: 16.5, fontWeight: '800', color: UI.text },
  body: { paddingHorizontal: 20, paddingBottom: 24, gap: 16, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },

  hero: { alignItems: 'center', borderRadius: 22, paddingHorizontal: 20, paddingVertical: 22, overflow: 'hidden' },
  heroGlow: { position: 'absolute', right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(225,78,5,0.22)' },
  proPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', marginBottom: 8 },
  proPillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: '#FFE27A' },
  heroTitle: { fontSize: 23, fontWeight: '800', color: '#FFFFFF', textAlign: 'center', marginTop: 8, letterSpacing: -0.4 },
  heroSub: { fontSize: 13.5, lineHeight: 20, color: 'rgba(255,255,255,0.88)', textAlign: 'center', marginTop: 6, maxWidth: 310 },

  proofBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: UI.subtle },
  proofItem: { flex: 1, alignItems: 'center' },
  proofVal: { fontSize: 14.5, fontWeight: '800', color: UI.accent },
  proofLbl: { fontSize: 11, fontWeight: '600', color: UI.grey, marginTop: 1 },
  proofDivider: { width: 1, height: 24, backgroundColor: UI.border },

  sectionTitle: { fontSize: 16, fontWeight: '800', color: UI.text, marginTop: 2 },
  plans: { gap: 14 },
  planCard: { padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg, gap: 10 },
  planPopular: { paddingTop: 22 },
  planSelected: { borderColor: UI.accent, backgroundColor: UI.accentSoft, borderWidth: 2 },
  ribbon: { position: 'absolute', top: -11, left: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: UI.flame, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  ribbonText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: '#FFFFFF' },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planName: { fontSize: 18, fontWeight: '800', color: UI.text },
  planPerDay: { fontSize: 12.5, fontWeight: '600', color: UI.grey, marginTop: 2 },
  priceBox: { alignItems: 'flex-end' },
  strike: { fontSize: 12, color: UI.greyLight, textDecorationLine: 'line-through', fontWeight: '600' },
  planPrice: { fontSize: 26, fontWeight: '900', color: UI.accent, lineHeight: 28 },
  planPeriod: { fontSize: 11, fontWeight: '600', color: UI.grey },
  radioLine: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: 'rgba(1,48,87,0.08)' },
  radioLabel: { fontSize: 12.5, fontWeight: '600', color: UI.grey },

  toggleCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: UI.accentSoft },
  toggleTitle: { fontSize: 14, fontWeight: '700', color: UI.accent },
  toggleSub: { fontSize: 12, color: UI.grey, marginTop: 2 },
  walletCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: UI.greenSoft },
  walletTitle: { fontSize: 14, fontWeight: '700', color: UI.green },
  walletSub: { fontSize: 12, color: UI.text, marginTop: 2 },

  compareCard: { borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, padding: 14, backgroundColor: UI.bg },
  compareHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: UI.border },
  compareCol: { flex: 1, fontSize: 12, fontWeight: '700', color: UI.grey, textAlign: 'center' },
  compareRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  compareDivider: { borderTopWidth: 1, borderTopColor: UI.subtle },
  compareLabel: { flex: 1.5, fontSize: 13, fontWeight: '600', color: UI.text },
  compareFree: { flex: 1, fontSize: 12.5, color: UI.grey, textAlign: 'center' },
  comparePro: { flex: 1, fontSize: 12.5, fontWeight: '800', color: UI.green, textAlign: 'center' },

  trustRow: { flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  trustText: { fontSize: 12, fontWeight: '600', color: UI.grey },

  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14, borderTopWidth: 1, borderTopColor: UI.border, backgroundColor: UI.bg, maxWidth: COLUMN, width: '100%', alignSelf: 'center', gap: 8 },
  discountNote: { fontSize: 12, color: UI.green, textAlign: 'center', fontWeight: '600' },
  freeLink: { alignItems: 'center', paddingVertical: 4 },
  freeLinkText: { fontSize: 13, fontWeight: '600', color: UI.grey, textDecorationLine: 'underline' },
});
