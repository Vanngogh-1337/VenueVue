export type SelectionType = 'single' | 'multi';

export interface ProfileFieldOption {
  value: string;
  label: string;
  emoji?: string;
}

export interface ProfileFieldSpec {
  key: string;
  label: string;
  selectionType: SelectionType;
  maxSelections?: number;
  options: ProfileFieldOption[];
  allowCustom?: boolean;
  required?: boolean;
  dbColumn: string;
  category: 'identity' | 'social' | 'dating' | 'professional' | 'academic';
  visibleOnCard?: boolean;
  visibleModes?: string[];
}

export const PROFILE_FIELD_SPECS: ProfileFieldSpec[] = [
  {
    key: 'relationshipStatus',
    label: 'Relationship Status',
    selectionType: 'single',
    required: false,
    dbColumn: 'relationshipStatus',
    category: 'identity',
    visibleOnCard: true,
    options: [
      { value: 'single', label: 'Single', emoji: '💚' },
      { value: 'in_a_relationship', label: 'In a Relationship', emoji: '❤️' },
      { value: 'married', label: 'Married', emoji: '💍' },
      { value: 'divorced', label: 'Divorced' },
      { value: 'widowed', label: 'Widowed' },
      { value: 'its_complicated', label: "It's Complicated", emoji: '🤷' },
      { value: 'prefer_not_to_say', label: 'Prefer not to say' },
    ],
  },
  {
    key: 'genderIdentity',
    label: 'Gender Identity',
    selectionType: 'single',
    required: false,
    dbColumn: 'genderIdentity',
    category: 'identity',
    visibleOnCard: true,
    options: [
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
      { value: 'non_binary', label: 'Non-Binary' },
      { value: 'trans_male', label: 'Trans Male' },
      { value: 'trans_female', label: 'Trans Female' },
      { value: 'genderqueer', label: 'Genderqueer' },
      { value: 'genderfluid', label: 'Genderfluid' },
      { value: 'agender', label: 'Agender' },
      { value: 'two_spirit', label: 'Two-Spirit' },
      { value: 'prefer_not_to_say', label: 'Prefer not to say' },
    ],
  },
  {
    key: 'interests',
    label: 'Interests',
    selectionType: 'multi',
    maxSelections: 12,
    dbColumn: 'interests',
    category: 'social',
    visibleOnCard: true,
    allowCustom: true,
    options: [
      { value: 'music', label: 'Music', emoji: '🎵' },
      { value: 'sports', label: 'Sports', emoji: '⚽' },
      { value: 'travel', label: 'Travel', emoji: '✈️' },
      { value: 'food', label: 'Food & Dining', emoji: '🍕' },
      { value: 'art', label: 'Art & Design', emoji: '🎨' },
      { value: 'tech', label: 'Technology', emoji: '💻' },
      { value: 'gaming', label: 'Gaming', emoji: '🎮' },
      { value: 'fitness', label: 'Fitness', emoji: '💪' },
      { value: 'reading', label: 'Reading', emoji: '📚' },
      { value: 'photography', label: 'Photography', emoji: '📸' },
      { value: 'movies', label: 'Movies & TV', emoji: '🎬' },
      { value: 'nature', label: 'Nature & Outdoors', emoji: '🌿' },
      { value: 'cooking', label: 'Cooking', emoji: '👨‍🍳' },
      { value: 'dancing', label: 'Dancing', emoji: '💃' },
      { value: 'yoga', label: 'Yoga & Meditation', emoji: '🧘' },
      { value: 'fashion', label: 'Fashion', emoji: '👗' },
      { value: 'science', label: 'Science', emoji: '🔬' },
      { value: 'pets', label: 'Pets & Animals', emoji: '🐾' },
      { value: 'nightlife', label: 'Nightlife', emoji: '🌙' },
      { value: 'volunteering', label: 'Volunteering', emoji: '🤝' },
    ],
  },
  {
    key: 'lookingFor',
    label: 'Looking For',
    selectionType: 'multi',
    maxSelections: 6,
    dbColumn: 'lookingFor',
    category: 'social',
    visibleOnCard: true,
    options: [
      { value: 'friends', label: 'Friends', emoji: '👋' },
      { value: 'dating', label: 'Dating', emoji: '💕' },
      { value: 'networking', label: 'Networking', emoji: '🤝' },
      { value: 'activity_partner', label: 'Activity Partner', emoji: '🏃' },
      { value: 'study_buddy', label: 'Study Buddy', emoji: '📖' },
      { value: 'just_here', label: 'Just Here to Chill', emoji: '😎' },
      { value: 'new_in_town', label: 'New in Town', emoji: '🏙️' },
      { value: 'travel_buddy', label: 'Travel Buddy', emoji: '🧳' },
    ],
  },
  {
    key: 'energyTags',
    label: 'Vibe / Energy',
    selectionType: 'multi',
    maxSelections: 6,
    dbColumn: 'energyTags',
    category: 'social',
    visibleOnCard: true,
    options: [
      { value: 'chill', label: 'Chill', emoji: '😌' },
      { value: 'hype', label: 'Hype', emoji: '🔥' },
      { value: 'curious', label: 'Curious', emoji: '🤔' },
      { value: 'adventurous', label: 'Adventurous', emoji: '🗺️' },
      { value: 'creative', label: 'Creative', emoji: '✨' },
      { value: 'social_butterfly', label: 'Social Butterfly', emoji: '🦋' },
      { value: 'introvert', label: 'Introvert', emoji: '🏠' },
      { value: 'night_owl', label: 'Night Owl', emoji: '🦉' },
      { value: 'early_bird', label: 'Early Bird', emoji: '🐦' },
      { value: 'foodie', label: 'Foodie', emoji: '🍴' },
    ],
  },
  {
    key: 'languages',
    label: 'Languages',
    selectionType: 'multi',
    maxSelections: 6,
    dbColumn: 'languages',
    category: 'social',
    visibleOnCard: true,
    allowCustom: true,
    options: [
      { value: 'english', label: 'English', emoji: '🇬🇧' },
      { value: 'spanish', label: 'Spanish', emoji: '🇪🇸' },
      { value: 'french', label: 'French', emoji: '🇫🇷' },
      { value: 'german', label: 'German', emoji: '🇩🇪' },
      { value: 'italian', label: 'Italian', emoji: '🇮🇹' },
      { value: 'portuguese', label: 'Portuguese', emoji: '🇵🇹' },
      { value: 'arabic', label: 'Arabic', emoji: '🇸🇦' },
      { value: 'mandarin', label: 'Mandarin', emoji: '🇨🇳' },
      { value: 'japanese', label: 'Japanese', emoji: '🇯🇵' },
      { value: 'korean', label: 'Korean', emoji: '🇰🇷' },
      { value: 'hindi', label: 'Hindi', emoji: '🇮🇳' },
      { value: 'turkish', label: 'Turkish', emoji: '🇹🇷' },
      { value: 'russian', label: 'Russian', emoji: '🇷🇺' },
      { value: 'dutch', label: 'Dutch', emoji: '🇳🇱' },
      { value: 'polish', label: 'Polish', emoji: '🇵🇱' },
    ],
  },
  {
    key: 'profileModes',
    label: 'Active Modes',
    selectionType: 'multi',
    maxSelections: 4,
    dbColumn: 'profileModes',
    category: 'social',
    visibleOnCard: false,
    options: [
      { value: 'social', label: 'Social', emoji: '🎉' },
      { value: 'dating', label: 'Dating', emoji: '💕' },
      { value: 'business', label: 'Business', emoji: '💼' },
      { value: 'academic', label: 'Academic', emoji: '🎓' },
    ],
  },
  {
    key: 'genderPref',
    label: 'Gender Preferences',
    selectionType: 'multi',
    maxSelections: 5,
    dbColumn: 'genderPref',
    category: 'dating',
    visibleOnCard: false,
    visibleModes: ['dating'],
    options: [
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
      { value: 'non_binary', label: 'Non-Binary' },
      { value: 'trans_male', label: 'Trans Male' },
      { value: 'trans_female', label: 'Trans Female' },
      { value: 'everyone', label: 'Everyone' },
    ],
  },
  {
    key: 'orientationPref',
    label: 'Orientation Preferences',
    selectionType: 'multi',
    maxSelections: 4,
    dbColumn: 'orientationPref',
    category: 'dating',
    visibleOnCard: false,
    visibleModes: ['dating'],
    options: [
      { value: 'straight', label: 'Straight' },
      { value: 'gay', label: 'Gay' },
      { value: 'lesbian', label: 'Lesbian' },
      { value: 'bisexual', label: 'Bisexual' },
      { value: 'pansexual', label: 'Pansexual' },
      { value: 'asexual', label: 'Asexual' },
      { value: 'queer', label: 'Queer' },
      { value: 'questioning', label: 'Questioning' },
    ],
  },
];

