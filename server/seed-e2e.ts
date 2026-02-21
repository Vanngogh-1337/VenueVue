import { db } from "./db";
import { users, venues, places } from "@shared/schema";
import { eq } from "drizzle-orm";

const TEST_PASSWORD = "TestPass123!";

interface SeedUser {
  username: string;
  email: string;
  displayName: string;
  userType: string;
  age: number;
  isMinor: boolean;
  minorStatus: string;
  role?: string;
  isAdmin?: boolean;
}

const TEST_USERS: SeedUser[] = [
  { username: "u_admin", email: "admin@test.venuevue.dev", displayName: "Test Admin", userType: "user", age: 30, isMinor: false, minorStatus: "adult", role: "super_admin", isAdmin: true },
  { username: "u_venueOwner", email: "venue@test.venuevue.dev", displayName: "Venue Owner", userType: "venue", age: 35, isMinor: false, minorStatus: "adult" },
  { username: "u_staff", email: "staff@test.venuevue.dev", displayName: "Staff Member", userType: "user", age: 25, isMinor: false, minorStatus: "adult" },
  { username: "u_userA", email: "usera@test.venuevue.dev", displayName: "User Alpha", userType: "user", age: 22, isMinor: false, minorStatus: "adult" },
  { username: "u_userB", email: "userb@test.venuevue.dev", displayName: "User Bravo", userType: "user", age: 24, isMinor: false, minorStatus: "adult" },
  { username: "u_minor16", email: "minor@test.venuevue.dev", displayName: "Minor User", userType: "user", age: 16, isMinor: true, minorStatus: "minor_pending" },
];

const TEST_SHADOW_VENUES = [
  { placeId: "ChIJe2e_e2e_test_starbucks", name: "Test Starbucks", lat: 48.7758, lng: 9.1829, address: "123 Test Street", city: "Stuttgart", types: ["cafe", "food"] },
  { placeId: "ChIJe2e_e2e_test_bar", name: "Test Sports Bar", lat: 48.7760, lng: 9.1830, address: "456 Test Ave", city: "Stuttgart", types: ["bar", "night_club"] },
  { placeId: "ChIJe2e_e2e_test_gym", name: "Test Fitness Center", lat: 48.7762, lng: 9.1831, address: "789 Test Blvd", city: "Stuttgart", types: ["gym", "health"] },
];

export async function seedE2EFixtures() {
  console.log("[E2E Seed] Starting...");

  let createdUsers = 0;
  let createdPlaces = 0;
  let createdVenues = 0;

  for (const u of TEST_USERS) {
    const existing = await db.select().from(users).where(eq(users.username, u.username)).limit(1);
    if (existing.length > 0) {
      console.log(`[E2E Seed] User ${u.username} already exists, skipping`);
      continue;
    }
    await db.insert(users).values({
      username: u.username,
      email: u.email,
      password: TEST_PASSWORD,
      displayName: u.displayName,
      userType: u.userType as any,
      age: u.age,
      isMinor: u.isMinor,
      minorStatus: u.minorStatus,
      role: u.role || "user",
      isAdmin: u.isAdmin || false,
    });
    createdUsers++;
    console.log(`[E2E Seed] Created user: ${u.username}`);
  }

  for (const sv of TEST_SHADOW_VENUES) {
    const existing = await db.select().from(places).where(eq(places.placeId, sv.placeId)).limit(1);
    if (existing.length > 0) {
      console.log(`[E2E Seed] Place ${sv.name} already exists, skipping`);
      continue;
    }
    await db.insert(places).values({
      placeId: sv.placeId,
      name: sv.name,
      lat: sv.lat,
      lng: sv.lng,
      address: sv.address,
      city: sv.city,
      types: sv.types,
      source: "e2e_test",
    });
    createdPlaces++;
    console.log(`[E2E Seed] Created shadow venue: ${sv.name}`);
  }

  const existingVenue = await db.select().from(venues).where(eq(venues.name, "E2E Test Venue")).limit(1);
  if (existingVenue.length === 0) {
    const ownerUser = await db.select().from(users).where(eq(users.username, "u_venueOwner")).limit(1);
    if (ownerUser.length > 0) {
      await db.insert(venues).values({
        name: "E2E Test Venue",
        description: "A test venue for E2E validation",
        location: "100 Test Plaza",
        city: "Stuttgart",
        venueType: "bar",
        latitude: "48.7764",
        longitude: "9.1832",
        ownerId: ownerUser[0].id,
        imageUrl: "https://example.com/test-venue.jpg",
        isActive: true,
      });
      createdVenues++;
      console.log("[E2E Seed] Created registered venue: E2E Test Venue");
    }
  }

  console.log(`[E2E Seed] Complete: ${createdUsers} users, ${createdPlaces} shadow venues, ${createdVenues} venues created`);
}
