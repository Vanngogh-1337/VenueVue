import * as Sentry from '@sentry/node';

let _initialized = false;

export function initSentry() {
  const dsn = process.env.SENTRY_DSN?.replace(/^["']+|["']+$/g, '').trim();
  if (!dsn) {
    console.log('[Sentry] DSN not configured, error tracking disabled');
    return;
  }

  const sentryDsnPattern = /^https:\/\/[a-f0-9]+@[^/]+\.ingest(\.[a-z]+)?\.sentry\.io\/\d+$/;
  if (!sentryDsnPattern.test(dsn)) {
    console.log('[Sentry] Invalid DSN format (expected https://<key>@<org>.ingest.sentry.io/<project>), error tracking disabled');
    return;
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: 0.1,
    integrations: [
      Sentry.httpIntegration(),
      Sentry.expressIntegration(),
    ],
  });

  _initialized = true;
  console.log('[Sentry] Initialized error tracking');
}

export function isSentryEnabled(): boolean {
  return _initialized;
}

export function captureException(err: Error, context?: Record<string, any>) {
  if (!_initialized) return;
  if (context) {
    Sentry.withScope((scope) => {
      for (const [key, value] of Object.entries(context)) {
        scope.setExtra(key, value);
      }
      Sentry.captureException(err);
    });
  } else {
    Sentry.captureException(err);
  }
}

export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
  if (!_initialized) return;
  Sentry.captureMessage(message, level);
}

export function setUser(user: { id: string; username?: string; email?: string } | null) {
  if (!_initialized) return;
  Sentry.setUser(user);
}

export function getSentryErrorHandler() {
  if (!_initialized) return (_err: any, _req: any, _res: any, next: any) => next(_err);
  return Sentry.expressErrorHandler();
}

export { Sentry };