export function getFieldSpec(key: string): ProfileFieldSpec | undefined {
  return PROFILE_FIELD_SPECS.find(f => f.key === key);
}

export function getFieldsByCategory(category: ProfileFieldSpec['category']): ProfileFieldSpec[] {
  return PROFILE_FIELD_SPECS.filter(f => f.category === category);
}

export function validateFieldValue(key: string, value: string | string[] | null): { valid: boolean; reason?: string } {
  const spec = getFieldSpec(key);
  if (!spec) return { valid: true };

  if (spec.required && (value === null || value === undefined || (Array.isArray(value) && value.length === 0))) {
    return { valid: false, reason: `${spec.label} is required` };
  }

  if (spec.selectionType === 'single') {
    if (Array.isArray(value)) {
      return { valid: false, reason: `${spec.label} allows only one selection` };
    }
    if (value !== null && value !== undefined) {
      const validValues = spec.options.map(o => o.value);
      if (!spec.allowCustom && !validValues.includes(value)) {
        return { valid: false, reason: `Invalid value for ${spec.label}` };
      }
    }
  }

  if (spec.selectionType === 'multi') {
    if (!Array.isArray(value) && value !== null && value !== undefined) {
      return { valid: false, reason: `${spec.label} must be an array` };
    }
    if (Array.isArray(value)) {
      if (spec.maxSelections && value.length > spec.maxSelections) {
        return { valid: false, reason: `${spec.label} allows max ${spec.maxSelections} selections (got ${value.length})` };
      }
      const unique = new Set(value);
      if (unique.size !== value.length) {
        return { valid: false, reason: `${spec.label} has duplicate values` };
      }
    }
  }

  return { valid: true };
}
