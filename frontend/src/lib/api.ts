// Import axios for HTTP requests
import axios from 'axios';
import { STORAGE_KEYS } from '@/lib/constants';
import API_CONFIG from './api-config';

// Base URL for API endpoints - works for both Vercel and localhost
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || API_CONFIG.getApiUrl();

// Safe JWT decoding function - returns null on error instead of throwing
export const safeDecodeJwt = (token: string | null): { valid: boolean; decoded: any; error?: string; expired?: boolean } => {
  if (!token || typeof token !== 'string') {
    return { valid: false, decoded: null, error: 'Invalid token format' };
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false, decoded: null, error: 'Invalid token structure' };
    }

    // Decode payload (base64url to utf8)
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(payload));

    // Check expiration
    if (decoded.exp && decoded.exp < Date.now() / 1000) {
      return { valid: false, decoded, error: 'Token expired', expired: true };
    }

    return { valid: true, decoded };
  } catch (error) {
    return { valid: false, decoded: null, error: 'Failed to decode token' };
  }
};

// Check if token is expired
export const isTokenExpired = (token: string | null): boolean => {
  const result = safeDecodeJwt(token);
  return !result.valid && result.expired === true;
};

// Get token expiration timestamp
export const getTokenExpiration = (token: string | null): number | null => {
  const result = safeDecodeJwt(token);
  if (result.valid && result.decoded?.exp) {
    return result.decoded.exp * 1000; // Convert to milliseconds
  }
  return null;
};

const redirectToLogin = () => {
  if (!window.location.hash.includes('/login')) {
    window.location.hash = '#/login';
  }
};

// Create axios instance with default configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Include cookies for cross-origin requests
});

const CSRF_KEY = 'csrf_token';

export const fetchCsrfToken = async (): Promise<string | null> => {
  try {
    const response = await api.get<{ csrfToken: string }>('/csrf-token');
    const token = response.data.csrfToken;
    if (token) sessionStorage.setItem(CSRF_KEY, token);
    return token;
  } catch {
    return null;
  }
};

// Request interceptor to add authentication token and log requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (token) {
      const decoded = safeDecodeJwt(token);
      if (decoded.valid) {
        config.headers['Authorization'] = `Bearer ${token}`;
      } else if (decoded.expired) {
        console.warn('Auth token expired');
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER_DATA);
        redirectToLogin();
      }
    }
    const csrf = sessionStorage.getItem(CSRF_KEY);
    if (csrf && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
      config.headers['X-CSRF-Token'] = csrf;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for handling API errors with improved error messages
api.interceptors.response.use(
  (response) => {
    const newCsrf = response.headers['x-csrf-token'];
    if (newCsrf) {
      sessionStorage.setItem(CSRF_KEY, newCsrf);
    }
    return response;
  },
  (error) => {
    // Enhanced error logging with more context
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;

      console.error(`API Error [${status}]:`, {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        message: data?.error || data?.message || 'Unknown error',
        details: data
      });

      // Provide more user-friendly error messages
      let userMessage = 'An unexpected error occurred. Please try again.';

      switch (status) {
        case 400:
          if (data?.errors) {
            // Validation errors
            userMessage = Array.isArray(data.errors)
              ? data.errors.map((e: any) => e.msg || e.message || e).join(', ')
              : data.error || data.message || 'Invalid input data';
          } else {
            userMessage = data?.error || data?.message || 'Invalid request';
          }
          break;
        case 401:
          userMessage = 'Session expired. Please log in again.';
          localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.USER_DATA);
          redirectToLogin();
          break;
        case 403:
          userMessage = data?.error || 'Access denied';
          break;
        case 404:
          userMessage = 'Resource not found';
          break;
        case 409:
          userMessage = data?.error || 'Conflict - this resource already exists';
          break;
        case 422:
          userMessage = data?.error || 'Validation failed';
          break;
        case 429:
          userMessage = 'Too many requests. Please wait a moment and try again.';
          break;
        case 500:
          userMessage = 'Server error. Please try again later or contact support if the problem persists.';
          break;
        default:
          userMessage = data?.error || data?.message || `Request failed with status ${status}`;
      }

      // Return enhanced error object
      return Promise.reject({
        ...error,
        response: {
          ...error.response,
          data: {
            ...data,
            _userMessage: userMessage
          }
        }
      });
    } else if (error.request) {
      // Request made but no response received
      console.error('API Error: No response received', {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase()
      });
      return Promise.reject({
        ...error,
        response: {
          data: {
            error: 'Network Error',
            _userMessage: 'Unable to connect to server. Please check your internet connection and try again.'
          }
        }
      });
    } else {
      // Error setting up request
      console.error('API Error:', error.message);
      return Promise.reject(error);
    }
  }
);

