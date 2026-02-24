import express, { type Request, Response, NextFunction } from "express";
import nodePath from "path";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { runMigrations } from 'stripe-replit-sync';
import { getStripeSync } from './stripeClient';
import { WebhookHandlers } from './webhookHandlers';
import { isMediaStorageAvailable, checkMediaTables } from './mediaStorage';
import { startModerationWorker, isModerationV2Enabled } from './moderation';
import { startScheduler as startCronOps, runJob } from './cronops/index';
import { seedE2EFixtures } from './seed-e2e';
import { startHarmonyBroker } from './broker/harmonyBroker';
import { registerJobHandler, startJobQueue, enqueueJob } from './jobQueue';
import { seedEssentialData } from './seedEssentialData';
import { seedBadgeCatalog } from './seedBadgeCatalog';
import { seedChipCatalog } from './seedChipCatalog';
import { seedGiftsCatalog } from './seedGiftsCatalog';
import { seedDefaultProducts } from './seedStoreProducts';
import { seedBoostPackages } from './seedBoostPackages';
import { seedCities } from './seedCities';
import helmet from 'helmet';
import cors from 'cors';
import { db, INSTANCE_ID, INSTANCE_STARTED_AT } from './db';
import { processedWebhookEvents } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { captureException } from './sentry';

console.log(`[Instance] ID=${INSTANCE_ID} started=${INSTANCE_STARTED_AT} pid=${process.pid}`);

process.on('uncaughtException', (err) => {
  console.error(`[FATAL][${INSTANCE_ID}] Uncaught exception:`, err);
  captureException(err instanceof Error ? err : new Error(String(err)), { source: 'uncaughtException', instanceId: INSTANCE_ID });
});

process.on('unhandledRejection', (reason) => {
  console.error(`[FATAL][${INSTANCE_ID}] Unhandled rejection:`, reason);
  captureException(reason instanceof Error ? reason : new Error(String(reason)), { source: 'unhandledRejection', instanceId: INSTANCE_ID });
});

const app = express();

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.log('DATABASE_URL not set - skipping Stripe initialization');
    return;
  }

  try {
    console.log('Initializing Stripe schema...');
    await runMigrations({ 
      databaseUrl
    });
    console.log('Stripe schema ready');

    const stripeSync = await getStripeSync();

    console.log('Setting up managed webhook...');
    const webhookBaseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
    try {
      const result = await stripeSync.findOrCreateManagedWebhook(
        `${webhookBaseUrl}/api/stripe/webhook`
      );
      if (result?.webhook?.url) {
        console.log(`Webhook configured: ${result.webhook.url}`);
      } else {
        console.log('Webhook setup completed (no URL returned)');
      }
    } catch (webhookError: any) {
      console.log('Managed webhook setup skipped:', webhookError.message);
    }

    console.log('Syncing Stripe data...');
    stripeSync.syncBackfill()
      .then(() => {
        console.log('Stripe data synced');
      })
      .catch((err: any) => {
        console.error('Error syncing Stripe data:', err);
      });
  } catch (error) {
    console.error('Failed to initialize Stripe:', error);
  }
}

app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const signature = req.headers['stripe-signature'];

    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature' });
    }

    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;

      if (!Buffer.isBuffer(req.body)) {
        console.error('STRIPE WEBHOOK ERROR: req.body is not a Buffer');
        return res.status(500).json({ error: 'Webhook processing error' });
      }

      let event: { id?: string; type?: string };
      try {
        event = JSON.parse(req.body.toString());
      } catch {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }

      if (!event.id || typeof event.id !== 'string' || !event.id.startsWith('evt_')) {
        return res.status(400).json({ error: 'Invalid event format' });
      }
      if (!event.type || typeof event.type !== 'string') {
        return res.status(400).json({ error: 'Invalid event format' });
      }

      const [existing] = await db.select().from(processedWebhookEvents)
        .where(eq(processedWebhookEvents.eventId, event.id));
      if (existing) {
        return res.status(200).json({ received: true, deduplicated: true });
      }

      await db.insert(processedWebhookEvents).values({
        eventId: event.id,
        eventType: event.type,
        result: 'queued',
      }).onConflictDoNothing();

      const { enqueueJob } = await import('./jobQueue');
      await enqueueJob('stripe_webhook', {
        eventId: event.id,
        eventType: event.type,
        rawBody: req.body.toString('base64'),
        signature: sig,
      }, { priority: 90 });

      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error('Webhook error:', error.message);
      captureException(error instanceof Error ? error : new Error(String(error)), { source: 'stripe_webhook' });
      res.status(400).json({ error: 'Webhook processing error' });
    }
  }
);

app.get('/api/health', async (_req, res) => {
  const uptime = process.uptime();
  let dbConnected = false;
  try {
    const { sql } = await import('drizzle-orm');
    await db.execute(sql`SELECT 1`);
    dbConnected = true;
  } catch (err) {
    console.error('[Health] DB check failed:', err);
  }
  let redisConnected = false;
  try {
    const { isRedisEnabled } = await import('./redis');
    redisConnected = isRedisEnabled();
  } catch (err) {
    console.error('[Health] Redis check failed:', err);
  }
  res.json({
    status: 'ok',
    version: '1.0.0',
    instanceId: INSTANCE_ID,
    uptime: Math.round(uptime),
    env: process.env.NODE_ENV || 'development',
    serverTime: new Date().toISOString(),
    dbConnected,
    redisConnected,
    pid: process.pid,
  });
});

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

