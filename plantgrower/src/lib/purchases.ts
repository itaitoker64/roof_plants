// RevenueCat wrapper — spec §7. react-native-purchases is a native
// module, so it only works in a dev/production build (not Expo Go or
// web). Everything here degrades gracefully when it's unavailable so
// the rest of the app can be developed without a store build.
//
// IMPORTANT: the client-side entitlement state is a UX convenience
// only. The real gate is server-side in guard.ts, fed by the
// revenuecat-webhook Edge Function — never weaken that on the basis
// of anything in this file.

import { Platform } from "react-native";

const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

type PurchasesModule = typeof import("react-native-purchases").default;

let purchases: PurchasesModule | null = null;

function apiKey(): string | undefined {
  return Platform.OS === "ios" ? IOS_KEY : ANDROID_KEY;
}

export function purchasesAvailable(): boolean {
  return purchases !== null;
}

/**
 * Call once after sign-in with the Supabase user id — RevenueCat's
 * app_user_id must be the Supabase auth uid so the webhook can map
 * events back to the subscriptions table (see revenuecat-webhook).
 */
export async function initPurchases(supabaseUserId: string): Promise<void> {
  const key = apiKey();
  if (!key || Platform.OS === "web") return;
  try {
    const mod = await import("react-native-purchases");
    purchases = mod.default;
    purchases.configure({ apiKey: key, appUserID: supabaseUserId });
  } catch {
    purchases = null; // Expo Go / native module missing — dev fallback
  }
}

/** Client-side entitlement check (UX only — see header note). */
export async function hasPremiumEntitlement(): Promise<boolean | null> {
  if (!purchases) return null; // unknown — let the server decide
  try {
    const info = await purchases.getCustomerInfo();
    return info.entitlements.active["premium"] !== undefined;
  } catch {
    return null;
  }
}

/** Presents the current offering's first available package for purchase. */
export async function purchasePremium(): Promise<boolean> {
  if (!purchases) return false;
  const offerings = await purchases.getOfferings();
  const pkg = offerings.current?.availablePackages[0];
  if (!pkg) return false;
  const { customerInfo } = await purchases.purchasePackage(pkg);
  return customerInfo.entitlements.active["premium"] !== undefined;
}

export async function restorePurchases(): Promise<boolean> {
  if (!purchases) return false;
  const info = await purchases.restorePurchases();
  return info.entitlements.active["premium"] !== undefined;
}

export async function logOutPurchases(): Promise<void> {
  if (!purchases) return;
  try {
    await purchases.logOut();
  } catch {
    // ignore — e.g. already anonymous
  }
}
