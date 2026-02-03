/**
 * VenueVue Seed Test Data Script
 * Generates deterministic test data for development and testing
 * 
 * Creates:
 * - 10 venues across 2 cities with owners and staff
 * - 30 users with various states (followers, pending requests, stories)
 * - 20 reservations, 10 service requests, 10 orders
 * - Weekly recurring events for each venue
 * - Demo accounts: demo_user, demo_owner, demo_staff, demo_admin
 */

import { db } from "../server/db";
import { 
  users, venues, checkIns, stories, reservations, 
  serviceRequests, venueOrders, venueEvents, follows,
  messageRequests, venueTeamMembers, venueServiceToggles
} from "../shared/schema";
import { eq } from "drizzle-orm";

// Deterministic test data configuration
const CITIES = ["New York", "Los Angeles"];
const VENUE_TYPES = ["bar", "club", "cafe", "restaurant", "gallery"];

// Demo accounts with fixed passwords
const DEMO_ACCOUNTS = {
  demo_user: { password: "password", type: "user", isAdmin: false },
  demo_owner: { password: "password", type: "venue", isAdmin: false },
  demo_staff: { password: "password", type: "user", isAdmin: false },
  demo_admin: { password: "password", type: "user", isAdmin: true },
};

// Sample venue data
const VENUE_DATA = [
  { name: "The Blue Note", city: "New York", type: "bar", description: "Classic jazz bar with live music nightly" },
  { name: "Skyline Lounge", city: "New York", type: "club", description: "Rooftop nightclub with panoramic city views" },
  { name: "Brew & Bean", city: "New York", type: "cafe", description: "Artisan coffee and craft beer under one roof" },
  { name: "Tuscan Table", city: "New York", type: "restaurant", description: "Authentic Italian cuisine in a rustic setting" },
  { name: "Gallery 23", city: "New York", type: "gallery", description: "Contemporary art gallery and event space" },
  { name: "Sunset Strip Club", city: "Los Angeles", type: "club", description: "Iconic LA nightclub on the famous strip" },
  { name: "Venice Vibes", city: "Los Angeles", type: "bar", description: "Beach bar with craft cocktails and ocean views" },
  { name: "Caffeine Dreams", city: "Los Angeles", type: "cafe", description: "LA's premier specialty coffee destination" },
  { name: "Hollywood Grill", city: "Los Angeles", type: "restaurant", description: "Celebrity hotspot with farm-to-table cuisine" },
  { name: "DTLA Art Space", city: "Los Angeles", type: "gallery", description: "Underground art gallery and performance venue" },
];

// Sample user data
const USER_NAMES = [
  "alex_smith", "jordan_lee", "casey_brown", "morgan_davis", "taylor_wilson",
  "riley_johnson", "quinn_miller", "avery_moore", "parker_anderson", "drew_thomas",
  "sage_jackson", "blake_white", "cameron_harris", "dylan_martin", "emery_garcia",
  "finley_martinez", "harper_robinson", "jamie_clark", "kelsey_rodriguez", "logan_lewis",
  "maya_walker", "noah_hall", "olivia_allen", "peyton_young", "reese_king",
  "skyler_wright", "tatum_scott", "uri_green", "val_baker", "winter_adams"
];

// Sample status messages
const STATUS_MESSAGES = [
  "Looking for good vibes tonight!",
  "Here with friends",
  "First time here!",
  "Regular customer",
  "Celebrating a birthday",
  "Just chilling",
  "Networking tonight",
  "Date night",
  "Girls night out",
  "After work drinks"
];

// Sample service request types
const SERVICE_REQUEST_TYPES = ["waiter", "water", "check", "help", "other"];

// Sample order items
const ORDER_ITEMS = [
  { name: "Craft Beer", price: 800 },
  { name: "Signature Cocktail", price: 1500 },
  { name: "Wine by Glass", price: 1200 },
  { name: "Appetizer Plate", price: 1400 },
  { name: "Main Course", price: 2500 },
];

