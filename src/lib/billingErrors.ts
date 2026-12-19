import { tr } from '@/i18n';

/**
 * What a failed purchase tells the user (Geoff, 2026-12-19). Pure, so every
 * case is tested. `code` is RevenueCat's PURCHASES_ERROR_CODE value; the
 * numbers are copied from it so this file stays free of the native SDK.
 */
export const BILLING_ERROR = {
  cancelled: '1',
  alreadyPurchased: '6',
  receiptInUse: '7',
  network: '10',
  pending: '20',
  offline: '35',
} as const;

export type PurchaseFailure = {
  ok: false;
  /** The user closed the Google Play sheet: say nothing. */
  cancelled: boolean;
  /** Google Play is waiting for the payment; Premium arrives through the CustomerInfo listener. */
  pending: boolean;
  /** Offer "Restore purchases" next to the message. */
  restore: boolean;
  message: string;
};

export function purchaseFailure(err: { code?: string | null; userCancelled?: boolean | null }): PurchaseFailure {
  const base = { ok: false as const, cancelled: false, pending: false, restore: false };
  if (err.userCancelled === true || err.code === BILLING_ERROR.cancelled) return { ...base, cancelled: true, message: '' };
  switch (err.code) {
    case BILLING_ERROR.pending:
      return {
        ...base,
        pending: true,
        message: tr('Your payment is being processed. Premium will unlock automatically once Google Play confirms it.'),
      };
    case BILLING_ERROR.alreadyPurchased:
    case BILLING_ERROR.receiptInUse:
      return { ...base, restore: true, message: tr('You already own this. Tap Restore purchases to unlock it.') };
    case BILLING_ERROR.network:
    case BILLING_ERROR.offline:
      return { ...base, message: tr('No connection to Google Play. Check your internet and try again.') };
    default:
      return { ...base, message: tr('Something went wrong with Google Play. Please try again.') };
  }
}
