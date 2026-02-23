import { db } from "./db";
import { badgeCatalog } from "@shared/schema";
import { eq } from "drizzle-orm";

const BADGE_CATALOG_SEED = [
  { slug: "secplus", displayName: "CompTIA Security+", shortName: "SEC+", vendor: "CompTIA", category: "professional", iconKey: "shield" },
  { slug: "netplus", displayName: "CompTIA Network+", shortName: "NET+", vendor: "CompTIA", category: "professional", iconKey: "network" },
  { slug: "aplus", displayName: "CompTIA A+", shortName: "A+", vendor: "CompTIA", category: "professional", iconKey: "cpu" },
  { slug: "ccna", displayName: "Cisco CCNA", shortName: "CCNA", vendor: "Cisco", category: "professional", iconKey: "network" },
  { slug: "ccnp", displayName: "Cisco CCNP", shortName: "CCNP", vendor: "Cisco", category: "professional", iconKey: "network" },
  { slug: "aws_saa", displayName: "AWS Solutions Architect Associate", shortName: "AWS SAA", vendor: "AWS", category: "professional", iconKey: "cloud" },
  { slug: "aws_sap", displayName: "AWS Solutions Architect Professional", shortName: "AWS SAP", vendor: "AWS", category: "professional", iconKey: "cloud" },
  { slug: "aws_cda", displayName: "AWS Certified Developer Associate", shortName: "AWS CDA", vendor: "AWS", category: "professional", iconKey: "code" },
  { slug: "aws_ccp", displayName: "AWS Cloud Practitioner", shortName: "AWS CCP", vendor: "AWS", category: "professional", iconKey: "cloud" },
  { slug: "az900", displayName: "Microsoft Azure Fundamentals", shortName: "AZ-900", vendor: "Microsoft", category: "professional", iconKey: "cloud" },
  { slug: "az104", displayName: "Microsoft Azure Administrator", shortName: "AZ-104", vendor: "Microsoft", category: "professional", iconKey: "cloud" },
  { slug: "gcp_ace", displayName: "Google Cloud Associate Cloud Engineer", shortName: "GCP ACE", vendor: "Google", category: "professional", iconKey: "cloud" },
  { slug: "gcdl", displayName: "Google Cloud Digital Leader", shortName: "GCDL", vendor: "Google", category: "professional", iconKey: "cloud" },
  { slug: "cissp", displayName: "Certified Information Systems Security Professional", shortName: "CISSP", vendor: "ISC2", category: "professional", iconKey: "shield" },
  { slug: "ceh", displayName: "Certified Ethical Hacker", shortName: "CEH", vendor: "EC-Council", category: "professional", iconKey: "lock" },
  { slug: "pmp", displayName: "Project Management Professional", shortName: "PMP", vendor: "PMI", category: "professional", iconKey: "shield" },
  { slug: "capm", displayName: "Certified Associate in Project Management", shortName: "CAPM", vendor: "PMI", category: "professional", iconKey: "shield" },
  { slug: "itil4", displayName: "ITIL 4 Foundation", shortName: "ITIL", vendor: "AXELOS", category: "professional", iconKey: "shield" },
  { slug: "csm", displayName: "Certified Scrum Master", shortName: "CSM", vendor: "Scrum Alliance", category: "professional", iconKey: "code" },
  { slug: "cka", displayName: "Certified Kubernetes Administrator", shortName: "CKA", vendor: "CNCF", category: "professional", iconKey: "code" },
  { slug: "dca", displayName: "Docker Certified Associate", shortName: "DCA", vendor: "Docker", category: "professional", iconKey: "code" },
  { slug: "lpic1", displayName: "Linux Professional Institute LPIC-1", shortName: "LPIC-1", vendor: "LPI", category: "professional", iconKey: "code" },
  { slug: "rhcsa", displayName: "Red Hat Certified System Administrator", shortName: "RHCSA", vendor: "Red Hat", category: "professional", iconKey: "code" },
];

let seeded = false;

export async function seedBadgeCatalog() {
  if (seeded) return;
  try {
    const existing = await db.select({ slug: badgeCatalog.slug }).from(badgeCatalog);
    const existingSlugs = new Set(existing.map(e => e.slug));
    const toInsert = BADGE_CATALOG_SEED.filter(b => !existingSlugs.has(b.slug));
    if (toInsert.length > 0) {
      await db.insert(badgeCatalog).values(toInsert);
      console.log(`[seedBadgeCatalog] Inserted ${toInsert.length} new professional badges (total catalog: ${existing.length + toInsert.length})`);
    }
    seeded = true;
  } catch (error) {
    console.error('[seedBadgeCatalog] Error:', error);
  }
}