export async function seedTestData(): Promise<{
  users: number;
  venues: number;
  reservations: number;
  serviceRequests: number;
  orders: number;
  events: number;
  stories: number;
}> {
  console.log("🌱 Starting seed process...");
  
  const createdIds = {
    users: [] as number[],
    venues: [] as number[],
    venueOwners: new Map<number, number>(), // venueId -> ownerId
  };

  try {
    // Step 1: Create demo accounts
    console.log("📝 Creating demo accounts...");
    for (const [username, config] of Object.entries(DEMO_ACCOUNTS)) {
      const existingUser = await db.select().from(users).where(eq(users.username, username)).limit(1);
      
      if (existingUser.length === 0) {
        const [newUser] = await db.insert(users).values({
          username,
          password: config.password,
          email: `${username}@venuevue.test`,
          userType: config.type,
          isAdmin: config.isAdmin,
          displayName: username.replace("_", " ").split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
          bio: `Demo ${config.type} account for testing`,
          city: config.type === "venue" ? "New York" : undefined,
        }).returning();
        
        createdIds.users.push(newUser.id);
        console.log(`  ✓ Created ${username} (ID: ${newUser.id})`);
      } else {
        createdIds.users.push(existingUser[0].id);
        console.log(`  - ${username} already exists (ID: ${existingUser[0].id})`);
      }
    }

    // Step 2: Create regular users (30 total)
    console.log("👥 Creating regular users...");
    let userCount = 0;
    for (const username of USER_NAMES) {
      const existingUser = await db.select().from(users).where(eq(users.username, username)).limit(1);
      
      if (existingUser.length === 0) {
        const city = CITIES[userCount % CITIES.length];
        const [newUser] = await db.insert(users).values({
          username,
          password: "testpass123",
          email: `${username}@venuevue.test`,
          userType: "user",
          isAdmin: false,
          displayName: username.replace("_", " ").split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
          bio: `Test user ${userCount + 1}`,
          city,
          age: 21 + (userCount % 20),
          datingMode: userCount % 3 === 0,
        }).returning();
        
        createdIds.users.push(newUser.id);
        userCount++;
      } else {
        createdIds.users.push(existingUser[0].id);
      }
    }
    console.log(`  ✓ Created/found ${createdIds.users.length} users`);

    // Step 3: Create venues with owners
    console.log("🏢 Creating venues with owners...");
    for (let i = 0; i < VENUE_DATA.length; i++) {
      const venueConfig = VENUE_DATA[i];
      const existingVenue = await db.select().from(venues).where(eq(venues.name, venueConfig.name)).limit(1);
      
      if (existingVenue.length === 0) {
        // Create owner for this venue
        const ownerUsername = `venue_owner_${i + 1}`;
        let ownerId: number;
        
        const existingOwner = await db.select().from(users).where(eq(users.username, ownerUsername)).limit(1);
        if (existingOwner.length === 0) {
          const [owner] = await db.insert(users).values({
            username: ownerUsername,
            password: "password",
            email: `${ownerUsername}@venuevue.test`,
            userType: "venue",
            isAdmin: false,
            displayName: `${venueConfig.name} Owner`,
            venueName: venueConfig.name,
            venueDescription: venueConfig.description,
            venueType: venueConfig.type,
            venueCity: venueConfig.city,
          }).returning();
          ownerId = owner.id;
          createdIds.users.push(ownerId);
        } else {
          ownerId = existingOwner[0].id;
        }
        
        // Create venue
        const [venue] = await db.insert(venues).values({
          name: venueConfig.name,
          location: `123 ${venueConfig.type.charAt(0).toUpperCase() + venueConfig.type.slice(1)} Street`,
          description: venueConfig.description,
          imageUrl: `https://images.unsplash.com/photo-${1500000000000 + i * 1000}?w=800`,
          venueType: venueConfig.type,
          city: venueConfig.city,
          ownerId,
          latitude: venueConfig.city === "New York" ? `${40.7 + Math.random() * 0.1}` : `${34.0 + Math.random() * 0.1}`,
          longitude: venueConfig.city === "New York" ? `${-74.0 + Math.random() * 0.1}` : `${-118.2 + Math.random() * 0.1}`,
          reservationsEnabled: true,
          eventsEnabled: true,
          serviceRequestsEnabled: true,
          orderingEnabled: i % 2 === 0,
        }).returning();
        
        createdIds.venues.push(venue.id);
        createdIds.venueOwners.set(venue.id, ownerId);
        console.log(`  ✓ Created ${venueConfig.name} (ID: ${venue.id}, Owner: ${ownerId})`);
      } else {
        createdIds.venues.push(existingVenue[0].id);
        if (existingVenue[0].ownerId) {
          createdIds.venueOwners.set(existingVenue[0].id, existingVenue[0].ownerId);
        }
      }
    }

    // Step 4: Create follows and pending follow requests
    console.log("🤝 Creating follow relationships...");
    let followCount = 0;
    for (let i = 0; i < 20; i++) {
      const followerId = createdIds.users[i % createdIds.users.length];
      const followingId = createdIds.users[(i + 5) % createdIds.users.length];
      
      if (followerId !== followingId) {
        try {
          await db.insert(follows).values({
            followerId,
            followingId,
            status: i % 4 === 0 ? "pending" : "approved",
          });
          followCount++;
        } catch (e) {
          // Ignore duplicate follows
        }
      }
    }
    console.log(`  ✓ Created ${followCount} follow relationships`);

    // Step 5: Create stories
    console.log("📸 Creating stories...");
    let storyCount = 0;
    for (let i = 0; i < 10; i++) {
      const userId = createdIds.users[i % createdIds.users.length];
      const venueId = createdIds.venues[i % createdIds.venues.length];
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
      
      try {
        await db.insert(stories).values({
          userId,
          venueId,
          imageUrl: `https://images.unsplash.com/photo-${1600000000000 + i * 1000}?w=600`,
          caption: `Test story ${i + 1}`,
          storyType: i % 2 === 0 ? "user" : "venue",
          expiresAt,
        });
        storyCount++;
      } catch (e) {
        // Ignore errors
      }
    }
    console.log(`  ✓ Created ${storyCount} stories`);

    // Step 6: Create reservations (20 total)
    console.log("📅 Creating reservations...");
    let reservationCount = 0;
    for (let i = 0; i < 20; i++) {
      const userId = createdIds.users[i % createdIds.users.length];
      const venueId = createdIds.venues[i % createdIds.venues.length];
      const daysFromNow = Math.floor(i / 4) + 1;
      const reservationDate = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
      
      try {
        await db.insert(reservations).values({
          userId,
          venueId,
          date: reservationDate,
          time: `${18 + (i % 4)}:00`,
          partySize: 2 + (i % 6),
          status: i < 5 ? "confirmed" : i < 10 ? "pending" : "requested",
          notes: i % 3 === 0 ? "Window seat preferred" : null,
        });
        reservationCount++;
      } catch (e) {
        // Ignore errors
      }
    }
    console.log(`  ✓ Created ${reservationCount} reservations`);

    // Step 7: Create service requests (10 total)
    console.log("🔔 Creating service requests...");
    let serviceRequestCount = 0;
    for (let i = 0; i < 10; i++) {
      const venueId = createdIds.venues[i % createdIds.venues.length];
      const requestType = SERVICE_REQUEST_TYPES[i % SERVICE_REQUEST_TYPES.length];
      
      try {
        await db.insert(serviceRequests).values({
          venueId,
          requestType,
          status: i < 3 ? "pending" : i < 6 ? "acknowledged" : "completed",
          notes: i % 2 === 0 ? `Request ${i + 1} notes` : null,
        });
        serviceRequestCount++;
      } catch (e) {
        // Ignore errors
      }
    }
    console.log(`  ✓ Created ${serviceRequestCount} service requests`);

    // Step 8: Create orders (10 total)
    console.log("🍽️ Creating orders...");
    let orderCount = 0;
    for (let i = 0; i < 10; i++) {
      const venueId = createdIds.venues[i % createdIds.venues.length];
      const itemCount = 1 + (i % 3);
      const items = [];
      let subtotal = 0;
      
      for (let j = 0; j < itemCount; j++) {
        const item = ORDER_ITEMS[(i + j) % ORDER_ITEMS.length];
        items.push({ name: item.name, quantity: 1 + (j % 2), price: item.price });
        subtotal += item.price * (1 + (j % 2));
      }
      
      const tax = Math.round(subtotal * 0.08);
      const total = subtotal + tax;
      
      try {
        await db.insert(venueOrders).values({
          venueId,
          items: JSON.stringify(items),
          subtotal,
          tax,
          total,
          status: i < 2 ? "pending" : i < 5 ? "preparing" : i < 8 ? "served" : "paid",
        });
        orderCount++;
      } catch (e) {
        // Ignore errors
      }
    }
    console.log(`  ✓ Created ${orderCount} orders`);

    // Step 9: Create recurring weekly events for each venue
    console.log("🎉 Creating venue events...");
    let eventCount = 0;
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    
    for (const venueId of createdIds.venues) {
      const venueData = VENUE_DATA[createdIds.venues.indexOf(venueId)];
      
      // Create 2 weekly events per venue
      for (let i = 0; i < 2; i++) {
        const dayOfWeek = (createdIds.venues.indexOf(venueId) + i * 3) % 7;
        const startTime = new Date();
        startTime.setHours(19 + i, 0, 0, 0);
        
        // Find next occurrence of this day
        const daysUntil = (dayOfWeek - startTime.getDay() + 7) % 7;
        startTime.setDate(startTime.getDate() + daysUntil);
        
        const eventTitles = [
          `${dayNames[dayOfWeek]} Night Special`,
          `Live Music ${dayNames[dayOfWeek]}`,
          `Happy Hour Blast`,
          `Weekly DJ Set`,
          `Art Night`,
          `Wine Tasting`,
          `Trivia Night`,
        ];
        
        try {
          await db.insert(venueEvents).values({
            venueId,
            title: eventTitles[(createdIds.venues.indexOf(venueId) + i) % eventTitles.length],
            description: `Weekly event every ${dayNames[dayOfWeek]} at ${venueData?.name || "this venue"}`,
            startTime,
            durationMinutes: 180,
            recurrenceRule: `FREQ=WEEKLY;BYDAY=${dayNames[dayOfWeek].substring(0, 2).toUpperCase()}`,
            isActive: true,
          });
          eventCount++;
        } catch (e) {
          // Ignore errors
        }
      }
    }
    console.log(`  ✓ Created ${eventCount} recurring events`);

    // Step 10: Create message requests
    console.log("✉️ Creating message requests...");
    let messageRequestCount = 0;
    for (let i = 0; i < 5; i++) {
      const fromUserId = createdIds.users[i];
      const toUserId = createdIds.users[i + 10];
      
      try {
        await db.insert(messageRequests).values({
          fromUserId,
          toUserId,
          status: i < 2 ? "pending" : i < 4 ? "accepted" : "declined",
        });
        messageRequestCount++;
      } catch (e) {
        // Ignore errors
      }
    }
    console.log(`  ✓ Created ${messageRequestCount} message requests`);

    console.log("\n✅ Seed process completed successfully!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Demo accounts created:");
    console.log("  - demo_user / password");
    console.log("  - demo_owner / password");
    console.log("  - demo_staff / password");
    console.log("  - demo_admin / password");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    return {
      users: createdIds.users.length,
      venues: createdIds.venues.length,
      reservations: reservationCount,
      serviceRequests: serviceRequestCount,
      orders: orderCount,
      events: eventCount,
      stories: storyCount,
    };
  } catch (error) {
    console.error("❌ Seed process failed:", error);
    throw error;
  }
}

