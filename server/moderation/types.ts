export interface ModerationScores {
  csam: number;
  nudity: number;
  sexual_solicitation: number;
  hate_speech: number;
  threats_violence: number;
  self_harm: number;
  extremism: number;
  drugs_weapons: number;
  spam_scam: number;
  bullying: number;
  adult_content: number;
  sensitive_content: number;
  [key: string]: number;
}

export interface ModerationResult {
  scores: ModerationScores;
  labels: string[];
  confidence: number;
}

export interface ModerationDecision {
  state: 'pending' | 'allow' | 'review' | 'blocked';
  reasons: string[];
  labels: string[];
  strikePoints: number;
  accountAction: 'none' | 'limited' | 'locked';
  topCategory: string | null;
  topScore: number;
}

export interface IModerationProvider {
  name: string;
  moderateText(params: { text: string; context?: string; locale?: string }): Promise<ModerationResult>;
  moderateImage(params: { buffer?: Buffer; url?: string; mime?: string }): Promise<ModerationResult>;
  moderateVideo(params: { url?: string; buffer?: Buffer; mime?: string; durationSec?: number }): Promise<ModerationResult>;
}

export function emptyScores(): ModerationScores {
  return {
    csam: 0,
    nudity: 0,
    sexual_solicitation: 0,
    hate_speech: 0,
    threats_violence: 0,
    self_harm: 0,
    extremism: 0,
    drugs_weapons: 0,
    spam_scam: 0,
    bullying: 0,
    adult_content: 0,
    sensitive_content: 0,
  };
}
