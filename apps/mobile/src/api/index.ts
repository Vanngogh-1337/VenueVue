import * as SecureStore from 'expo-secure-store';

/**
 * API Configuration for Expo Go Mobile App
 * 
 * Set EXPO_PUBLIC_API_URL in your .env file to point to your backend server.
 * For Expo Go on a physical device, use your computer's LAN IP or Replit URL:
 * 
 * Examples:
 *   EXPO_PUBLIC_API_URL=https://your-repl-name.replit.dev
 *   EXPO_PUBLIC_API_URL=http://192.168.1.5:5000  (for local development with LAN IP)
 * 
 * Note: localhost will not work on physical devices - use your actual server URL instead.
 */
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000';
const TOKEN_KEY = 'venuevue_auth_token';

export interface ApiClientConfig {
  baseUrl: string;
  getToken: () => Promise<string | null>;
  setToken: (token: string | null) => Promise<void>;
  onUnauthorized?: () => void;
}

class ApiClient {
  private baseUrl: string;
  private getToken: () => Promise<string | null>;
  private setToken: (token: string | null) => Promise<void>;
  private onUnauthorized?: () => void;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getToken = config.getToken;
    this.setToken = config.setToken;
    this.onUnauthorized = config.onUnauthorized;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const token = await this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const options: RequestInit = {
      method,
      headers,
    };

    if (body && method !== 'GET' && method !== 'HEAD') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (response.status === 401) {
      await this.setToken(null);
      this.onUnauthorized?.();
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(
        response.status,
        errorData.message || response.statusText,
        errorData
      );
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json() as Promise<T>;
  }

  async get<T>(endpoint: string, params?: Record<string, string | number | boolean>): Promise<T> {
    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.set(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }
    return this.request<T>('GET', url);
  }