// TypeScript interfaces for API data structures

// Vehicle data structure
export interface Vehicle {
  id?: number; // Optional ID for new vehicles
  vehicle_type: 'car' | 'bike'; // Type of vehicle
  vehicle_number: string; // Unique vehicle registration number
  model?: string; // Vehicle model (optional)
  color?: string; // Vehicle color (optional)
  is_ev: boolean; // Electric vehicle flag
  owner_name: string; // Owner's full name
  email: string; // Owner's email address
  phone_number?: string; // Phone number (optional)
  member_id: string; // Member ID (e.g., Student/Employee ID)
  user_type?: 'regular' | 'staff'; // User type
  department?: string; // Department
  created_at?: string; // Creation timestamp (optional)
  updated_at?: string; // Update timestamp (optional)
}

// Vehicle statistics structure
export interface VehicleStats {
  total_vehicles: number; // Total number of vehicles
  total_ev: number; // Total electric vehicles
  total_cars: number; // Total cars
  total_bikes: number; // Total bikes
}

// Violation log structure
export interface ViolationLog {
  id: number;
  security_user_id: number;
  vehicle_number: string;
  owner_name: string;
  phone_number: string;
  issue_type: string;
  message_sent: string;
  image_url?: string;
  location?: string;
  status: string;
  ticket_status: 'OPENED' | 'ACKNOWLEDGED' | 'CLOSED' | 'VERIFIED';
  created_at: string;
  reported_by?: string; // Username of security guard
}

// User data structure
export interface User {
  id: number; // User ID
  username: string; // Unique username
  email: string; // User email
  role: 'user' | 'admin' | 'security' | 'superadmin'; // User role
  user_type?: 'regular' | 'staff'; // User type
  department?: string; // Department
  phone_number?: string; // Phone number (optional)
  member_id?: string; // Member ID
  profile_picture?: string; // Profile picture URL (optional)
  created_at: string; // Account creation date
  last_login?: string; // Last login timestamp (optional)
}

// Login request structure
export interface LoginRequest {
  email: string; // User's email
  password: string; // User's password
}

// Registration request structure
export interface RegisterRequest {
  username: string; // Desired username
  email: string; // User's email
  password: string; // User's password
  phoneNumber?: string; // Optional phone number
  memberId: string; // Required Member ID
  user_type?: 'regular' | 'staff'; // User type
  department?: string; // Department
  role?: 'user' | 'admin' | 'security' | 'superadmin'; // Optional role (defaults to 'user')

}

// Profile update request structure
export interface UpdateProfileRequest {
  username?: string; // Updated username
  phoneNumber?: string; // Updated phone number
  memberId?: string; // Updated Member ID
  profilePicture?: string; // Updated profile picture URL

}

// Google Registration request structure
export interface GoogleRegisterRequest {
  username: string;
  memberId: string;
  phoneNumber?: string;
  department?: string;
}

// Authentication response structure
export interface AuthResponse {
  message?: string;
  user?: User;
  token?: string;
  // For new Google users
  requiresSignup?: boolean;
  email?: string;
  name?: string;
  picture?: string;
}

// Export statistics structure
export interface ExportStats {
  totalVehicles: number; // Total vehicles exported
  evVehicles: number; // Electric vehicles count
  carVehicles: number; // Car count
  bikeVehicles: number; // Bike count
  exportDate: string; // Date of export
}

