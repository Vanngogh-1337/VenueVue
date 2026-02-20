import { IModerationProvider, ModerationResult, emptyScores } from '../types';

export class ExternalProvider implements IModerationProvider {
  name = 'external';
  private apiUrl: string;
  private apiKey: string;

  constructor() {
    this.apiUrl = process.env.VV_MODERATION_API_URL || '';
    this.apiKey = process.env.VV_MODERATION_API_KEY || '';
  }

  isConfigured(): boolean {
    return !!(this.apiUrl && this.apiKey);
  }

  private async callApi(endpoint: string, body: Record<string, unknown>): Promise<ModerationResult> {
    if (!this.isConfigured()) {
      return { scores: emptyScores(), labels: ['provider_not_configured'], confidence: 0 };
    }

    try {
      const url = `${this.apiUrl.replace(/\/+$/, '')}/${endpoint}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });

      if (!res.ok) {
        console.error(`[Moderation:External] API returned ${res.status}: ${await res.text()}`);
        return { scores: emptyScores(), labels: ['provider_error'], confidence: 0 };
      }

      const data = await res.json() as any;

      return {
        scores: data.scores || emptyScores(),
        labels: data.labels || [],
        confidence: data.confidence ?? 0.80,
      };
    } catch (err: any) {
      console.error(`[Moderation:External] API call failed:`, err.message);
      return { scores: emptyScores(), labels: ['provider_error'], confidence: 0 };
    }
  }

  async moderateText(params: { text: string; context?: string; locale?: string }): Promise<ModerationResult> {
    return this.callApi('moderate/text', {
      text: params.text,
      context: params.context,
      locale: params.locale,
    });
  }

  async moderateImage(params: { buffer?: Buffer; url?: string; mime?: string }): Promise<ModerationResult> {
    const body: Record<string, unknown> = { mime: params.mime };
    if (params.url) body.url = params.url;
    if (params.buffer) body.data = params.buffer.toString('base64');
    return this.callApi('moderate/image', body);
  }

  async moderateVideo(params: { url?: string; buffer?: Buffer; mime?: string; durationSec?: number }): Promise<ModerationResult> {
    const body: Record<string, unknown> = {
      mime: params.mime,
      durationSec: params.durationSec,
    };
    if (params.url) body.url = params.url;
    if (params.buffer) body.data = params.buffer.toString('base64');
    return this.callApi('moderate/video', body);
  }
}
