import axios from 'axios';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token and handle different endpoints
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    // Handle different endpoints
    // If the URL starts with /api/, it's a Next.js API route (same port)
    // If it doesn't start with /api/, it's a JSON server endpoint (port 3001)
    if (config.url && !config.url.startsWith('/api/') && !config.url.startsWith('http')) {
      // This is a JSON server endpoint, use port 3001
      config.baseURL = 'http://localhost:3001';
    } else if (config.url && config.url.startsWith('/api/')) {
      // This is a Next.js API route, use relative URL (same port as frontend)
      config.baseURL = '';
    }
    
    // Log requests in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Axios Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    }
    
    return config;
  },
  (error) => {
    console.error('[Axios Request Error]:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Handle common errors
    if (error.response?.status === 401) {
      // Unauthorized - clear auth and redirect
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
      }
    }
    
    // Log errors in development with more details
    if (process.env.NODE_ENV === 'development') {
      console.error('[Axios] Error Details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          baseURL: error.config?.baseURL,
          fullURL: `${error.config?.baseURL}${error.config?.url}`,
        }
      });
    }
    
    return Promise.reject(error);
  }
);

export default api; 