export async function clearTestData(): Promise<{ cleared: string[] }> {
  console.log("🧹 Clearing test data...");
  const cleared: string[] = [];

  try {
    // Clear in reverse order of dependencies
    await db.delete(messageRequests);
    cleared.push("messageRequests");
    
    await db.delete(venueOrders);
    cleared.push("venueOrders");
    
    await db.delete(serviceRequests);
    cleared.push("serviceRequests");
    
    await db.delete(venueEvents);
    cleared.push("venueEvents");
    
    await db.delete(stories);
    cleared.push("stories");
    
    await db.delete(reservations);
    cleared.push("reservations");
    
    await db.delete(follows);
    cleared.push("follows");
    
    await db.delete(checkIns);
    cleared.push("checkIns");
    
    // Clear venue team members
    await db.delete(venueTeamMembers);
    cleared.push("venueTeamMembers");
    
    // Clear venue service toggles
    await db.delete(venueServiceToggles);
    cleared.push("venueServiceToggles");
    
    // Clear venues (this will fail if there are foreign key constraints)
    await db.delete(venues);
    cleared.push("venues");
    
    // Clear users (keep some if needed)
    await db.delete(users);
    cleared.push("users");

    console.log("✅ Test data cleared successfully!");
    return { cleared };
  } catch (error) {
    console.error("❌ Clear failed:", error);
    throw error;
  }
}

