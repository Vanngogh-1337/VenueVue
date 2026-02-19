import { db } from './db';
import { users, venues, remoteFlags, adminSettings } from '@shared/schema';
import { sql } from 'drizzle-orm';

export async function seedEssentialData() {
  try {
    const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
    if (existingUsers.length > 0) {
      console.log('[SeedEssential] Users already exist, skipping essential data seed');
      return;
    }

    console.log('[SeedEssential] Seeding essential data...');

    const seedUsers = [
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
        beaconMode: 'business',
      },
    ];

    for (const u of seedUsers) {
      await db.insert(users).values(u);
    }
    console.log(`[SeedEssential] Seeded ${seedUsers.length} core users`);

    await db.execute(sql`SELECT setval(pg_get_serial_sequence('users', 'id'), 19, true)`);

    await db.insert(users).values({
      username: 'VenueVue',
      password: 'SYSTEM_NO_LOGIN',
      displayName: 'VenueVue',
      userType: 'system',
      isAdmin: false,
      role: 'user',
      bio: 'Official VenueVue system account',
    });

    console.log('[SeedEssential] Seeded VenueVue system account (id=20)');

    await db.insert(users).values({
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

    await db.insert(users).values({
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

    await db.insert(users).values({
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

    await db.insert(users).values({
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

    await db.insert(users).values({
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

    await db.insert(users).values({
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

    console.log('[SeedEssential] Seeded additional users');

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

    await db.insert(venues).values(seedVenues);
    console.log(`[SeedEssential] Seeded ${seedVenues.length} venues`);

    const existingFlags = await db.select({ id: remoteFlags.id }).from(remoteFlags).limit(1);
    if (existingFlags.length === 0) {
      await db.insert(remoteFlags).values({
        key: 'placeShadowVenuesEnabled',
        value: { enabled: true, rollout: 1.0 },
        isEnabled: true,
      });
      console.log('[SeedEssential] Seeded remote flags');
    }

    const existingAdminSettings = await db.select({ id: adminSettings.id }).from(adminSettings).limit(1);
    if (existingAdminSettings.length === 0) {
      await db.insert(adminSettings).values([
        { key: 'emailNotifications', value: 'true' },
        { key: 'twoFactorEnabled', value: 'false' },
      ]);
      console.log('[SeedEssential] Seeded admin settings');
    }

    console.log('[SeedEssential] Essential data seeding complete!');
  } catch (error) {
    console.error('[SeedEssential] Error seeding essential data:', error);
  }
}
