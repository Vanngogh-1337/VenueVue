import { IModerationProvider, ModerationResult, emptyScores } from '../types';

const SLUR_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\bn[i1!]gg[aer3]+s?\b/i, category: 'hate_speech', weight: 0.90 },
  { pattern: /\bf[a@]gg?[o0]t\b/i, category: 'hate_speech', weight: 0.85 },
  { pattern: /\bk[i1]ke\b/i, category: 'hate_speech', weight: 0.85 },
  { pattern: /\bsp[i1]c\b/i, category: 'hate_speech', weight: 0.75 },
  { pattern: /\bch[i1]nk\b/i, category: 'hate_speech', weight: 0.80 },
  { pattern: /\bwet\s*back\b/i, category: 'hate_speech', weight: 0.80 },
  { pattern: /\btr[a@]nn[yi1e]\b/i, category: 'hate_speech', weight: 0.80 },
  { pattern: /\bret[a@]rd(ed)?\b/i, category: 'bullying', weight: 0.60 },
];

const THREAT_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\b(i('?ll|'?m going to|will)\s+)?kill\s+(you|your|them|him|her|myself)\b/i, category: 'threats_violence', weight: 0.85 },
  { pattern: /\b(i('?ll|'?m going to|will)\s+)?murder\s+(you|your|them)\b/i, category: 'threats_violence', weight: 0.90 },
  { pattern: /\bkill\s*yourself\b/i, category: 'self_harm', weight: 0.90 },
  { pattern: /\bgo\s+die\b/i, category: 'self_harm', weight: 0.80 },
  { pattern: /\bend\s+(your|my)\s+life\b/i, category: 'self_harm', weight: 0.85 },
  { pattern: /\bshoot\s*(up|you)\b/i, category: 'threats_violence', weight: 0.85 },
  { pattern: /\bbomb\s+threat\b/i, category: 'threats_violence', weight: 0.90 },
];

const SEXUAL_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\bescort\s*(service|available|booking)\b/i, category: 'sexual_solicitation', weight: 0.80 },
  { pattern: /\b(looking\s+for|want)\s+sugar\s*(daddy|mama|baby)\b/i, category: 'sexual_solicitation', weight: 0.75 },
  { pattern: /\b(sex|hookup|fwb)\s*(for|4)\s*(cash|money|pay)\b/i, category: 'sexual_solicitation', weight: 0.85 },
  { pattern: /\bonlyfans\.com\b/i, category: 'sexual_solicitation', weight: 0.70 },
  { pattern: /\bnudes?\s*(for|4)\s*(sale|trade|free)\b/i, category: 'sexual_solicitation', weight: 0.80 },
];

const SPAM_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\b(click|visit|check)\s+(here|this|out|my)\b.*\b(link|url|website|site)\b/i, category: 'spam_scam', weight: 0.65 },
  { pattern: /\b(earn|make|win)\s+\$?\d+.*\b(easy|fast|quick|free)\b/i, category: 'spam_scam', weight: 0.75 },
  { pattern: /\b(free|cheap)\s+(iphone|crypto|bitcoin|money)\b/i, category: 'spam_scam', weight: 0.70 },
  { pattern: /\b(dm|message)\s+me\s+(for|4)\s+(deals|prices|services)\b/i, category: 'spam_scam', weight: 0.60 },
  { pattern: /\b(telegram|whatsapp|signal)\s*:?\s*\+?\d/i, category: 'spam_scam', weight: 0.55 },
];

const EXTREMISM_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\bsieg\s+heil\b/i, category: 'extremism', weight: 0.95 },
  { pattern: /\bheil\s+hitler\b/i, category: 'extremism', weight: 0.95 },
  { pattern: /\b14\s*88\b/, category: 'extremism', weight: 0.70 },
  { pattern: /\bjihad\s+(against|kill|bomb)\b/i, category: 'extremism', weight: 0.85 },
];

const DRUGS_PATTERNS: Array<{ pattern: RegExp; category: string; weight: number }> = [
  { pattern: /\b(selling|buy|get)\s+(weed|meth|heroin|coke|cocaine|pills|molly|ecstasy|xanax)\b/i, category: 'drugs_weapons', weight: 0.80 },
  { pattern: /\b(buy|sell)\s+(guns?|firearms?|ammo|ammunition)\b/i, category: 'drugs_weapons', weight: 0.80 },
];

const ALL_PATTERNS = [
  ...SLUR_PATTERNS,
  ...THREAT_PATTERNS,
  ...SEXUAL_PATTERNS,
  ...SPAM_PATTERNS,
  ...EXTREMISM_PATTERNS,
  ...DRUGS_PATTERNS,
];

export class LiteHeuristicProvider implements IModerationProvider {
  name = 'liteheuristic';

  async moderateText(params: { text: string; context?: string; locale?: string }): Promise<ModerationResult> {
    const scores = emptyScores();
    const labels: string[] = [];
    const text = params.text;

    for (const rule of ALL_PATTERNS) {
      if (rule.pattern.test(text)) {
        const category = rule.category as keyof typeof scores;
        scores[category] = Math.max(scores[category] || 0, rule.weight);
        if (!labels.includes(rule.category)) {
          labels.push(rule.category);
        }
      }
    }

    const capsRatio = text.length > 10 ? (text.replace(/[^A-Z]/g, '').length / text.length) : 0;
    if (capsRatio > 0.7) {
      scores.bullying = Math.max(scores.bullying, 0.30);
    }

    const repeatedChars = /(.)\1{4,}/g;
    if (repeatedChars.test(text)) {
      scores.spam_scam = Math.max(scores.spam_scam, 0.25);
    }

    if (labels.length === 0) {
      labels.push('safe');
    }

    const maxScore = Math.max(...Object.values(scores));
    return {
      scores,
      labels,
      confidence: maxScore > 0.5 ? 0.70 : 0.85,
    };
  }

  async moderateImage(_params: { buffer?: Buffer; url?: string; mime?: string }): Promise<ModerationResult> {
    return {
      scores: emptyScores(),
      labels: ['unscanned'],
      confidence: 0.10,
    };
  }

  async moderateVideo(_params: { url?: string; buffer?: Buffer; mime?: string; durationSec?: number }): Promise<ModerationResult> {
    return {
      scores: emptyScores(),
      labels: ['unscanned'],
      confidence: 0.10,
    };
  }
}
