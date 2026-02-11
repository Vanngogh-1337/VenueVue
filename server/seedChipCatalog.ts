import { db } from './db';
import { chipCatalog } from '@shared/schema';

export async function seedChipCatalog() {
  const existing = await db.select().from(chipCatalog).limit(1);
  if (existing.length > 0) return;

  const chips = [
    ...['Music', 'Travel', 'Food', 'Gaming', 'Fitness', 'Reading', 'Photography', 'Art', 'Movies', 'Cooking',
        'Dancing', 'Hiking', 'Yoga', 'Meditation', 'Sports', 'Technology', 'Fashion', 'Nature', 'Animals', 'Writing',
        'Volunteering', 'History', 'Science', 'Politics', 'Astronomy', 'Gardening', 'Surfing', 'Skateboarding', 'Cycling', 'Swimming',
        'Camping', 'Fishing', 'Running', 'Martial Arts', 'Board Games', 'Crafts', 'Pottery', 'Wine Tasting', 'Coffee', 'Tea',
        'Anime', 'Comics', 'Podcasts', 'Concerts', 'Theater', 'Museums', 'Architecture', 'Languages', 'Baking',
        'Entrepreneurship', 'Investing', 'Crypto', 'AI/ML', 'Design'].map(v => ({ category: 'interests', value: v })),
    ...['JavaScript', 'Python', 'React', 'Node.js', 'TypeScript', 'SQL', 'AWS', 'Docker', 'Kubernetes', 'Machine Learning',
        'Data Science', 'UI/UX Design', 'Product Management', 'Marketing', 'Sales', 'Finance', 'Accounting', 'HR', 'Legal', 'Operations',
        'Project Management', 'Agile', 'Scrum', 'DevOps', 'Cloud Computing', 'Cybersecurity', 'Blockchain', 'Mobile Dev', 'iOS', 'Android',
        'GraphQL', 'REST APIs', 'Microservices', 'System Design', 'Database Design', 'Testing', 'CI/CD', 'Git', 'Linux', 'Networking',
        'Public Speaking', 'Writing', 'Negotiation', 'Leadership', 'Team Building', 'Strategy', 'Analytics', 'SEO', 'Content Creation', 'Video Editing',
        'Graphic Design', 'Illustration', 'Animation', 'Photography', 'Sound Design', 'Music Production', 'Carpentry', 'Electrical', 'Plumbing', 'Welding'].map(v => ({ category: 'skills', value: v })),
    ...['Hip Hop', 'R&B', 'Pop', 'Rock', 'Indie', 'Electronic', 'House', 'Techno', 'Jazz', 'Classical',
        'Country', 'Latin', 'Reggaeton', 'K-Pop', 'Metal', 'Punk', 'Folk', 'Soul', 'Funk', 'Disco',
        'Blues', 'Gospel', 'Ambient', 'Lo-fi', 'Trap', 'Drill', 'Afrobeats', 'Dancehall', 'Reggae', 'Ska',
        'Alternative', 'Grunge'].map(v => ({ category: 'music', value: v })),
    ...['Long-term', 'Casual', 'Friends first', 'Open to anything', 'Just looking', 'Something serious', 'Marriage-minded', 'Fun dates'].map(v => ({ category: 'dating_intent', value: v })),
    ...['Adventurous', 'Chill', 'Spontaneous', 'Romantic', 'Intellectual', 'Playful', 'Ambitious', 'Creative', 'Outdoorsy', 'Homebody',
        'Foodie', 'Night Owl', 'Early Bird', 'Fitness Enthusiast', 'Bookworm', 'Music Lover', 'Traveler', 'Dog Person', 'Cat Person', 'Plant Parent'].map(v => ({ category: 'dating_vibe', value: v })),
    ...['AWS Certified', 'Google Cloud', 'Azure', 'PMP', 'CPA', 'CFA', 'CISSP', 'Six Sigma', 'Agile Certified', 'Scrum Master',
        'MBA', 'PhD', 'Professional Engineer', 'Bar Exam', 'Board Certified', 'ITIL', 'CompTIA', 'Salesforce', 'HubSpot', 'Meta Blueprint',
        'Google Analytics', 'SHRM', 'CFP', 'Series 7', 'Real Estate License', 'CDL', 'LEED', 'ISO Auditor', 'CISA', 'CISM'].map(v => ({ category: 'certifications', value: v })),
    ...['Computer Science', 'Engineering', 'Medicine', 'Law', 'Business', 'Psychology', 'Education', 'Biology', 'Chemistry', 'Physics',
        'Mathematics', 'Economics', 'Political Science', 'Sociology', 'Philosophy', 'History', 'English', 'Art', 'Music', 'Theater',
        'Architecture', 'Nursing', 'Pharmacy', 'Dentistry', 'Veterinary', 'Environmental Science', 'Data Science', 'Neuroscience', 'Linguistics', 'Anthropology'].map(v => ({ category: 'academic_fields', value: v })),
    ...['Extrovert', 'Introvert', 'Ambivert', 'Social Butterfly', 'Wallflower', 'Life of the Party', 'Deep Talker', 'Small Talk Pro', 'Observer', 'Connector'].map(v => ({ category: 'social_energy', value: v })),
    ...['Bar Hopper', 'Club Scene', 'Lounge Vibes', 'Rooftop Views', 'Dive Bars', 'Wine Bars', 'Sports Bars', 'Live Music', 'Comedy Clubs', 'Gallery Openings'].map(v => ({ category: 'going_out_style', value: v })),
    ...['Solo Explorer', 'Duo', 'Small Group (3-5)', 'Medium Group (6-10)', 'Big Group (10+)', 'One-on-One Only', 'The More The Merrier', 'Flexible'].map(v => ({ category: 'group_size', value: v })),
    ...['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Chinese', 'Japanese', 'Korean', 'Arabic',
        'Hindi', 'Russian', 'Dutch', 'Swedish', 'Norwegian', 'Danish', 'Finnish', 'Polish', 'Turkish', 'Thai',
        'Vietnamese', 'Indonesian', 'Malay', 'Filipino', 'Hebrew', 'Greek', 'Czech', 'Romanian', 'Hungarian', 'Ukrainian'].map(v => ({ category: 'languages', value: v })),
  ];

  for (let i = 0; i < chips.length; i += 50) {
    await db.insert(chipCatalog).values(chips.slice(i, i + 50).map(c => ({ ...c, locale: 'en', isDefault: true })));
  }

  console.log(`[ChipCatalog] Seeded ${chips.length} chips`);
}
