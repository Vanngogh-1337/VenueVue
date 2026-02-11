import { db } from "./db";
import { checkIns, stories, matches, vibeTimeseries } from "@shared/schema";
import { eq, and, gte, sql } from "drizzle-orm";

export type VibeLabel = "QUIET" | "WARM" | "LIVE" | "PEAK";
export type VibeTrend = "RISING" | "STEADY" | "FALLING";

function computeVibeScore(checkins: number, storiesCount: number, matchesCount: number): number {
  const raw = (checkins * 10) + (storiesCount * 15) + (matchesCount * 20);
  return Math.min(100, Math.round(raw));
}

function computeVibeLabel(score: number): VibeLabel {
  if (score >= 75) return "PEAK";
  if (score >= 50) return "LIVE";
  if (score >= 25) return "WARM";
  return "QUIET";
}

function computeTrend(currentScore: number, previousScore: number | null): VibeTrend {
  if (previousScore === null) return "STEADY";
  const diff = currentScore - previousScore;
  if (diff >= 10) return "RISING";
  if (diff <= -10) return "FALLING";
  return "STEADY";
}

function getBucketStart(): Date {
  const now = new Date();
  const minutes = now.getMinutes();
  const bucketMinutes = Math.floor(minutes / 5) * 5;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), bucketMinutes, 0, 0);
}

export async function computeAndStoreVibe(venueId: number): Promise<{
  vibeScore: number;
  vibeLabel: VibeLabel;
  trend: VibeTrend;
  checkinsCount: number;
  storiesCount: number;
  matchesCount: number;
}> {
  const bucketStart = getBucketStart();
  const fiveMinAgo = new Date(bucketStart.getTime());
  
  const [checkinsResult] = await db.select({ count: sql<number>`count(*)` })
    .from(checkIns)
    .where(and(
      eq(checkIns.venueId, venueId),
      gte(checkIns.createdAt, fiveMinAgo)
    ));
  
  const [storiesResult] = await db.select({ count: sql<number>`count(*)` })
    .from(stories)
    .where(and(
      eq(stories.venueId, venueId),
      gte(stories.createdAt, fiveMinAgo)
    ));

  const checkinsCount = Number(checkinsResult?.count || 0);
  const storiesCount = Number(storiesResult?.count || 0);
  const matchesCount = 0;

  const vibeScore = computeVibeScore(checkinsCount, storiesCount, matchesCount);
  
  const [prevBucket] = await db.select()
    .from(vibeTimeseries)
    .where(eq(vibeTimeseries.venueId, venueId))
    .orderBy(sql`${vibeTimeseries.bucketStartAt} DESC`)
    .limit(1);
  
  const trend = computeTrend(vibeScore, prevBucket?.computedVibeScore ?? null);
  const vibeLabel = computeVibeLabel(vibeScore);

  await db.insert(vibeTimeseries).values({
    venueId,
    bucketStartAt: bucketStart,
    checkinsCount,
    storiesCount,
    matchesCount,
    computedVibeScore: vibeScore,
    computedVibeLabel: vibeLabel,
    trend,
  });

  return { vibeScore, vibeLabel, trend, checkinsCount, storiesCount, matchesCount };
}
