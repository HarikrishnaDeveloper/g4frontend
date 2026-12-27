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
import { authFetch, isSignedIn } from '@/lib/auth';
import { playSound } from '@/lib/sounds';
import type {
  CreateOrderResponse,
  CreateSubscriptionResponse,
  PaymentStatus,
  PricingConfig,
} from '@/types/features';

const rupees = (paise: number) => `₹${Math.round(paise / 100)}`;

const PERKS = [
  'First 1 stage per topic always FREE',
  'Unlock every practice stage across all subjects',
  'Unlimited Previous-Year Exam & Practice modes',
  'Full leaderboard ranking & streak rewards',
];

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
            'Autopay Created',
            `Subscription ${sub.subscriptionId} (${rupees(sub.amount)}) is ready. Install react-native-razorpay in your native build to approve UPI/Card Autopay.`,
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
            'Order Created',
            `Razorpay order ${order.orderId} (${rupees(order.amount)}) is ready. Install react-native-razorpay in your native build to open the checkout sheet.`,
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
      Alert.alert('Welcome to Premium!', 'All stages and exams are now unlocked.');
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

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={UI.text} />
        </Pressable>
        <Text style={styles.topTitle}>Pricing Plans</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#F6EEFF', '#FFFFFF']} style={styles.hero}>
          <BlinkingMascot size={92} cheers={status?.isPremium ? 1 : 0} />
          <Text style={styles.title}>{status?.isPremium ? 'You are on Premium!' : 'Unlock Full Access'}</Text>
          <Text style={styles.sub}>
            {status?.isPremium && status.premiumUntil
              ? `Active until ${new Date(status.premiumUntil).toLocaleDateString('en-IN')}${hasActiveAutopay ? ' (Autopay on)' : ''}.`
              : `Your first ${freeStages} ${freeStages === 1 ? 'stage' : 'stages'} per topic are free. Upgrade anytime with Razorpay.`}
          </Text>
        </LinearGradient>

        {loading ? (
          <ActivityIndicator color={UI.accent} style={{ marginVertical: 24 }} />
        ) : (
          <>
            <View style={styles.plans}>
              <Pressable
                onPress={() => setSelected('MONTHLY')}
                style={[styles.planCard, selected === 'MONTHLY' && styles.planSelected]}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected === 'MONTHLY' }}
              >
                <View style={styles.planHead}>
                  <Text style={styles.planName}>Monthly</Text>
                  <Ionicons
                    name={selected === 'MONTHLY' ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={selected === 'MONTHLY' ? UI.accent : UI.greyLight}
                  />
                </View>
                <Text style={styles.planPrice}>
                  {rupees(monthlyPaise)}
                  <Text style={styles.planPeriod}> / month</Text>
                </Text>
                <Text style={styles.planNote}>Flexible month-to-month access</Text>
              </Pressable>

              <Pressable
                onPress={() => setSelected('ANNUAL')}
                style={[styles.planCard, selected === 'ANNUAL' && styles.planSelected]}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected === 'ANNUAL' }}
              >
                <View style={styles.planHead}>
                  <View style={styles.planTitleRow}>
                    <Text style={styles.planName}>Annual</Text>
                    <View style={styles.savePill}>
                      <Text style={styles.savePillText}>SAVE {rupees(annualSavings)}</Text>
                    </View>
                  </View>
                  <Ionicons
                    name={selected === 'ANNUAL' ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={selected === 'ANNUAL' ? UI.accent : UI.greyLight}
                  />
                </View>
                <Text style={styles.planPrice}>
                  {rupees(annualPaise)}
                  <Text style={styles.planPeriod}> / year</Text>
                </Text>
                <Text style={styles.planNote}>Best value for full Group 4 prep</Text>
              </Pressable>
            </View>

            {autopayAvailable && !hasActiveAutopay && (
              <View style={styles.toggleCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Enable Razorpay Autopay</Text>
                  <Text style={styles.toggleSub}>Auto-renew via UPI / Card. Cancel anytime.</Text>
                </View>
                <Switch value={autopay} onValueChange={setAutopay} trackColor={{ true: UI.accent }} />
              </View>
            )}

            {!usingAutopay && (walletPaise > 0 || bonusDays > 0) && (
              <View style={styles.walletCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.walletTitle}>Referral Wallet & Bonus</Text>
                  <Text style={styles.walletSub}>
                    {rupees(walletPaise)} credit · {bonusDays} bonus days added on checkout
                  </Text>
                </View>
                <Switch value={useWallet} onValueChange={setUseWallet} trackColor={{ true: UI.accent }} />
              </View>
            )}

            <View style={styles.perksCard}>
              {PERKS.map((perk) => (
                <View key={perk} style={styles.perkRow}>
                  <Ionicons name="checkmark-circle" size={18} color={UI.green} />
                  <Text style={styles.perkText}>{perk}</Text>
                </View>
              ))}
            </View>

            <Pressable onPress={() => router.push('/referrals')} style={styles.referralLink}>
              <Ionicons name="gift" size={18} color={UI.accent} />
              <Text style={styles.referralLinkText}>Invite friends & get ₹10 + 7 bonus days each</Text>
              <Ionicons name="chevron-forward" size={18} color={UI.accent} />
            </Pressable>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {hasActiveAutopay ? (
          <Button size="large" label="Cancel Autopay" variant="secondary" onPress={handleCancelAutopay} loading={busy} />
        ) : (
          <Button
            size="large"
            label={
              usingAutopay
                ? `Start Autopay — ${rupees(basePaise)}/${selected === 'ANNUAL' ? 'yr' : 'mo'}`
                : status?.isPremium
                  ? 'Extend Plan'
                  : `Pay ${rupees(finalPaise)} with Razorpay`
            }
            onPress={handleCheckout}
            loading={busy}
          />
        )}
        {discountPaise > 0 && (
          <Text style={styles.discountNote}>Includes {rupees(discountPaise)} referral wallet discount</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16 },
  topTitle: { fontSize: 17, fontWeight: '700', color: UI.text },
  body: { padding: 20, gap: 16, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', borderRadius: 20, padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: UI.text, marginTop: 10, textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 21, color: UI.grey, textAlign: 'center', marginTop: 6, maxWidth: 320 },
  plans: { gap: 12 },
  planCard: { padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, backgroundColor: UI.bg },
  planSelected: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planName: { fontSize: 17, fontWeight: '800', color: UI.text },
  savePill: { backgroundColor: UI.greenSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  savePillText: { fontSize: 10.5, fontWeight: '800', color: UI.green },
  planPrice: { fontSize: 28, fontWeight: '800', color: UI.text, marginTop: 6 },
  planPeriod: { fontSize: 14, fontWeight: '600', color: UI.grey },
  planNote: { fontSize: 13, color: UI.grey, marginTop: 4 },
  toggleCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: UI.accentSoft },
  toggleTitle: { fontSize: 14.5, fontWeight: '700', color: UI.accent },
  toggleSub: { fontSize: 12.5, color: UI.grey, marginTop: 2 },
  walletCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: UI.greenSoft },
  walletTitle: { fontSize: 14.5, fontWeight: '700', color: UI.green },
  walletSub: { fontSize: 12.5, color: UI.text, marginTop: 2 },
  perksCard: { padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: UI.border, gap: 11 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkText: { fontSize: 14, color: UI.text, fontWeight: '500', flex: 1 },
  referralLink: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, backgroundColor: UI.accentSoft },
  referralLinkText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: UI.accent },
  footer: { padding: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: UI.border, maxWidth: COLUMN, width: '100%', alignSelf: 'center', gap: 6 },
  discountNote: { fontSize: 12, color: UI.green, textAlign: 'center', fontWeight: '600' },
});
