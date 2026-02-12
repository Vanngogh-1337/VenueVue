import { db } from "./db";
import { badgeCatalog } from "@shared/schema";
import { sql } from "drizzle-orm";

const BADGE_CATALOG_SEED = [
  { slug: "secplus", displayName: "CompTIA Security+", shortName: "Sec+", vendor: "CompTIA", category: "professional", iconKey: "shield" },
  { slug: "netplus", displayName: "CompTIA Network+", shortName: "Net+", vendor: "CompTIA", category: "professional", iconKey: "network" },
  { slug: "aplus", displayName: "CompTIA A+", shortName: "A+", vendor: "CompTIA", category: "professional", iconKey: "cpu" },
  { slug: "ccna", displayName: "Cisco CCNA", shortName: "CCNA", vendor: "Cisco", category: "professional", iconKey: "router" },
  { slug: "ccnp", displayName: "Cisco CCNP", shortName: "CCNP", vendor: "Cisco", category: "professional", iconKey: "router" },
  { slug: "aws_ccp", displayName: "AWS Cloud Practitioner", shortName: "AWS CCP", vendor: "AWS", category: "professional", iconKey: "cloud" },
  { slug: "aws_saa", displayName: "AWS Solutions Architect", shortName: "AWS SAA", vendor: "AWS", category: "professional", iconKey: "cloud" },
  { slug: "az900", displayName: "Microsoft Azure Fundamentals", shortName: "AZ-900", vendor: "Microsoft", category: "professional", iconKey: "cloud" },
  { slug: "az104", displayName: "Microsoft Azure Administrator", shortName: "AZ-104", vendor: "Microsoft", category: "professional", iconKey: "cloud" },
  { slug: "gcdl", displayName: "Google Cloud Digital Leader", shortName: "GCDL", vendor: "Google", category: "professional", iconKey: "cloud" },
  { slug: "itil4", displayName: "ITIL 4 Foundation", shortName: "ITIL4", vendor: "Axelos", category: "professional", iconKey: "clipboard" },
  { slug: "vcp", displayName: "VMware VCP", shortName: "VCP", vendor: "VMware", category: "professional", iconKey: "server" },
  { slug: "ceh", displayName: "Certified Ethical Hacker", shortName: "CEH", vendor: "EC-Council", category: "professional", iconKey: "lock" },
  { slug: "cissp", displayName: "CISSP", shortName: "CISSP", vendor: "ISC2", category: "professional", iconKey: "shield-check" },
  { slug: "csm", displayName: "Certified Scrum Master", shortName: "CSM", vendor: "Scrum Alliance", category: "professional", iconKey: "users" },
];

let seeded = false;

export async function seedBadgeCatalog() {
  if (seeded) return;
  try {
    const existing = await db.select({ id: badgeCatalog.id }).from(badgeCatalog).limit(1);
    if (existing.length > 0) {
      seeded = true;
      return;
    }
    await db.insert(badgeCatalog).values(BADGE_CATALOG_SEED);
    console.log(`[seedBadgeCatalog] Seeded ${BADGE_CATALOG_SEED.length} professional badges`);
    seeded = true;
  } catch (error) {
    console.error('[seedBadgeCatalog] Error:', error);
  }
}
