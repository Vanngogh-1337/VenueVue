import type { IModerationProvider } from './types';
import { DevStubProvider } from './providers/devstub';
import { LiteHeuristicProvider } from './providers/liteheuristic';
import { ExternalProvider } from './providers/external';
import { db } from '../db';
import { remoteFlags } from '@shared/schema';
import { eq } from 'drizzle-orm';

let _provider: IModerationProvider | null = null;

export function getProvider(): IModerationProvider {
  if (_provider) return _provider;

  const providerName = process.env.VV_MODERATION_PROVIDER || 'devstub';

  switch (providerName) {
    case 'external': {
      const ext = new ExternalProvider();
      if (ext.isConfigured()) {
        _provider = ext;
      } else {
        console.warn('[Moderation] External provider not configured, falling back to liteheuristic');
        _provider = new LiteHeuristicProvider();
      }
      break;
    }
    case 'liteheuristic':
      _provider = new LiteHeuristicProvider();
      break;
    case 'devstub':
    default:
      _provider = new DevStubProvider();
      break;
  }

  console.log(`[Moderation] Provider initialized: ${_provider.name}`);
  return _provider;
}

export function resetProvider(): void {
  _provider = null;
}

let _flagCache: boolean | null = null;
let _flagCacheTime = 0;
const FLAG_CACHE_TTL = 30000;

export async function isModerationV2Enabled(): Promise<boolean> {
  if (_flagCache !== null && Date.now() - _flagCacheTime < FLAG_CACHE_TTL) {
    return _flagCache;
  }

  try {
    const [flag] = await db.select().from(remoteFlags).where(eq(remoteFlags.key, 'moderationV2')).limit(1);
    _flagCache = flag?.isEnabled ?? false;
    _flagCacheTime = Date.now();
    return _flagCache;
  } catch {
    return _flagCache ?? false;
  }
}

export { startModerationWorker, stopModerationWorker } from './worker';
export { makeDecision } from './decision';
export type { IModerationProvider, ModerationResult, ModerationDecision, ModerationScores } from './types';
