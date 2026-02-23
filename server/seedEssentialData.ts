import { db } from './db';
import { users, venues, remoteFlags, adminSettings, wallets } from '@shared/schema';
import { sql, eq, notInArray } from 'drizzle-orm';

async function ensureUser(userData: any): Promise<void> {
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, userData.username)).limit(1);
  if (existing.length === 0) {
    await db.insert(users).values(userData);
    console.log(`[SeedEssential] Created user: ${userData.username}`);
  }
}

async function ensureVenue(venueData: any): Promise<void> {
  const existing = await db.select({ id: venues.id }).from(venues).where(eq(venues.name, venueData.name)).limit(1);
  if (existing.length === 0) {
    await db.insert(venues).values(venueData);
    console.log(`[SeedEssential] Created venue: ${venueData.name}`);
  }
}

async function ensureRemoteFlag(key: string, value: any, isEnabled: boolean): Promise<void> {
  const existing = await db.select({ id: remoteFlags.id }).from(remoteFlags).where(eq(remoteFlags.key, key)).limit(1);
  if (existing.length === 0) {
    await db.insert(remoteFlags).values({ key, value, isEnabled });
    console.log(`[SeedEssential] Created remote flag: ${key}`);
  }
}

async function ensureAdminSetting(key: string, value: string): Promise<void> {
  const existing = await db.select({ id: adminSettings.id }).from(adminSettings).where(eq(adminSettings.key, key)).limit(1);
  if (existing.length === 0) {
    await db.insert(adminSettings).values({ key, value });
    console.log(`[SeedEssential] Created admin setting: ${key}`);
  }
}

