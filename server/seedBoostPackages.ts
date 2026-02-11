import { db } from "./db";
import { venueBoostPackages } from "@shared/schema";

export async function seedBoostPackages() {
  const existing = await db.select().from(venueBoostPackages);
  if (existing.length > 0) {
    console.log(`[Seed] Boost packages already exist (${existing.length}), skipping.`);
    return;
  }

  const packages = [
    {
      sku: "boost_starter_5",
      name: "Starter Pack",
      description: "5 boost credits to get started. Perfect for testing the waters.",
      boostCredits: 5,
      maxDurationMinutes: 60,
      maxRadiusKm: 2,
      maxImpressions: 1000,
      targetingModes: JSON.stringify(["SOCIAL"]),
      priceCents: 999,
      currency: "USD",
      market: "GLOBAL",
    },
    {
      sku: "boost_growth_15",
      name: "Growth Pack",
      description: "15 boost credits for regular promotion. Unlock all modes.",
      boostCredits: 15,
      maxDurationMinutes: 120,
      maxRadiusKm: 5,
      maxImpressions: 3000,
      targetingModes: JSON.stringify(["SOCIAL", "DATING"]),
      priceCents: 2499,
      currency: "USD",
      market: "GLOBAL",
    },
    {
      sku: "boost_pro_50",
      name: "Pro Pack",
      description: "50 boost credits for serious venues. Extended reach and duration.",
      boostCredits: 50,
      maxDurationMinutes: 180,
      maxRadiusKm: 10,
      maxImpressions: 5000,
      targetingModes: JSON.stringify(["SOCIAL", "DATING", "NETWORKING"]),
      priceCents: 6999,
      currency: "USD",
      market: "GLOBAL",
    },
    {
      sku: "boost_enterprise_200",
      name: "Enterprise Pack",
      description: "200 boost credits for chains and large venues. Maximum reach and impressions.",
      boostCredits: 200,
      maxDurationMinutes: 360,
      maxRadiusKm: 20,
      maxImpressions: 20000,
      targetingModes: JSON.stringify(["SOCIAL", "DATING", "NETWORKING"]),
      priceCents: 19999,
      currency: "USD",
      market: "GLOBAL",
    },
  ];

  await db.insert(venueBoostPackages).values(packages);
  console.log(`[Seed] Created ${packages.length} boost packages.`);
}
