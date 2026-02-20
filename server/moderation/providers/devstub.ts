import { IModerationProvider, ModerationResult, emptyScores } from '../types';

export class DevStubProvider implements IModerationProvider {
  name = 'devstub';

  async moderateText(params: { text: string; context?: string; locale?: string }): Promise<ModerationResult> {
    const scores = emptyScores();
    const labels: string[] = [];
    const text = params.text.toLowerCase();

    if (text.includes('[mod_test_csam]')) {
      scores.csam = 0.99;
      labels.push('csam');
    }
    if (text.includes('[mod_test_nudity]')) {
      scores.nudity = 0.90;
      labels.push('nudity');
    }
    if (text.includes('[mod_test_hate]')) {
      scores.hate_speech = 0.95;
      labels.push('hate_speech');
    }
    if (text.includes('[mod_test_threat]')) {
      scores.threats_violence = 0.85;
      labels.push('threats_violence');
    }
    if (text.includes('[mod_test_selfharm]')) {
      scores.self_harm = 0.85;
      labels.push('self_harm');
    }
    if (text.includes('[mod_test_spam]')) {
      scores.spam_scam = 0.80;
      labels.push('spam_scam');
    }
    if (text.includes('[mod_test_borderline]')) {
      scores.nudity = 0.60;
      labels.push('sensitive_content');
    }
    if (text.includes('[mod_test_safe]')) {
      labels.push('safe');
    }

    const maxScore = Math.max(...Object.values(scores));
    return {
      scores,
      labels,
      confidence: maxScore > 0 ? 0.95 : 0.99,
    };
  }

  async moderateImage(params: { buffer?: Buffer; url?: string; mime?: string }): Promise<ModerationResult> {
    const scores = emptyScores();
    const labels: string[] = [];
    const path = (params.url || '').toLowerCase();

    if (path.includes('test_csam') || path.includes('mod_test_csam')) {
      scores.csam = 0.99;
      labels.push('csam');
    }
    if (path.includes('test_nsfw') || path.includes('mod_test_nudity')) {
      scores.nudity = 0.90;
      labels.push('nudity');
    }
    if (path.includes('test_hate') || path.includes('mod_test_hate')) {
      scores.hate_speech = 0.90;
      labels.push('hate_speech');
    }
    if (path.includes('test_violence') || path.includes('mod_test_violence')) {
      scores.threats_violence = 0.85;
      labels.push('threats_violence');
    }
    if (path.includes('test_borderline') || path.includes('mod_test_borderline')) {
      scores.nudity = 0.60;
      scores.sensitive_content = 0.45;
      labels.push('sensitive_content');
    }
    if (path.includes('test_safe') || path.includes('mod_test_safe')) {
      labels.push('safe');
    }

    if (labels.length === 0) {
      labels.push('safe');
    }

    const maxScore = Math.max(...Object.values(scores));
    return {
      scores,
      labels,
      confidence: maxScore > 0 ? 0.92 : 0.99,
    };
  }

  async moderateVideo(params: { url?: string; buffer?: Buffer; mime?: string; durationSec?: number }): Promise<ModerationResult> {
    return this.moderateImage({ url: params.url, buffer: params.buffer, mime: params.mime });
  }
}
