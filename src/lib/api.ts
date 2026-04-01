// API Service for Verde Hut Backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

class ApiService {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('adminToken');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('adminToken', token);
    } else {
      localStorage.removeItem('adminToken');
    }
  }

  getToken(): string | null {
    return this.token || localStorage.getItem('adminToken');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = this.getToken();

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }

      return { data: data as T, message: data.message };
    } catch (error) {
      console.error('API Error:', error);
      return { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // ==================== AUTH ====================

  async login(username: string, password: string) {
    const result = await this.request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    if (result.data) {
      this.setToken(result.data.token);
    }

    return result;
  }

  async register(username: string, password: string, role = 'admin') {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    });
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async getUsers() {
    return this.request<any[]>('/auth/users');
  }

  logout() {
    this.setToken(null);
  }

  // ==================== WEBSITE DATA ====================

  async getWebsiteData() {
    return this.request<any>('/website-data');
  }

  async updateWebsiteData(data: any) {
    return this.request('/website-data', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // ==================== TIME SLOTS ====================

  async getSlots() {
    return this.request<any[]>('/slots');
  }

  async createSlot(date: string, time: string, capacity: number) {
    return this.request('/slots', {
      method: 'POST',
      body: JSON.stringify({ date, time, capacity }),
    });
  }

  async deleteSlot(id: string) {
    return this.request(`/slots/${id}`, {
      method: 'DELETE',
    });
  }

  // ==================== RESERVATIONS ====================

  async getReservations() {
    return this.request<any[]>('/reservations');
  }

  async createReservation(data: {
    name: string;
    email: string;
    phone: string;
    slotId: string;
    guests: number;
  }) {
    return this.request('/reservations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateReservation(id: string, status: 'pending' | 'confirmed' | 'cancelled') {
    return this.request(`/reservations/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async deleteReservation(id: string) {
    return this.request(`/reservations/${id}`, {
      method: 'DELETE',
    });
  }

  // ==================== FILE UPLOAD ====================

  async uploadImage(file: File): Promise<ApiResponse<{ url: string; filename: string }>> {
    const formData = new FormData();
    formData.append('image', file);

    const token = this.getToken();
    const url = `${API_BASE_URL}/upload`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed');
      }

      return { data, message: data.message };
    } catch (error) {
      console.error('Upload Error:', error);
      return { 
        error: error instanceof Error ? error.message : 'Upload failed' 
      };
    }
  }

  // ==================== BACKUP ====================

  async createBackup() {
    return this.request<any>('/backup');
  }

  async restoreBackup(backupData: any) {
    return this.request('/backup/restore', {
      method: 'POST',
      body: JSON.stringify(backupData),
    });
  }

  // ==================== HEALTH CHECK ====================

  async healthCheck() {
    return this.request('/health');
  }
}

export const api = new ApiService();
export default api;
