import { db } from './db';
import { wallets, walletLedger, storeProducts, purchaseCaps, CAP_LIMITS, SIGNUP_BONUS_COINS } from '@shared/schema';
import { eq, and, gte, lte, sql } from 'drizzle-orm';

export interface PaymentProviderStatus {
  name: string;
  available: boolean;
  reason?: string;
}

export interface PaymentProvider {
  name: string;
  isAvailable(): Promise<boolean>;
  getStatus(): Promise<PaymentProviderStatus>;
  processPurchase(userId: number, productSlug: string): Promise<{ success: boolean; error?: string; ledgerEntryId?: number }>;
}

// =====================================================================
// WALLET SERVICE (shared across all providers)
// =====================================================================
export class WalletService {
  async getOrCreateWallet(userId: number) {
    const [existing] = await db.select().from(wallets).where(eq(wallets.userId, userId));
    if (existing) return existing;
    
    const [created] = await db.insert(wallets).values({
      userId,
      balance: SIGNUP_BONUS_COINS,
      lifetimeEarned: SIGNUP_BONUS_COINS,
      lifetimeSpent: 0,
    }).returning();
    
    await db.insert(walletLedger).values({
      userId,
      type: 'credit',
      amount: SIGNUP_BONUS_COINS,
      reason: 'signup_bonus',
      balanceAfter: SIGNUP_BONUS_COINS,
      provider: 'system',
    });
    
    return created;
  }

  async creditCoins(userId: number, amount: number, reason: string, provider: string, referenceId?: string): Promise<number> {
    const wallet = await this.getOrCreateWallet(userId);
    const newBalance = wallet.balance + amount;
    
    await db.update(wallets)
      .set({ 
        balance: newBalance, 
        lifetimeEarned: wallet.lifetimeEarned + amount,
        updatedAt: new Date() 
      })
      .where(eq(wallets.userId, userId));
    
    const [entry] = await db.insert(walletLedger).values({
      userId,
      type: 'credit',
      amount,
      reason,
      balanceAfter: newBalance,
      provider,
      referenceId: referenceId || null,
    }).returning();
    
    return entry.id;
  }

  async debitCoins(userId: number, amount: number, reason: string, itemType: string, provider: string, referenceId?: string): Promise<{ success: boolean; error?: string; ledgerEntryId?: number; newBalance?: number }> {
    const wallet = await this.getOrCreateWallet(userId);
    
    if (wallet.balance < amount) {
      return { success: false, error: `Insufficient balance. Need ${amount} coins, have ${wallet.balance}` };
    }
    
    const newBalance = wallet.balance - amount;
    
    await db.update(wallets)
      .set({ 
        balance: newBalance, 
        lifetimeSpent: wallet.lifetimeSpent + amount,
        updatedAt: new Date() 
      })
      .where(eq(wallets.userId, userId));
    
    const [entry] = await db.insert(walletLedger).values({
      userId,
      type: 'debit',
      amount,
      reason: 'purchase',
      itemType,
      balanceAfter: newBalance,
      provider,
      referenceId: referenceId || null,
    }).returning();
    
    return { success: true, ledgerEntryId: entry.id, newBalance };
  }

  async checkCap(userId: number, action: string): Promise<{ allowed: boolean; remaining: number; resetAt?: Date }> {
    const limits = CAP_LIMITS[action as keyof typeof CAP_LIMITS];
    if (!limits) return { allowed: true, remaining: 999 };
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
    
    const [cap] = await db.select().from(purchaseCaps)
      .where(and(
        eq(purchaseCaps.userId, userId),
        eq(purchaseCaps.action, action),
        gte(purchaseCaps.periodStart, startOfDay),
        lte(purchaseCaps.periodEnd, endOfDay),
      ));
    
    const currentCount = cap?.count || 0;
    const dailyLimit = limits.daily;
    const remaining = Math.max(0, dailyLimit - currentCount);
    
    return { allowed: remaining > 0, remaining, resetAt: endOfDay };
  }

  async incrementCap(userId: number, action: string): Promise<void> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
    
    const [existing] = await db.select().from(purchaseCaps)
      .where(and(
        eq(purchaseCaps.userId, userId),
        eq(purchaseCaps.action, action),
        gte(purchaseCaps.periodStart, startOfDay),
        lte(purchaseCaps.periodEnd, endOfDay),
      ));
    
    if (existing) {
      await db.update(purchaseCaps)
        .set({ count: existing.count + 1 })
        .where(eq(purchaseCaps.id, existing.id));
    } else {
      await db.insert(purchaseCaps).values({
        userId,
        action,
        count: 1,
        periodStart: startOfDay,
        periodEnd: endOfDay,
      });
    }
  }

  async getTransactionHistory(userId: number, limit = 20, offset = 0) {
    return db.select().from(walletLedger)
      .where(eq(walletLedger.userId, userId))
      .orderBy(sql`${walletLedger.createdAt} DESC`)
      .limit(limit)
      .offset(offset);
  }
}