export async function seedEssentialData() {
  try {
    const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
    const isFirstRun = existingUsers.length === 0;

    if (isFirstRun) {
      console.log('[SeedEssential] First run detected, seeding all essential data...');
    } else {
      console.log('[SeedEssential] Ensuring essential data consistency...');
    }

    const coreUsers = [
      {
        username: 'remmy',
        password: '13qeadzc@#WESDXC',
        userType: 'user',
        isAdmin: false,
        role: 'user',
        interests: ['coding', 'design', 'networking'],
        occupation: 'Software Engineer',
        company: 'TechCorp',
        beaconEnabled: true,
        beaconMode: 'dating',
      },
      {
        username: 'timmy',
        password: '13qeadzc@#WESDXC',
        userType: 'user',
        isAdmin: true,
        role: 'user',
        profilePictureUrl: '/uploads/1769901632666-917064360.jpg',
        bio: 'i love venuevue\n',
        interests: ['nightlife'],
        lookingFor: ['Partying', 'Exploring', 'Studying'],
        occupation: 'VenueVue Creator',
        company: 'VenueVue',
        age: 100,
        city: 'stuttgart',
        beaconEnabled: true,
        beaconMode: 'business',
      },
      {
        username: 'jimmy',
        password: '13qeadzc@#WESDXC',
        userType: 'user',
        isAdmin: false,
        role: 'user',
        beaconEnabled: true,
        beaconMode: 'business',
      },
      {
        username: 'Gamal',
        password: '13qeadzc@#WESDXC',
        userType: 'venue',
        isAdmin: false,
        role: 'user',
        venueName: "Gamal's Mall",
        venueDescription: 'a Mediterranean style mall',
        venueType: 'bar',
        venueAddress: 'Große Falterstraße 45',
        venueCity: 'Stuttgart',
      },
      {
        username: 'vanngogh',
        password: '13qeadzc@#WESDXC',
        userType: 'user',
        isAdmin: true,
        role: 'user',
        email: 'operations@venuevue.social',
        profilePictureUrl: '/uploads/1769902307635-726128405.jpg',
        bio: 'Artist',
        interests: ['fitness', 'tech', 'music'],
        lookingFor: ['Exploring'],
        occupation: 'Artist',
        age: 38,
        city: 'Stuttgart ',
      },
      {
        username: 'shadow_tester',
        password: 'shadow123',
        userType: 'user',
        isAdmin: false,
        role: 'user',
        displayName: 'Ava Shadow',
        profilePictureUrl: '/uploads/shadow_user_avatar.png',
        bio: 'Just exploring the VenueVue universe! Love meeting new people and discovering new places.',
        interests: ['photography', 'hiking', 'cooking', 'music', 'coding', 'yoga', 'travel', 'art'],
        lookingFor: ['Networking', 'Dating', 'Studying', 'Hanging out'],
        occupation: 'UX Designer',
        company: 'DesignHub',
        education: 'Interaction Design @ NYU',
        age: 25,
        city: 'New York',
        beaconEnabled: true,
        beaconMode: 'dating',
        genderIdentity: 'female',
        orientationLabel: 'straight',
        datingTargets: ['male'],
      },
    ];

    for (const u of coreUsers) {
      await ensureUser(u);
    }

    if (isFirstRun) {
      await db.execute(sql`SELECT setval(pg_get_serial_sequence('users', 'id'), 19, true)`);
    }

    await ensureUser({
      username: 'bmorexbetty',
      password: 'shadow123POC!',
      userType: 'user',
      isAdmin: false,
      role: 'user',
      displayName: 'Betty More',
      bio: 'Creative soul & social butterfly. Love connecting with people at events, cafes, and anywhere the vibe is right. Always up for good conversation and new experiences!',
      interests: ['photography', 'live music', 'coffee', 'yoga', 'travel', 'street art', 'dancing', 'networking'],
      lookingFor: ['Networking', 'Hanging out', 'Dating'],
      occupation: 'Creative Director',
      company: 'Vibe Studios',
      education: 'Visual Arts @ Parsons',
      age: 27,
      city: 'Stuttgart',
      beaconEnabled: true,
      beaconMode: 'social',
    });

    await ensureUser({
      username: 'Paris_pete',
      password: 'shadow123POC!',
      userType: 'user',
      isAdmin: false,
      role: 'user',
      displayName: 'Pete Parisien',
      bio: 'Entrepreneur and co-working enthusiast. Building connections one venue at a time. Big believer in community-driven spaces and collaborative energy.',
      interests: ['entrepreneurship', 'co-working', 'fitness', 'food', 'art', 'travel', 'music', 'tech'],
      lookingFor: ['Networking', 'Studying'],
      occupation: 'Startup Founder',
      company: 'NexHub Ventures',
      education: 'Business @ ESSEC Paris',
      age: 31,
      city: 'Stuttgart',
      beaconEnabled: true,
      beaconMode: 'business',
    });

    await ensureUser({
      username: 'VenueVue',
      password: 'SYSTEM_NO_LOGIN',
      displayName: 'VenueVue',
      userType: 'system',
      isAdmin: false,
      role: 'user',
      bio: 'Official VenueVue system account',
    });

    await ensureUser({
      username: 'Ligretto Mio',
      password: '13qeadzc@#WESDXC',
      email: 'ligretto@venuevue.test',
      userType: 'venue',
      isAdmin: false,
      role: 'user',
      bio: 'Pool hall owner and billiards enthusiast',
      occupation: 'Pool Hall Owner',
      city: 'Stuttgart',
    });

    await ensureUser({
      username: 'Ted',
      password: '13qeadzc@#WESDXC',
      email: 'ted@venuevue.test',
      userType: 'user',
      isAdmin: false,
      role: 'user',
      bio: "Staff at Ligretto's Pool Hall",
      occupation: 'Bartender',
      city: 'Stuttgart',
    });

    await ensureUser({
      username: 'Fred',
      password: '13qeadzc@#WESDXC',
      email: 'fred@venuevue.test',
      userType: 'user',
      isAdmin: false,
      role: 'user',
      bio: "Staff at Ligretto's Pool Hall",
      occupation: 'Floor Manager',
      city: 'Stuttgart',
    });

    await ensureUser({
      username: 'Jed',
      password: '13qeadzc@#WESDXC',
      email: 'jed@venuevue.test',
      userType: 'user',
      isAdmin: false,
      role: 'user',
      bio: "Staff at Ligretto's Pool Hall",
      occupation: 'Server',
      city: 'Stuttgart',
    });

    await ensureUser({
      username: 'Asmaa Vann',
      password: 'Asma013569##',
      userType: 'venue',
      isAdmin: true,
      role: 'user',
      profilePictureUrl: '/uploads/1770116393876-638744480.jpg',
      interests: ['art', 'travel', 'food', 'fitness', 'music'],
      lookingFor: ['Networking'],
      city: 'Stuttgart',
      venueName: 'Layali Co-working Space',
      venueDescription: 'a hub where all bright minds get together',
      venueType: 'conference',
      venueAddress: 'Lowenstrase 5',
      venueCity: 'Stuttgart',
    });

    await ensureUser({
      username: 'Bobbies_bar',
      password: 'lovelove123',
      email: '123bobbies@yahoo.de',
      userType: 'venue',
      isAdmin: false,
      role: 'user',
      profilePictureUrl: '/uploads/1770313485503-679966876.jpg',
      venueName: 'Bobbies Beach bar',
      venueDescription: 'Beach venue with pool and swim up bar',
      venueType: 'club',
      venueAddress: 'Barcelona',
      venueCity: 'Barcelona',
    });

    const seedVenues = [
      {
        name: 'The Blue Lounge',
        location: '123 Main St',
        description: 'A trendy cocktail bar with live jazz',
        imageUrl: 'https://images.unsplash.com/photo-1470337458703-46ad1756a187',
        activeUsers: 5,
        venueType: 'bar',
        city: 'New York',
        checkInCode: 'BLU123',
      },
      {
        name: 'Cafe Milano',
        location: '456 Oak Ave',
        description: 'Cozy Italian coffee shop',
        imageUrl: 'https://images.unsplash.com/photo-1445116572660-236099ec97a0',
        activeUsers: 3,
        venueType: 'cafe',
        city: 'New York',
        checkInCode: 'CAF456',
      },
      {
        name: 'Pulse Nightclub',
        location: '789 Night St',
        description: 'High energy dance club',
        imageUrl: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7',
        activeUsers: 18,
        venueType: 'club',
        city: 'Miami',
        checkInCode: 'PUL789',
      },
      {
        name: "Gamal's Mall",
        location: 'Große Falterstraße 45',
        description: 'a Mediterranean style mall',
        imageUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3',
        activeUsers: 11,
        venueType: 'bar',
        city: 'Stuttgart',
        checkInCode: 'P0PJYZ',
        ownerId: 4,
      },
      {
        name: 'Layali Co-working Space',
        location: 'Lowenstrase 5',
        description: 'a hub where all bright minds get together',
        imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c',
        activeUsers: 2,
        venueType: 'conference',
        city: 'Stuttgart',
        checkInCode: 'T53KKD',
        ownerId: 13,
      },
      {
        name: 'Bobbies Beach bar',
        location: 'Barcelona',
        description: 'Beach venue with pool and swim up bar',
        imageUrl: '',
        activeUsers: 0,
        venueType: 'club',
        city: 'Barcelona',
        checkInCode: 'PYNLWW',
        ownerId: 15,
      },
      {
        name: "Ligretto's Pool Hall",
        location: 'Königstraße 28',
        description: 'Premium pool hall with 12 tables, full bar, and tournament nights',
        imageUrl: 'https://images.unsplash.com/photo-1570531834282-f0cae5e0b3a8',
        activeUsers: 0,
        venueType: 'bar',
        city: 'Stuttgart',
        ownerId: 21,
      },
    ];

    for (const v of seedVenues) {
      await ensureVenue(v);
    }

    const requiredFlags = [
      { key: 'placeShadowVenuesEnabled', value: { enabled: true, rollout: 1.0 }, isEnabled: true },
      { key: 'menuV1', value: { enabled: true, description: 'Menu management system for venues' }, isEnabled: true },
      { key: 'moderationV2', value: { description: 'Moderation V2 automated pipeline with pending/allow/review/blocked states' }, isEnabled: true },
      { key: 'storeExchangesV1', value: { description: 'Store exchange system - gifts and trades between users' }, isEnabled: false },
      { key: 'venueFollowingV1', value: { description: 'Venue follow system - users follow venues, venues follow users' }, isEnabled: false },
      { key: 'mapVenueSelectV1', value: { enabled: true, description: 'Map venue selection flow' }, isEnabled: true },
      { key: 'cronOpsV1', value: { enabled: true, description: 'CronOps self-healing maintenance system (always-on)' }, isEnabled: true },
      { key: 'badgeCaseV1', value: { enabled: true, description: 'Badge case display system' }, isEnabled: true },
      { key: 'navOverflowV1', value: { enabled: true, description: 'Navigation overflow V1' }, isEnabled: true },
      { key: 'venueActorV1', value: { enabled: true, description: 'Venue actor V1' }, isEnabled: true },
      { key: 'venueOpsMobileV1', value: { enabled: true, description: 'Venue operations mobile V1' }, isEnabled: true },
      { key: 'adminMobileNavV1', value: { enabled: true, description: 'Admin mobile navigation V1' }, isEnabled: true },
      // Feature Flags V2
      { key: 'messagingV2', value: { enabled: true, description: 'Conversation-based DM model with request flow' }, isEnabled: true },
      { key: 'realtimeNotificationsV1', value: { enabled: true, description: 'Supabase Realtime Broadcast notifications' }, isEnabled: true },
      { key: 'webPushV1', value: { enabled: false, description: 'VAPID-based push notifications' }, isEnabled: false },
      { key: 'storiesV5', value: { enabled: true, description: 'Stories V5 with upload idempotency and media tracking' }, isEnabled: true },
      { key: 'mediaTranscodeV1', value: { enabled: true, description: 'Media transcoding pipeline' }, isEnabled: true },
      { key: 'moderationAutoFlagV1', value: { enabled: true, description: 'Text moderation auto-flagging' }, isEnabled: true },
      { key: 'searchRecosV1', value: { enabled: true, description: 'Search recommendations' }, isEnabled: true },
      { key: 'observabilityV1', value: { enabled: true, description: 'Request logging and metrics dashboard' }, isEnabled: true },
      { key: 'pwaHardeningV1', value: { enabled: true, description: 'PWA manifest and service worker' }, isEnabled: true },
      // Feature Flags V3
      { key: 'themeLightGoldV1', value: { enabled: true, description: 'Premium White+Gold light mode' }, isEnabled: true },
      { key: 'usernameUniquenessV1', value: { enabled: true, description: 'Case-insensitive username uniqueness' }, isEnabled: true },
      { key: 'emailUniquenessUXV1', value: { enabled: true, description: 'Graceful email signup edge cases' }, isEnabled: true },
      { key: 'strictEmailPreflightDevOnlyV1', value: { enabled: false, description: 'Strict email preflight (dev only)' }, isEnabled: false },
      // Feature Flags V4
      { key: 'beaconingHardeningV1', value: { enabled: true, description: 'Enhanced diag/nearby with exclusion tracking' }, isEnabled: true },
      { key: 'mobileWebHardeningV2', value: { enabled: true, description: 'dvh units, auto-scroll, safe-area padding' }, isEnabled: true },
      { key: 'privacySettingsV2', value: { enabled: true, description: 'Four privacy columns with server enforcement' }, isEnabled: true },
      { key: 'venueOpsLinkingV2', value: { enabled: true, description: 'Backfilled venue_team_members and managed-venues' }, isEnabled: true },
      { key: 'scalpelPatchV1', value: { enabled: true, description: 'ScalpelPatch V1 improvements' }, isEnabled: true },
      // HealthGuard V1 (always-on, critical maintenance)
      { key: 'healthGuardV1', value: { enabled: true, description: 'HealthGuard compliance watchdog (always-on)' }, isEnabled: true },
      // Feature Flags V5 — Audit & cleanup
      { key: 'patchCleanHouseV1', value: { enabled: true, description: 'Enables Phase 1-8 audit patches: gift notifications, match overlays, text overflow fixes, username validation, media resolver, notification settings' }, isEnabled: true },
      { key: 'uiAuditV1', value: { enabled: true, description: 'Enables UI audit improvements: click routing, error boundaries, global search directory' }, isEnabled: true },
    ];

    for (const flag of requiredFlags) {
      await ensureRemoteFlag(flag.key, flag.value, flag.isEnabled);
    }

    await ensureAdminSetting('emailNotifications', 'true');
    await ensureAdminSetting('twoFactorEnabled', 'false');

    // Backfill wallets for all users who don't have one
    try {
      const existingWalletUserIds = db.select({ userId: wallets.userId }).from(wallets);
      const usersWithoutWallets = await db.select({ id: users.id }).from(users)
        .where(notInArray(users.id, existingWalletUserIds));
      
      if (usersWithoutWallets.length > 0) {
        const walletValues = usersWithoutWallets.map(u => ({
          userId: u.id,
          balance: 100,
          lifetimeEarned: 100,
          lifetimeSpent: 0,
        }));
        for (let i = 0; i < walletValues.length; i += 50) {
          await db.insert(wallets).values(walletValues.slice(i, i + 50));
        }
        console.log(`[SeedEssential] Created wallets for ${usersWithoutWallets.length} users (100 welcome coins each)`);
      }
    } catch (walletErr) {
      console.error('[SeedEssential] Wallet backfill error:', walletErr);
    }

    console.log('[SeedEssential] Essential data consistency check complete!');
  } catch (error) {
    console.error('[SeedEssential] Error seeding essential data:', error);
  }
}