// Vehicle API functions - CRUD operations and queries for vehicles
export const vehicleApi = {
  // Register a new vehicle in the system
  register: async (vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'updated_at'>): Promise<Vehicle> => {
    const response = await api.post<Vehicle>('/vehicles', vehicleData);
    return response.data;
  },

  // Search vehicles by query string
  search: async (query: string): Promise<Vehicle[]> => {
    const response = await api.get<Vehicle[]>('/vehicles/search', {
      params: { q: query }
    });
    return response.data;
  },

  // Get all vehicles with pagination
  getAll: async (limit = 50, offset = 0): Promise<Vehicle[]> => {
    const response = await api.get<Vehicle[]>('/vehicles', {
      params: { limit, offset }
    });
    return response.data;
  },

  // Get vehicles for the current authenticated user
  getMyVehicles: async (): Promise<Vehicle[]> => {
    return vehicleApi.getAll();
  },

  // Get specific vehicle by ID
  getById: async (id: number): Promise<Vehicle> => {
    const response = await api.get<Vehicle>(`/vehicles/${id}`);
    return response.data;
  },

  // Get vehicle by number (Admin/Security only)
  getByVehicleNumber: async (vehicle_number: string): Promise<Vehicle> => {
    const response = await api.get<Vehicle>(`/vehicles/by-number/${vehicle_number}`);
    return response.data;
  },

  // Update vehicle information
  update: async (id: number, vehicleData: Partial<Vehicle>): Promise<Vehicle> => {
    const response = await api.put<Vehicle>(`/vehicles/${id}`, vehicleData);
    return response.data;
  },

  // Delete vehicle from system
  delete: async (id: number): Promise<{ message: string }> => {
    const response = await api.delete<{ message: string }>(`/vehicles/${id}`);
    return response.data;
  },

  // Get vehicle statistics and counts
  getStats: async (): Promise<VehicleStats> => {
    const response = await api.get<VehicleStats>('/vehicles/stats');
    return response.data;
  },

  // Send parking violation notification via WhatsApp (Official API)
  notifyOwner: async (data: FormData): Promise<{ success: boolean; message: string }> => {
    // We use generic 'post' here because we are sending FormData
    const response = await api.post('/vehicles/notify-owner', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Send legacy parking violation notification (email)
  notifyParking: async (vehicleId: number): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/vehicles/notify-parking', { vehicleId });
    return response.data;
  },
  
  // Get all violation logs (Admin only)
  getAllViolations: async (): Promise<ViolationLog[]> => {
    const response = await api.get<ViolationLog[]>('/vehicles/violations/all');
    return response.data;
  },

  // Update violation ticket status
  updateViolationStatus: async (id: number, status: 'OPENED' | 'ACKNOWLEDGED' | 'CLOSED' | 'VERIFIED'): Promise<{ message: string; status: string }> => {
    const response = await api.post<{ message: string; status: string }>(`/vehicles/violations/${id}/status`, { status });
    return response.data;
  },
};

// Authentication API functions - user registration, login, and profile management
export const authApi = {
  // Register a new user account
  register: async (userData: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', userData);
    return response.data;
  },

  // Authenticate user and get access token
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', credentials);
    if (response.data.token) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.data.token);
      await fetchCsrfToken();
    }
    return response.data;
  },

  refresh: async (): Promise<{ token: string; refreshToken: string }> => {
    const response = await api.post('/auth/refresh');
    if (response.data.token) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.data.token);
      await fetchCsrfToken();
    }
    return response.data;
  },

  verifyEmail: async (token: string): Promise<{ message: string }> => {
    const response = await api.post('/auth/verify-email', { token });
    return response.data;
  },

  // Get current authenticated user's profile
  getProfile: async (): Promise<{ user: User }> => {
    const response = await api.get<{ user: User }>('/auth/profile');
    return response.data;
  },

  // Update current authenticated user's profile
  updateProfile: async (profileData: UpdateProfileRequest): Promise<{ message: string; user: User }> => {
    const response = await api.put<{ message: string; user: User }>('/auth/profile', profileData);
    return response.data;
  },

  // Logout user (clears cookies on server side)
  logout: async (): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/logout');
    // Clear local storage on logout
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_DATA);
    return response.data;
  },

  // Google OAuth login
  googleLogin: async (token: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/google-login', {}, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    return response.data;
  },

  // Google OAuth Complete Registration
  googleRegister: async (token: string, data: GoogleRegisterRequest): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/google-register', data, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    return response.data;
  }
};