// =====================================================================
// DEV STUB PROVIDER (default, no real payment processing)
// =====================================================================
export class DevStubProvider implements PaymentProvider {
  name = 'dev_stub';
  private walletService: WalletService;

  constructor(walletService: WalletService) {
    this.walletService = walletService;
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async getStatus(): Promise<PaymentProviderStatus> {
    return { name: this.name, available: true, reason: 'Development stub - always available' };
  }

  async processPurchase(userId: number, productSlug: string): Promise<{ success: boolean; error?: string; ledgerEntryId?: number }> {
    const [product] = await db.select().from(storeProducts)
      .where(and(eq(storeProducts.slug, productSlug), eq(storeProducts.active, true)));
    
    if (!product) {
      return { success: false, error: 'Product not found' };
    }

    if (!product.coinPrice) {
      return { success: false, error: 'This product requires real payment (not available in dev mode)' };
    }

    const capAction = product.category;
    const capCheck = await this.walletService.checkCap(userId, capAction);
    if (!capCheck.allowed) {
      return { success: false, error: `Daily limit reached for ${capAction}. Resets at ${capCheck.resetAt?.toISOString()}` };
    }

    const result = await this.walletService.debitCoins(userId, product.coinPrice, 'purchase', product.category, this.name, product.slug);
    
    if (result.success) {
      await this.walletService.incrementCap(userId, capAction);
    }
    
    return result;
  }
}

// =====================================================================
// STRIPE PROVIDER (wraps existing stripe integration)
// =====================================================================
export class StripeProviderImpl implements PaymentProvider {
  name = 'stripe';
  private walletService: WalletService;
  private _available: boolean | null = null;

  constructor(walletService: WalletService) {
    this.walletService = walletService;
  }

  async isAvailable(): Promise<boolean> {
    if (this._available !== null) return this._available;
    try {
      const { getStripePublishableKey } = await import('./stripeClient');
      const key = await getStripePublishableKey();
      this._available = !!key;
    } catch {
      this._available = false;
    }
    return this._available;
  }

  async getStatus(): Promise<PaymentProviderStatus> {
    const available = await this.isAvailable();
    return {
      name: this.name,
      available,
      reason: available ? 'Stripe connected' : 'Stripe keys not configured',
    };
  }

  async processPurchase(userId: number, productSlug: string): Promise<{ success: boolean; error?: string; ledgerEntryId?: number }> {
    if (!(await this.isAvailable())) {
      return { success: false, error: 'Stripe is not configured' };
    }

    const [product] = await db.select().from(storeProducts)
      .where(and(eq(storeProducts.slug, productSlug), eq(storeProducts.active, true)));
    
    if (!product || !product.stripePriceId) {
      return { success: false, error: 'Product not available for Stripe purchase' };
    }

    return { success: false, error: 'Stripe checkout sessions should be created via /api/stripe/checkout' };
  }
}

// =====================================================================
// IAP PROVIDER (stub for mobile in-app purchases)
// =====================================================================
export class IAPProviderImpl implements PaymentProvider {
  name = 'iap';
  private walletService: WalletService;

  constructor(walletService: WalletService) {
    this.walletService = walletService;
  }

  async isAvailable(): Promise<boolean> {
    return false;
  }

  async getStatus(): Promise<PaymentProviderStatus> {
    return { name: this.name, available: false, reason: 'Mobile IAP not configured' };
  }

  async processPurchase(): Promise<{ success: boolean; error?: string }> {
    return { success: false, error: 'IAP not available' };
  }
}

// =====================================================================
// PAYMENT MANAGER (singleton that orchestrates providers)
// =====================================================================
export class PaymentManager {
  walletService: WalletService;
  devStub: DevStubProvider;
  stripe: StripeProviderImpl;
  iap: IAPProviderImpl;

  constructor() {
    this.walletService = new WalletService();
    this.devStub = new DevStubProvider(this.walletService);
    this.stripe = new StripeProviderImpl(this.walletService);
    this.iap = new IAPProviderImpl(this.walletService);
  }

  async getActiveProvider(): Promise<PaymentProvider> {
    if (await this.stripe.isAvailable()) return this.stripe;
    return this.devStub;
  }

  async getAllStatuses(): Promise<PaymentProviderStatus[]> {
    return Promise.all([
      this.devStub.getStatus(),
      this.stripe.getStatus(),
      this.iap.getStatus(),
    ]);
  }

  async getStoreProducts() {
    return db.select().from(storeProducts)
      .where(eq(storeProducts.active, true))
      .orderBy(storeProducts.sortOrder);
  }
}

export const paymentManager = new PaymentManager();
