import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { COLUMN } from '@/hooks/use-gutter';
import { apiFetch } from '@/lib/api';
import { daysUntil, formatExpiry, setPremiumCache, setPricingCache } from '@/lib/access';
import { authFetch, isSignedIn } from '@/lib/auth';
import { playSound } from '@/lib/sounds';
import type {
  CreateOrderResponse,
  CreateSubscriptionResponse,
  PaymentReceipt,
  PaymentStatus,
  PricingConfig,
  VerifyPaymentResponse,
} from '@/types/features';

const rupees = (paise: number) => `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;

type ParsedPayError = { title: string; message: string; code?: string };

function parseRazorpayError(raw: unknown): ParsedPayError {
  const errObj = raw as { code?: number | string; description?: string; error?: { code?: string; description?: string; reason?: string } } | null;
  let description = typeof errObj?.description === 'string' ? errObj.description : '';
  let code = errObj?.error?.code ?? (errObj?.code ? String(errObj.code) : undefined);
  let reason = errObj?.error?.reason;

  // Razorpay Android often returns a JSON string inside `description`.
  if (description.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(description) as {
        error?: { code?: string; description?: string; reason?: string; step?: string };
      };
      if (parsed.error) {
        code = parsed.error.code ?? code;
        reason = parsed.error.reason ?? reason;
        description = parsed.error.description ?? '';
      }
    } catch {
      // Keep original text if not valid JSON.
    }
  }

  const lower = `${description} ${reason ?? ''}`.toLowerCase();
  if (description === 'undefined' || !description.trim()) description = '';

  if (lower.includes('cancel') || String(code) === '0' || String(code) === '2') {
    return {
      title: 'Payment cancelled',
      message: 'No money was deducted from your account. You can retry whenever you are ready.',
      code: undefined,
    };
  }
  if (lower.includes('network') || lower.includes('internet') || lower.includes('timeout')) {
    return {
      title: 'Connection problem',
      message: 'Could not reach the payment server. Please check your internet connection and try again.',
      code,
    };
  }
  if (reason === 'payment_error' || code === 'BAD_REQUEST_ERROR') {
    return {
      title: 'Payment could not be completed',
      message: description || 'Authentication failed or the bank declined the payment. Please try again with UPI or another payment method.',
      code,
    };
  }
  return {
    title: 'Payment failed',
    message: description || 'We could not complete your payment. If any amount was debited, it will be refunded automatically within 5–7 business days.',
    code,
  };
}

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
  const [payError, setPayError] = useState<ParsedPayError | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);

  const load = () =>
    Promise.all([
      apiFetch<PricingConfig>('/payments/pricing').catch(() => null),
      isSignedIn() ? authFetch<PaymentStatus>('/payments/status').catch(() => null) : Promise.resolve(null),
    ]).then(([cfg, st]) => {
      if (cfg) setPricingCache(cfg);
      setPricing(cfg);
      setStatus(st);
      if (st) {
        setPremiumCache(Boolean(st.isPremium), st.freeStageLimit, {
          premiumUntil: st.premiumUntil ?? null,
          plan: st.subscription?.plan ?? null,
          isAutopay: Boolean(st.subscription?.isAutopay && st.subscription?.status === 'ACTIVE'),
        });
      }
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

      let verifiedReceipt: PaymentReceipt | null = null;

      if (usingAutopay) {
        const sub = await authFetch<CreateSubscriptionResponse>('/payments/create-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: selected }),
        });

        if (!RazorpayCheckout?.open) {
          setPayError({
            title: 'Checkout unavailable',
            message: 'Native Razorpay checkout is not installed in this build. Please update the app to pay securely.',
          });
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

        const verified = await authFetch<VerifyPaymentResponse>('/payments/verify-subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result),
        });
        verifiedReceipt = verified.receipt ?? {
          receiptNumber: `RG4-${result.razorpay_payment_id.slice(-8).toUpperCase()}`,
          paymentId: result.razorpay_payment_id,
          referenceId: result.razorpay_subscription_id,
          plan: selected,
          amountPaise: sub.amount,
          paidAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + (selected === 'ANNUAL' ? 365 : 30) * 86_400_000).toISOString(),
          isAutopay: true,
          email: null,
          emailSent: false,
        };
      } else {
        const order = await authFetch<CreateOrderResponse>('/payments/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: selected, useWallet }),
        });

        if (!RazorpayCheckout?.open) {
          setPayError({
            title: 'Checkout unavailable',
            message: 'Native Razorpay checkout is not installed in this build. Please update the app to pay securely.',
          });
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

        const verified = await authFetch<VerifyPaymentResponse>('/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result),
        });
        verifiedReceipt = verified.receipt ?? {
          receiptNumber: `RG4-${result.razorpay_payment_id.slice(-8).toUpperCase()}`,
          paymentId: result.razorpay_payment_id,
          referenceId: result.razorpay_order_id,
          plan: selected,
          amountPaise: order.amount,
          paidAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + (selected === 'ANNUAL' ? 365 : 30) * 86_400_000).toISOString(),
          isAutopay: false,
          email: null,
          emailSent: false,
        };
      }

      playSound('success');
      await load();
      setReceipt(verifiedReceipt);
    } catch (e) {
      setPayError(parseRazorpayError(e));
    } finally {
      setBusy(false);
    }
  }

  async function shareReceipt(r: PaymentReceipt) {
    const text = [
      'Radience Group 4 — Payment Receipt',
      `Receipt No.: ${r.receiptNumber}`,
      `Payment ID: ${r.paymentId}`,
      `Plan: ${r.plan === 'ANNUAL' ? 'Annual Pro' : 'Monthly Pro'} (${r.isAutopay ? 'Autopay' : 'One-time'})`,
      `Amount Paid: ${rupees(r.amountPaise)}`,
      `Paid On: ${formatExpiry(r.paidAt)}`,
      `Valid Until: ${formatExpiry(r.expiresAt)}`,
    ].join('\n');
    await Share.share({ message: text, title: `Receipt ${r.receiptNumber}` }).catch(() => {});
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
              ? `Expires ${formatExpiry(status.premiumUntil)} · ${daysUntil(status.premiumUntil)} days left${hasActiveAutopay ? ' · Autopay on' : ''}`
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

            {/* Autopay Toggle (always visible so users know its status) */}
            {!hasActiveAutopay && (
              <View style={styles.toggleCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Enable Razorpay Autopay</Text>
                  <Text style={styles.toggleSub}>
                    {autopayAvailable
                      ? 'Auto-renew securely via UPI / Card. Cancel anytime in Profile.'
                      : 'One-time checkout active. Add Razorpay Plan IDs in Admin to enable recurring Autopay.'}
                  </Text>
                </View>
                <Switch
                  value={usingAutopay}
                  disabled={!autopayAvailable}
                  onValueChange={setAutopay}
                  trackColor={{ true: UI.accent, false: UI.border }}
                />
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

      {/* Branded Payment Error Card Modal */}
      <Modal
        visible={Boolean(payError)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayError(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.errorIconCircle}>
              <Ionicons name="alert-circle" size={30} color={UI.red} />
            </View>
            <Text style={styles.modalTitle}>{payError?.title ?? 'Payment failed'}</Text>
            <Text style={styles.modalMsg}>{payError?.message}</Text>
            {payError?.code ? (
              <Text style={styles.errorCodeText}>Reference: {payError.code}</Text>
            ) : null}
            <View style={styles.modalActions}>
              <Button
                label="Close"
                variant="secondary"
                onPress={() => setPayError(null)}
                style={{ flex: 1 }}
              />
              <Button
                label="Try again"
                onPress={() => {
                  setPayError(null);
                  handleCheckout();
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Branded Payment Receipt Modal */}
      <Modal
        visible={Boolean(receipt)}
        transparent
        animationType="fade"
        onRequestClose={() => setReceipt(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.successIconCircle}>
              <Ionicons name="checkmark-circle" size={34} color={UI.green} />
            </View>
            <View style={styles.receiptProBadge}>
              <Text style={styles.receiptProBadgeText}>PRO ACTIVE</Text>
            </View>
            <Text style={styles.modalTitle}>Payment Successful!</Text>
            <Text style={styles.modalMsg}>
              {receipt?.emailSent && receipt.email
                ? `Receipt emailed to ${receipt.email}`
                : 'All stages, question papers, and rankings are now unlocked.'}
            </Text>

            {receipt ? (
              <View style={styles.receiptBox}>
                <ReceiptRow label="Receipt No." value={receipt.receiptNumber} />
                <ReceiptRow label="Payment ID" value={receipt.paymentId} />
                <ReceiptRow
                  label="Plan"
                  value={`${receipt.plan === 'ANNUAL' ? 'Annual Pro' : 'Monthly Pro'} (${receipt.isAutopay ? 'Autopay' : 'One-time'})`}
                />
                <ReceiptRow label="Amount Paid" value={rupees(receipt.amountPaise)} highlight />
                <ReceiptRow label="Paid On" value={formatExpiry(receipt.paidAt)} />
                <ReceiptRow label="Valid Until" value={formatExpiry(receipt.expiresAt)} highlight />
              </View>
            ) : null}

            <View style={styles.modalActions}>
              {receipt ? (
                <Button
                  label="Share receipt"
                  variant="secondary"
                  onPress={() => shareReceipt(receipt)}
                  style={{ flex: 1 }}
                />
              ) : null}
              <Button
                label="Start learning"
                onPress={() => {
                  setReceipt(null);
                  router.replace('/(tabs)/dashboard');
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ReceiptRow({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.receiptRow}>
      <Text style={styles.receiptLbl}>{label}</Text>
      <Text style={[styles.receiptVal, highlight && { color: UI.accent, fontWeight: '800' }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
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

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(1, 28, 52, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: UI.bg,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  errorIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: UI.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: UI.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  receiptProBadge: {
    backgroundColor: '#F5B82E',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  receiptProBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#012240', letterSpacing: 0.8 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: UI.text, textAlign: 'center' },
  modalMsg: { fontSize: 13.5, lineHeight: 20, color: UI.grey, textAlign: 'center', marginTop: 6 },
  errorCodeText: { fontSize: 11.5, color: UI.greyLight, marginTop: 6, fontWeight: '600' },
  receiptBox: {
    width: '100%',
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.subtle,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  receiptLbl: { fontSize: 12.5, color: UI.grey, fontWeight: '600' },
  receiptVal: { flexShrink: 1, fontSize: 12.5, color: UI.text, fontWeight: '700', textAlign: 'right' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18, width: '100%' },
});