  async post<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', endpoint, body);
  }

  async patch<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', endpoint, body);
  }

  async put<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>('PUT', endpoint, body);
  }

  async delete<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>('DELETE', endpoint, body);
  }

  async login(username: string, password: string): Promise<{ user: unknown; token?: string }> {
    const result = await this.post<{ user: unknown; token?: string }>('/api/login', { username, password });
    if (result.token) {
      await this.setToken(result.token);
    }
    return result;
  }

  async register(username: string, email: string, password: string): Promise<{ user: unknown; token?: string }> {
    const result = await this.post<{ user: unknown; token?: string }>('/api/register', { username, email, password });
    if (result.token) {
      await this.setToken(result.token);
    }
    return result;
  }

  async logout(): Promise<void> {
    await this.post('/api/logout');
    await this.setToken(null);
  }

  async getCurrentUser(): Promise<unknown | null> {
    try {
      return await this.get<unknown>('/api/user');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return null;
      }
      throw error;
    }
  }

  async getVenues(): Promise<unknown[]> {
    return this.get('/api/venues');
  }

  async getVenue(id: number): Promise<unknown> {
    return this.get(`/api/venues/${id}`);
  }

  async checkIn(venueId: number, status: string, tag?: string, mode?: string): Promise<unknown> {
    return this.post('/api/checkin', { venueId, status, tag, mode });
  }

  async checkOut(): Promise<void> {
    return this.post('/api/checkout');
  }

  async getStories(params?: { venueId?: number; userId?: number }): Promise<unknown[]> {
    return this.get('/api/stories', params);
  }

  async getConversations(): Promise<unknown[]> {
    return this.get('/api/conversations');
  }

  async getDirectMessages(userId: number): Promise<unknown[]> {
    return this.get(`/api/dm/${userId}`);
  }

  async sendDirectMessage(toUserId: number, content: string): Promise<unknown> {
    return this.post('/api/dm', { toUserId, content });
  }

  // Follow system
  async followUser(userId: number, clientRequestId?: string): Promise<unknown> {
    return this.post(`/api/follow/${userId}`, clientRequestId ? { clientRequestId } : undefined);
  }

  async unfollowUser(userId: number): Promise<unknown> {
    return this.delete(`/api/follow/${userId}`);
  }

  async getFollowStatus(userId: number): Promise<unknown> {
    return this.get(`/api/follow/status/${userId}`);
  }

  async blockUser(userId: number): Promise<unknown> {
    return this.post(`/api/follow/block/${userId}`);
  }

  // Beaconing
  async updateBeaconState(enabled: boolean, mode: string): Promise<unknown> {
    return this.put('/api/user/beacon', { enabled, mode });
  }

  async getBeaconDiscovery(params?: { mode?: string; lat?: number; lng?: number }): Promise<unknown> {
    return this.get('/api/beacon/discover', params as any);
  }

  // Presence
  async sendHeartbeat(data: { mode: string; lat?: number; lng?: number; venueId?: number }): Promise<unknown> {
    return this.put('/api/presence/heartbeat', data);
  }

  // Stories reactions
  async reactToStory(storyId: number, reaction: string): Promise<unknown> {
    return this.post(`/api/stories/${storyId}/react`, { reaction });
  }

  // Bulletin Board
  async getBulletins(region: string): Promise<unknown> {
    return this.get('/api/bulletins', { region });
  }

  // Gifts
  async sendGift(receiverId: number, giftId: number, idempotencyKey?: string): Promise<unknown> {
    return this.post('/api/gifts/send', { receiverId, giftId, idempotencyKey });
  }

  async getInventory(): Promise<unknown> {
    return this.get('/api/inventory');
  }

  // Interactions
  async sendWave(targetUserId: number, clientRequestId?: string): Promise<unknown> {
    return this.post('/api/interactions/wave', { targetUserId, clientRequestId });
  }

  // Profile
  async getUserProfile(userId: number): Promise<unknown> {
    return this.get(`/api/users/${userId}/public-profile`);
  }

  async updateProfile(data: Record<string, unknown>): Promise<unknown> {
    return this.put('/api/user/profile', data);
  }

  // Notifications
  async getNotifications(): Promise<unknown> {
    return this.get('/api/notifications');
  }

  // Store
  async getStoreItems(): Promise<unknown> {
    return this.get('/api/store/items');
  }

  // Boost
  async startBoost(clientRequestId?: string): Promise<unknown> {
    return this.post('/api/boost', clientRequestId ? { clientRequestId } : undefined);
  }

  // Wallet
  async getWallet(): Promise<unknown> {
    return this.get('/api/wallet');
  }

  // Badges
  async getBadgeCase(): Promise<unknown> {
    return this.get('/api/badges/case');
  }

  // Dating
  async sendLike(targetUserId: number): Promise<unknown> {
    return this.post('/api/dating/like', { targetUserId });
  }

  async getMatches(): Promise<unknown[]> {
    return this.get('/api/matches');
  }

  async getMatchThread(matchId: number): Promise<unknown> {
    return this.get(`/api/matches/${matchId}/thread`);
  }

  // Notification preferences
  async updateNotificationPrefs(prefs: Record<string, boolean>): Promise<unknown> {
    return this.patch('/api/user/notification-preferences', prefs);
  }

  // Venue details
  async getVenueEvents(venueId: number): Promise<unknown[]> {
    return this.get(`/api/venues/${venueId}/events`);
  }

  async getVenueCheckins(venueId: number): Promise<unknown[]> {
    return this.get(`/api/venues/${venueId}/checkins`);
  }

  // Store purchase
  async purchaseItem(productSlug: string): Promise<unknown> {
    return this.post('/api/store/purchase', { productSlug });
  }

  // Gift catalog
  async getGiftCatalog(): Promise<unknown[]> {
    return this.get('/api/gifts/catalog');
  }

  // Mark notification read
  async markNotificationRead(notificationId: number): Promise<unknown> {
    return this.patch(`/api/notifications/${notificationId}/read`);
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

async function getStoredToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

async function setStoredToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    console.warn('Failed to store token securely');
  }
}

export const api = new ApiClient({
  baseUrl: API_BASE_URL,
  getToken: getStoredToken,
  setToken: setStoredToken,
});

export default api;