// Export API functions - data export functionality for vehicles and logs
export const exportApi = {
  // Export vehicle data as CSV file
  exportCSV: async (): Promise<Blob> => {
    const response = await api.get('/exports/vehicles/csv', {
      responseType: 'blob'
    });
    return response.data;
  },

  // Export vehicle data as PDF file
  exportPDF: async (): Promise<Blob> => {
    const response = await api.get('/exports/vehicles/pdf', {
      responseType: 'blob'
    });
    return response.data;
  },

  // Get statistics about exported data
  getStats: async (): Promise<ExportStats> => {
    const response = await api.get<ExportStats>('/exports/stats');
    return response.data;
  },

  exportLogs: async (period?: 'daily' | 'monthly' | 'yearly', startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (period) params.append('period', period);
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);

    const response = await api.get(`/exports/logs/csv?${params.toString()}`, {
      responseType: 'blob'
    });

    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `parking_logs_${period || 'custom'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  exportWrongParking: async (period?: 'daily' | 'monthly' | 'yearly', startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (period) params.append('period', period);
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);

    const response = await api.get(`/exports/wrong-parking/csv?${params.toString()}`, {
      responseType: 'blob'
    });

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `wrong_parking_${period || 'custom'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
};

// -- Parking Types --

export interface ParkingSession {
  id: number;
  vehicle_id: number;
  entry_time: string;
  exit_time?: string;
  fee?: number;
  status: 'active' | 'completed';
  // Joined fields from API
  vehicle_number?: string;
  owner_name?: string;
}

// -- Parking API --
export const parkingApi = {


  entry: async (vehicle_number: string): Promise<{ message: string, session: ParkingSession }> => {
    const response = await api.post('/parking/sessions/entry', { vehicle_number });
    return response.data;
  },

  exit: async (vehicle_number: string): Promise<{ message: string, fee: number, result: any }> => {
    const response = await api.post('/parking/sessions/exit', { vehicle_number });
    return response.data;
  },

  selfEntry: async (vehicle_number: string): Promise<{ message: string, session: ParkingSession }> => {
    const response = await api.post('/parking/sessions/self-entry', { vehicle_number });
    return response.data;
  },

  selfExit: async (vehicle_number: string): Promise<{ message: string, fee: number, result: any }> => {
    const response = await api.post('/parking/sessions/self-exit', { vehicle_number });
    return response.data;
  },



  getStats: async (): Promise<any> => {
    const response = await api.get('/parking/stats');
    return response.data;
  },

  getMyActiveSession: async (): Promise<ParkingSession | null> => {
    const response = await api.get<ParkingSession | null>('/parking/sessions/my-active');
    return response.data;
  }
};



// -- Analytics API --
export interface AnalyticsOverview {
  total_vehicles: number;
  total_users: number;
  active_sessions: number;
  total_slots: number;
  total_revenue: number;
  total_violations?: number;
  open_tickets?: number;
  closed_tickets?: number;
  resolution_rate?: number;
  avg_resolution_hours?: number;
  repeat_offenders?: number;
  notification_success_rate?: number;
}

export interface GrowthStat {
  month: string;
  count: number;
}

export const analyticsApi = {
  getOverview: async (): Promise<AnalyticsOverview> => {
    const response = await api.get<AnalyticsOverview>('/analytics/overview');
    return response.data;
  },
  getGrowth: async (): Promise<GrowthStat[]> => {
    const response = await api.get<GrowthStat[]>('/analytics/growth');
    return response.data;
  },
  violationsByArea: async () => (await api.get('/analytics/violations-by-area')).data,
  violationsByDepartment: async () => (await api.get('/analytics/violations-by-department')).data,
  repeatOffenders: async () => (await api.get('/analytics/repeat-offenders')).data,
  monthlyTrends: async () => (await api.get('/analytics/monthly-trends')).data,
  slaDashboard: async () => (await api.get('/analytics/sla-dashboard')).data,
};

export const userApi = {
  // Get all users (Super Admin)
  getAll: async (): Promise<User[]> => {
    const response = await api.get<User[]>('/users');
    return response.data;
  },

  // Update user role (Super Admin)
  updateRole: async (id: number, role: 'user' | 'admin' | 'security' | 'superadmin'): Promise<{ message: string }> => {
    const response = await api.put<{ message: string }>(`/users/${id}/role`, { role });
    return response.data;
  },

  // Get security members (Admin & Super Admin)
  getSecurityMembers: async (): Promise<User[]> => {
    const response = await api.get<User[]>('/users/security-members');
    return response.data;
  },
};



// -- Settings API --
export const settingsApi = {
  getAll: async (): Promise<Record<string, any>> => {
    const response = await api.get('/settings');
    return response.data;
  },
  update: async (key: string, value: any): Promise<{ message: string }> => {
    const response = await api.post('/settings', { key, value });
    return response.data;
  }
};

// -- Notification API --
export const notificationApi = {
  sendWhatsApp: async (data: {
    phoneNumber: string;
    templateName?: string;
    language?: string;
    messageBody?: string;
    components?: any[];
  }): Promise<{ success: boolean; data: any }> => {
    const response = await api.post('/notifications/whatsapp/send', data);
    return response.data;
  },

  checkConfig: async (): Promise<{ configured: boolean }> => {
    const response = await api.get('/notifications/test');
    return response.data;
  }
};

// -- Slot Management API --
export interface ParkingSlot {
  id: number;
  slot_number: string;
  zone?: string;
  is_occupied: boolean;
  assigned_to_vehicle_id?: number;
  assigned_to_user_id?: number;
  vehicle_number?: string;
  owner_name?: string;
  assigned_user?: string;
}

export interface Ticket {
  id: number;
  vehicle_id: number;
  vehicle_number: string;
  owner_name: string;
  status: string;
  issue_type?: string;
  location?: string;
  image_url?: string;
  description?: string;
  created_at: string;
  updated_at: string;
  violation_count?: number;
  sla?: { state: string; type?: string };
  repeat_offender?: boolean;
}

export interface TicketMessage {
  id: number;
  ticket_id: number;
  sender_id: number;
  sender_name?: string;
  sender_role?: string;
  message: string;
  created_at: string;
  read_at?: string;
}

export const ticketApi = {
  list: async (params?: { status?: string; limit?: number; offset?: number }): Promise<{ tickets: Ticket[] }> => {
    const response = await api.get('/tickets', { params });
    return response.data;
  },
  get: async (id: number): Promise<{ ticket: Ticket; transitions: unknown[]; responses: unknown[] }> => {
    const response = await api.get(`/tickets/${id}`);
    return response.data;
  },
  acknowledge: async (id: number, data: { response_type: string; comment?: string }) => {
    const response = await api.post(`/tickets/${id}/acknowledge`, data);
    return response.data;
  },
  updateStatus: async (id: number, status: string) => {
    const response = await api.patch(`/tickets/${id}/status`, { status });
    return response.data;
  },
  getMessages: async (id: number): Promise<{ messages: TicketMessage[] }> => {
    const response = await api.get(`/tickets/${id}/messages`);
    return response.data;
  },
  sendMessage: async (id: number, message: string) => {
    const response = await api.post(`/tickets/${id}/messages`, { message });
    return response.data;
  },
  markRead: async (id: number) => {
    const response = await api.post(`/tickets/${id}/messages/read`);
    return response.data;
  },
};

export const slotApi = {
  getAll: async (): Promise<ParkingSlot[]> => {
    const response = await api.get<ParkingSlot[]>('/slots');
    return response.data;
  },
  assign: async (slot_id: number, vehicle_id: number | null): Promise<{ message: string; success: boolean }> => {
    const response = await api.post('/slots/assign', { slot_id, vehicle_id });
    return response.data;
  }
};

// Export the configured axios instance as default
export default api;