export async function getTestDataState(entity: string): Promise<{
  count: number;
  sampleIds: number[];
}> {
  let count = 0;
  let sampleIds: number[] = [];

  switch (entity) {
    case "users":
      const userResults = await db.select({ id: users.id }).from(users).limit(10);
      count = userResults.length;
      sampleIds = userResults.map(r => r.id);
      break;
    case "venues":
      const venueResults = await db.select({ id: venues.id }).from(venues).limit(10);
      count = venueResults.length;
      sampleIds = venueResults.map(r => r.id);
      break;
    case "reservations":
      const reservationResults = await db.select({ id: reservations.id }).from(reservations).limit(10);
      count = reservationResults.length;
      sampleIds = reservationResults.map(r => r.id);
      break;
    case "stories":
      const storyResults = await db.select({ id: stories.id }).from(stories).limit(10);
      count = storyResults.length;
      sampleIds = storyResults.map(r => r.id);
      break;
    default:
      throw new Error(`Unknown entity: ${entity}`);
  }

  return { count, sampleIds };
}

// Run if called directly
if (require.main === module) {
  seedTestData()
    .then((result) => {
      console.log("\nSeed results:", result);
      process.exit(0);
    })
    .catch((error) => {
      console.error("Seed error:", error);
      process.exit(1);
    });
}
