export const ONBOARDING_TOUR_STEPS = [
  {
    id: 'welcome',
    title: 'Welcome to VenueVue!',
    description: 'VenueVue helps you skip the guesswork. See the vibe, see who\'s out, and decide fast.',
    bullets: [
      'See who\'s at any venue right now',
      'Match your vibe with the right crowd',
      'Connect safely on your terms',
    ],
    highlight: 'What you\'ll get in 30 seconds',
  },
  {
    id: 'checkin',
    title: 'Check In',
    description: 'Check in when you arrive — it tells VenueVue you\'re here now (you can check out anytime).',
    highlight: 'Tap the Check In button at any venue to get started.',
  },
  {
    id: 'beacon',
    title: 'Beacon Mode',
    description: 'Pick what you\'re here for — Social 🍸, Dating ❤️, Business 💼, Academic 🎓. This helps you meet the right people.',
    highlight: 'Your beacon tells others what you\'re looking for.',
  },
  {
    id: 'peopleHere',
    title: 'People Here',
    description: 'People Here shows who\'s around in this venue right now. Tap a tile to say hi, wave, follow — Dating likes are only inside the overlay.',
    highlight: 'We show only coarse activity info. You control who can contact you.',
  },
  {
    id: 'getStarted',
    title: 'You\'re All Set!',
    description: 'Check in to a venue or explore what\'s happening nearby. Your adventure starts now.',
    highlight: 'Ready to see what\'s out there?',
    ctaText: 'Explore Venues',
    ctaAction: 'navigate:/explore',
  },
] as const;

export type OnboardingStepId = typeof ONBOARDING_TOUR_STEPS[number]['id'];

export const TAB_COACHMARKS: Record<string, Array<{ target: string; title: string; description: string }>> = {
  explore: [
    { target: '[data-tour="explore-map"]', title: 'Explore the Map', description: 'Tap any pin to see venue vibes and who\'s checked in.' },
    { target: '[data-tour="explore-venues"]', title: 'Browse Venues', description: 'Scroll venues near you — see activity levels and check-in counts.' },
  ],
  venue: [
    { target: '[data-tour="venue-checkin"]', title: 'Check In Here', description: 'Tap to announce you\'ve arrived. Others can see you\'re here.' },
    { target: '[data-tour="venue-people"]', title: 'See Who\'s Here', description: 'Browse people checked in right now. Tap to interact.' },
  ],
  peopleHere: [
    { target: '[data-tour="people-carousel"]', title: 'People Around You', description: 'Swipe through people at this venue. Tap to wave or follow.' },
    { target: '[data-tour="people-filters"]', title: 'Filter by Mode', description: 'Switch between Social, Dating, Business to find your crowd.' },
  ],
  messages: [
    { target: '[data-tour="messages-inbox"]', title: 'Your Messages', description: 'Conversations with people you\'ve connected with.' },
    { target: '[data-tour="messages-matches"]', title: 'New Matches', description: 'When someone likes you back, they show up here.' },
  ],
  profile: [
    { target: '[data-tour="profile-edit"]', title: 'Your Profile', description: 'Add photos, a bio, and interests so others know your vibe.' },
    { target: '[data-tour="profile-privacy"]', title: 'Privacy Controls', description: 'Choose who can see you, message you, or follow you.' },
  ],
  store: [
    { target: '[data-tour="store-boosts"]', title: 'Boost Your Profile', description: 'Stand out in the crowd with profile boosts and highlights.' },
    { target: '[data-tour="store-packs"]', title: 'Credit Packs', description: 'Get credits for gifts, boosts, and premium features.' },
  ],
  settings: [
    { target: '[data-tour="settings-appearance"]', title: 'Appearance', description: 'Switch themes and adjust visual preferences.' },
    { target: '[data-tour="settings-privacy"]', title: 'Privacy & Safety', description: 'Control blocking, visibility, and notification preferences.' },
  ],
};

export type TabCoachmarkKey = keyof typeof TAB_COACHMARKS;

export const MAX_TAB_EXPOSURES = 2;