const allowedOrigins = [
  process.env.REPLIT_DOMAINS?.split(',').map(d => `https://${d}`),
  'http://localhost:5000',
  'http://localhost:5173',
].flat().filter(Boolean) as string[];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.some(allowed => origin!.startsWith(allowed))) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

app.use('/uploads', express.static(nodePath.join(process.cwd(), 'uploads')), (req, res) => {
  res.redirect('https://api.dicebear.com/7.x/initials/svg?seed=VV&backgroundColor=6366f1');
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `[${INSTANCE_ID}] ${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 100) {
        logLine = logLine.slice(0, 99) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await initStripe();
  
  if (isMediaStorageAvailable()) {
    console.log('[MediaStorage] Supabase client available, checking media tables...');
    const mediaCheck = await checkMediaTables();
    if (mediaCheck.ok) {
      console.log('[MediaStorage] Media tables ready');
    } else {
      console.warn('[MediaStorage] Media tables not ready:', mediaCheck.error);
    }
  } else {
    console.log('[MediaStorage] Supabase not configured, media storage disabled');
  }

  const server = await registerRoutes(app);

  // Seed essential data (catalogs, venues, etc.) on every startup
  try {
    await seedEssentialData();
    await Promise.all([
      seedBadgeCatalog(),
      seedChipCatalog(),
      seedGiftsCatalog(),
      seedDefaultProducts(),
      seedBoostPackages(),
      seedCities(),
    ]);
    console.log('[Seed] All catalog data seeded successfully');
  } catch (seedErr) {
    console.error('[Seed] Error seeding data:', seedErr);
  }

  if (process.env.NODE_ENV !== 'production') {
    seedE2EFixtures().catch(err => console.error('[E2E Seed] Error:', err));
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    captureException(err instanceof Error ? err : new Error(String(err)), {
      url: _req.url,
      method: _req.method,
      userId: (_req as any).user?.id,
    });

    res.status(status).json({ message });
    throw err;
  });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
    
    isModerationV2Enabled().then(enabled => {
      if (enabled) {
        startModerationWorker();
        console.log('[Server] Moderation V2 worker started');
      } else {
        console.log('[Server] Moderation V2 disabled by feature flag');
      }
    }).catch(err => {
      console.error('[Server] Failed to check moderation flag:', err);
    });

    // CronOps scheduler — ALWAYS ON for critical maintenance (never flag-gated)
    (async () => {
      try {
        startCronOps();
        console.log('[Server] CronOps scheduler started (always-on, critical maintenance)');

        // Force-enable the cronOpsV1 flag in DB so admin UI reflects reality
        try {
          const { db: cronDb } = await import('./db');
          const { remoteFlags } = await import('@shared/schema');
          const { eq } = await import('drizzle-orm');
          await cronDb.update(remoteFlags).set({ isEnabled: true }).where(eq(remoteFlags.key, 'cronOpsV1'));
        } catch (flagErr) {
          console.error('[Server] Failed to force-enable cronOpsV1 flag:', flagErr);
        }

        // Run admin_daily_coins job immediately on startup
        try {
          const result = await runJob('admin_daily_coins', 'internal_trigger');
          console.log('[Server] admin_daily_coins job executed on startup:', result);
        } catch (jobErr) {
          console.error('[Server] Failed to run admin_daily_coins on startup:', jobErr);
        }

        // Start HealthGuard watchdog (independent fallback layer)
        try {
          const { startHealthGuard } = await import('./healthguard');
          startHealthGuard();
          console.log('[Server] HealthGuard watchdog started');
        } catch (hgErr) {
          console.error('[Server] Failed to start HealthGuard:', hgErr);
        }
      } catch (err) {
        console.error('[Server] Failed to start CronOps:', err);
        // Last-resort: try starting CronOps again after 5s
        setTimeout(() => {
          try {
            startCronOps();
            console.log('[Server] CronOps started (retry fallback)');
          } catch (retryErr) {
            console.error('[Server] CronOps retry failed:', retryErr);
          }
        }, 5000);
      }
    })();

    startHarmonyBroker();

    registerJobHandler('stripe_webhook', async (payload) => {
      const { rawBody, signature, eventId, eventType } = payload;
      const bodyBuffer = Buffer.from(rawBody, 'base64');
      await WebhookHandlers.processWebhook(bodyBuffer, signature);
      const { eq } = await import('drizzle-orm');
      await db.update(processedWebhookEvents)
        .set({ result: 'processed' })
        .where(eq(processedWebhookEvents.eventId, eventId));
      return { eventId, eventType, status: 'processed' };
    });

    registerJobHandler('notification', async (payload) => {
      return { delivered: true, ...payload };
    });

    startJobQueue();
    console.log('[Server] Background job queue started');

    setTimeout(async () => {
      try {
        await runJob('presence_cache_sync', 'internal_trigger');
        console.log('[Server] Initial presence cache sync complete');
      } catch (err: any) {
        console.warn('[Server] Initial presence cache sync failed:', err.message);
      }
    }, 10000);
  });
})();
