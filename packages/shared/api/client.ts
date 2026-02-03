import type {
  User,
  Venue,
  Story,
  Message,
  Match,
  Reservation,
  ServiceRequest,
  OrderTicket,
  CheckIn,
  Notification,
  PublicProfile,
  DatingCandidate,
  Conversation,
  ApiResponse,
  PaginatedResponse,
  ErrorResponse,
} from '../types';

export interface ApiClientConfig {
  baseUrl: string;
  authMode?: 'cookie' | 'bearer';
  getToken?: () => string | null;
  onUnauthorized?: () => void;
}

export class ApiClient {
  private baseUrl: string;
  private authMode: 'cookie' | 'bearer';
  private getToken?: () => string | null;
  private onUnauthorized?: () => void;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.authMode = config.authMode || 'cookie';
    this.getToken = config.getToken;
    this.onUnauthorized = config.onUnauthorized;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };

    if (this.authMode === 'bearer' && this.getToken) {
      const token = this.getToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const options: RequestInit = {
      method,
      headers,
      credentials: this.authMode === 'cookie' ? 'include' : 'omit',
    };

    if (body && method !== 'GET' && method !== 'HEAD') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (response.status === 401 && this.onUnauthorized) {
      this.onUnauthorized();
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({})) as Record<string, unknown>;
      throw new ApiError(
        response.status,
        (errorData.message as string) || response.statusText,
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

  async login(username: string, password: string): Promise<{ user: User }> {
    return this.post('/api/login', { username, password });
  }

  async register(username: string, email: string, password: string): Promise<{ user: User }> {
    return this.post('/api/register', { username, email, password });
  }

  async logout(): Promise<void> {
    return this.post('/api/logout');
  }

  async getCurrentUser(): Promise<User | null> {
    try {
      return await this.get<User>('/api/user');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return null;
      }
      throw error;
    }
  }

  async updateProfile(profile: Partial<User>): Promise<User> {
    return this.put('/api/user/profile', profile);
  }

  async updatePrivacy(privacy: { profileVisibility?: string; ghostMode?: boolean }): Promise<User> {
    return this.put('/api/user/privacy', privacy);
  }

  async getPublicProfile(userId: number): Promise<PublicProfile> {
    return this.get(`/api/users/${userId}/public-profile`);
  }

  async getVenues(): Promise<Venue[]> {
    return this.get('/api/venues');
  }

  async getVenue(id: number): Promise<Venue> {
    return this.get(`/api/venues/${id}`);
  }

  async checkIn(venueId: number, status: string, tag?: string, mode?: string): Promise<CheckIn> {
    return this.post('/api/checkin', { venueId, status, tag, mode });
  }

  async checkOut(): Promise<void> {
    return this.post('/api/checkout');
  }

  async checkInWithCode(code: string, status?: string, tag?: string, mode?: string): Promise<CheckIn> {
    return this.post('/api/checkin/code', { code, status, tag, mode });
  }

  async getVenueUsers(venueId: number): Promise<CheckIn[]> {
    return this.get(`/api/venue/${venueId}/users`);
  }

  async boostProfile(): Promise<CheckIn> {
    return this.post('/api/boost');
  }

  async getVenueMessages(venueId: number): Promise<Message[]> {
    return this.get(`/api/venue/${venueId}/messages`);
  }

  async sendVenueMessage(venueId: number, content: string): Promise<Message> {
    return this.post(`/api/venue/${venueId}/messages`, { content });
  }

  async toggleMessageReaction(venueId: number, messageId: number, emoji: string): Promise<Message> {
    return this.post(`/api/venue/${venueId}/messages/${messageId}/react`, { emoji });
  }

  async getConversations(): Promise<Conversation[]> {
    return this.get('/api/conversations');
  }

  async getDirectMessages(userId: number): Promise<Message[]> {
    return this.get(`/api/dm/${userId}`);
  }

  async sendDirectMessage(toUserId: number, content: string): Promise<Message> {
    return this.post('/api/dm', { toUserId, content });
  }

  async markMessagesAsRead(userId: number): Promise<void> {
    return this.put(`/api/dm/${userId}/read`);
  }

  async getUnreadMessageCount(): Promise<{ count: number }> {
    return this.get('/api/dm/unread-count');
  }

  async getStories(params?: { venueId?: number; userId?: number }): Promise<Story[]> {
    return this.get('/api/stories', params);
  }

  async createStory(imageUrl: string, caption?: string, venueId?: number): Promise<Story> {
    return this.post('/api/stories', { imageUrl, caption, venueId });
  }

  async deleteStory(storyId: number): Promise<void> {
    return this.delete(`/api/stories/${storyId}`);
  }

  async toggleDatingMode(): Promise<{ datingMode: boolean }> {
    return this.post('/api/dating/toggle');
  }

  async getDatingCandidates(limit?: number): Promise<DatingCandidate[]> {
    return this.get('/api/dating/candidates', limit ? { limit } : undefined);
  }

  async swipeDating(targetUserId: number, type: 'like' | 'pass' | 'superlike'): Promise<{
    success: boolean;
    isMatch: boolean;
    matchedUser?: { id: number; displayName: string; profilePictureUrl: string | null };
  }> {
    return this.post('/api/dating/like', { targetUserId, type });
  }

  async getMatches(): Promise<Match[]> {
    return this.get('/api/dating/matches');
  }

  async createReservation(
    venueId: number,
    data: { date: string; time: string; partySize: number; notes?: string }
  ): Promise<Reservation> {
    return this.post(`/api/venue/${venueId}/reservations`, data);
  }

  async getUserReservations(): Promise<Reservation[]> {
    return this.get('/api/user/reservations');
  }

  async getVenueReservations(venueId: number): Promise<Reservation[]> {
    return this.get(`/api/venue/${venueId}/reservations`);
  }

  async createServiceRequest(
    venueId: number,
    data: { type: string; tableId?: number; message?: string }
  ): Promise<ServiceRequest> {
    return this.post(`/api/venue/${venueId}/service-requests`, data);
  }

  async getVenueServiceRequests(venueId: number): Promise<ServiceRequest[]> {
    return this.get(`/api/venue/${venueId}/service-requests`);
  }

  async updateServiceRequest(
    venueId: number,
    requestId: number,
    status: string
  ): Promise<ServiceRequest> {
    return this.patch(`/api/venue/${venueId}/service-requests/${requestId}`, { status });
  }

  async createOrder(
    venueId: number,
    data: { tableId?: number; items: Array<{ name: string; qty: number; notes?: string }> }
  ): Promise<OrderTicket> {
    return this.post(`/api/venue/${venueId}/orders`, data);
  }

  async getVenueOrders(venueId: number): Promise<OrderTicket[]> {
    return this.get(`/api/venue/${venueId}/orders`);
  }

  async updateOrder(venueId: number, orderId: number, status: string): Promise<OrderTicket> {
    return this.patch(`/api/venue/${venueId}/orders/${orderId}`, { status });
  }

  async getNotifications(): Promise<Notification[]> {
    return this.get('/api/notifications');
  }

  async getUnreadNotificationCount(): Promise<{ count: number }> {
    return this.get('/api/notifications/count');
  }

  async markNotificationRead(notificationId: number): Promise<void> {
    return this.patch(`/api/notifications/${notificationId}`, { read: true });
  }

  async markAllNotificationsRead(): Promise<void> {
    return this.post('/api/notifications/mark-all-read');
  }

  async followUser(userId: number): Promise<void> {
    return this.post(`/api/user/${userId}/follow`);
  }

  async unfollowUser(userId: number): Promise<void> {
    return this.delete(`/api/user/${userId}/follow`);
  }

  async getFollowers(userId: number): Promise<User[]> {
    return this.get(`/api/user/${userId}/followers`);
  }

  async getFollowing(userId: number): Promise<User[]> {
    return this.get(`/api/user/${userId}/following`);
  }

  async blockUser(userId: number): Promise<void> {
    return this.post(`/api/user/${userId}/block`);
  }

  async unblockUser(userId: number): Promise<void> {
    return this.delete(`/api/user/${userId}/block`);
  }

  async reportUser(userId: number, reason: string): Promise<void> {
    return this.post(`/api/user/${userId}/report`, { reason });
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

  get isValidationError(): boolean {
    return this.status === 400 || this.status === 422;
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }
}

export function createApiClient(baseUrl: string, options?: Partial<ApiClientConfig>): ApiClient {
  return new ApiClient({
    baseUrl,
    ...options,
  });
}
