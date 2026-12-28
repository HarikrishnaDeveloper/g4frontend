export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  photoUrl: string | null;
  scorePercent: number;
  papersAttempted: number;
  totalStars: number;
  streakDays: number;
  isMe: boolean;
};

export type LeaderboardResponse = {
  totalRanked: number;
  top: LeaderboardEntry[];
  me: LeaderboardEntry | null;
};

export type PricingConfig = {
  freeStageLimit: number;
  monthlyAmountPaise: number;
  annualAmountPaise: number;
  autopayMonthlyAvailable: boolean;
  autopayAnnualAvailable: boolean;
  referralBonusPaise: number;
  referralBonusDays: number;
  referralEnabled: boolean;
  razorpayReady: boolean;
  razorpayKeyId: string | null;
};

export type PaymentStatus = {
  isPremium: boolean;
  premiumUntil: string | null;
  walletPaise: number;
  bonusDays: number;
  freeStageLimit: number;
  monthlyAmountPaise: number;
  annualAmountPaise: number;
  autopayMonthlyAvailable: boolean;
  autopayAnnualAvailable: boolean;
  razorpayReady: boolean;
  razorpayKeyId: string | null;
  subscription: {
    id: string;
    plan: 'MONTHLY' | 'ANNUAL';
    status: string;
    amountPaise: number;
    isAutopay: boolean;
    razorpaySubscriptionId: string | null;
    currentStart: string | null;
    currentEnd: string | null;
    chargeAt: string | null;
    paidCount: number;
    cancelledAt: string | null;
  } | null;
};

export type CreateOrderResponse = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  plan: 'MONTHLY' | 'ANNUAL';
  baseAmountPaise: number;
  walletUsedPaise: number;
};

export type CreateSubscriptionResponse = {
  keyId: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  plan: 'MONTHLY' | 'ANNUAL';
};

export type PaymentReceipt = {
  receiptNumber: string;
  paymentId: string;
  referenceId: string;
  plan: 'MONTHLY' | 'ANNUAL';
  amountPaise: number;
  paidAt: string;
  expiresAt: string;
  isAutopay: boolean;
  email: string | null;
  emailSent: boolean;
};

export type VerifyPaymentResponse = {
  ok: true;
  receipt?: PaymentReceipt;
};

export type ReferralItem = {
  id: string;
  name: string;
  bonusPaise: number;
  bonusDays: number;
  status: 'PENDING' | 'CREDITED';
  createdAt: string;
  creditedAt: string | null;
};

export type ReferralSummary = {
  enabled: boolean;
  referralCode: string;
  alreadyReferred: boolean;
  walletPaise: number;
  bonusDays: number;
  bonusPerReferralPaise: number;
  bonusPerReferralDays: number;
  totalReferrals: number;
  totalEarnedPaise: number;
  totalBonusDays: number;
  referrals: ReferralItem[];
};
