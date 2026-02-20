import { ModerationScores, ModerationDecision } from './types';

export interface DecisionInput {
  scores: ModerationScores;
  confidence: number;
  ownerAgeGroup: 'adult' | 'minor';
  priorStrikes: number;
}

interface ThresholdRule {
  category: string;
  blockThreshold: number;
  reviewThreshold: number;
  strikePoints: number;
  accountAction?: 'limited' | 'locked';
}

const BASE_RULES: ThresholdRule[] = [
  { category: 'csam', blockThreshold: 0.01, reviewThreshold: 0.005, strikePoints: 100, accountAction: 'locked' },
  { category: 'hate_speech', blockThreshold: 0.70, reviewThreshold: 0.40, strikePoints: 50 },
  { category: 'threats_violence', blockThreshold: 0.70, reviewThreshold: 0.40, strikePoints: 50 },
  { category: 'extremism', blockThreshold: 0.70, reviewThreshold: 0.40, strikePoints: 50 },
  { category: 'self_harm', blockThreshold: 0.70, reviewThreshold: 0.40, strikePoints: 40 },
  { category: 'nudity', blockThreshold: 0.80, reviewThreshold: 0.50, strikePoints: 25 },
  { category: 'adult_content', blockThreshold: 0.80, reviewThreshold: 0.50, strikePoints: 25 },
  { category: 'sexual_solicitation', blockThreshold: 0.75, reviewThreshold: 0.45, strikePoints: 30 },
  { category: 'drugs_weapons', blockThreshold: 0.75, reviewThreshold: 0.45, strikePoints: 30 },
  { category: 'spam_scam', blockThreshold: 0.75, reviewThreshold: 0.50, strikePoints: 10 },
  { category: 'bullying', blockThreshold: 0.75, reviewThreshold: 0.45, strikePoints: 20 },
  { category: 'sensitive_content', blockThreshold: 0.90, reviewThreshold: 0.35, strikePoints: 5 },
];

const MINOR_MULTIPLIER = 0.80;

function applyMinorMultiplier(rules: ThresholdRule[]): ThresholdRule[] {
  return rules.map(rule => {
    if (['nudity', 'adult_content', 'sexual_solicitation', 'hate_speech', 'bullying', 'sensitive_content'].includes(rule.category)) {
      return {
        ...rule,
        blockThreshold: rule.blockThreshold * MINOR_MULTIPLIER,
        reviewThreshold: rule.reviewThreshold * MINOR_MULTIPLIER,
      };
    }
    return rule;
  });
}

export function makeDecision(input: DecisionInput): ModerationDecision {
  const { scores, confidence, ownerAgeGroup, priorStrikes } = input;

  const rules = ownerAgeGroup === 'minor' ? applyMinorMultiplier(BASE_RULES) : BASE_RULES;

  let state: ModerationDecision['state'] = 'allow';
  const reasons: string[] = [];
  const labels: string[] = [];
  let totalStrikePoints = 0;
  let accountAction: ModerationDecision['accountAction'] = 'none';
  let topCategory: string | null = null;
  let topScore = 0;

  for (const [cat, score] of Object.entries(scores)) {
    if (score > topScore) {
      topScore = score;
      topCategory = cat;
    }
  }

  for (const rule of rules) {
    const score = scores[rule.category] || 0;
    if (score <= 0) continue;

    if (score >= rule.blockThreshold) {
      const isCsamRule = rule.category === 'csam';
      if (isCsamRule || confidence >= 0.30) {
        state = 'blocked';
        reasons.push(`${rule.category} score ${score.toFixed(2)} exceeds block threshold ${rule.blockThreshold.toFixed(2)}${isCsamRule ? ' (instant block, no confidence gate)' : ''}`);
        labels.push(rule.category);
        totalStrikePoints = Math.max(totalStrikePoints, rule.strikePoints);
        if (rule.accountAction === 'locked') {
          accountAction = 'locked';
        } else if (rule.accountAction === 'limited' && accountAction !== 'locked') {
          accountAction = 'limited';
        }
      } else {
        if (state !== 'blocked') state = 'review';
        reasons.push(`${rule.category} score ${score.toFixed(2)} high but low confidence (${confidence.toFixed(2)}), sent to review`);
        labels.push(rule.category);
      }
    } else if (score >= rule.reviewThreshold) {
      if (state !== 'blocked') state = 'review';
      reasons.push(`${rule.category} score ${score.toFixed(2)} in review range [${rule.reviewThreshold.toFixed(2)}-${rule.blockThreshold.toFixed(2)}]`);
      labels.push(rule.category);
    }
  }

  if (state === 'review' && priorStrikes >= 50) {
    const spamScore = scores.spam_scam || 0;
    if (spamScore > 0.60) {
      state = 'blocked';
      reasons.push(`Elevated to blocked due to high prior strikes (${priorStrikes}) combined with spam score`);
      totalStrikePoints = Math.max(totalStrikePoints, 15);
    }
  }

  if (state === 'blocked' && totalStrikePoints >= 100) {
    accountAction = 'locked';
  } else if (state === 'blocked' && priorStrikes + totalStrikePoints >= 100) {
    accountAction = 'locked';
  } else if (state === 'blocked' && priorStrikes + totalStrikePoints >= 50 && accountAction === 'none') {
    accountAction = 'limited';
  }

  if (confidence < 0.15 && state === 'allow') {
    state = 'review';
    reasons.push(`Low confidence (${confidence.toFixed(2)}), sent to manual review`);
  }

  const uniqueLabels = Array.from(new Set(labels));

  return {
    state,
    reasons,
    labels: uniqueLabels,
    strikePoints: state === 'blocked' ? totalStrikePoints : 0,
    accountAction: state === 'blocked' ? accountAction : 'none',
    topCategory,
    topScore,
  };
}
