'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, AuthResponse } from '@/types';
import api from '@/lib/axios';

interface AuthContextType {
  user: Omit<User, 'password'> | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, role: 'admin' | 'driver', phone?: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Omit<User, 'password'> | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActionRef = useRef<string>('');
  const isInitializingRef = useRef(true);

  // Validate token and get user data
  const validateToken = async (token: string): Promise<Omit<User, 'password'> | null> => {
    try {
      // Try to fetch user data using the token
      const response = await api.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data.user;
    } catch (error: unknown) {
      console.error('Token validation failed:', error);
      
      // If it's a network error (JSON server not running), don't clear auth
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = (error as { code?: string })?.code;
      
      if (errorCode === 'ECONNREFUSED' || errorMessage.includes('Network Error')) {
        console.log('JSON server not available, keeping existing auth state');
        return null; // Don't clear auth, just return null to prevent infinite loading
      }
      
      return null;
    }
  };

  // Set up session timeout
  const setupSessionTimeout = () => {
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
    }
    
    // Set timeout for 24 hours (same as JWT expiry)
    sessionTimeoutRef.current = setTimeout(() => {
      console.log('Session expired, logging out');
      logout();
    }, 24 * 60 * 60 * 1000); // 24 hours
  };

  // Reset session timeout on user activity
  const resetSessionTimeout = () => {
    if (user) {
      setupSessionTimeout();
    }
  };

  // Initialize auth state from localStorage
  const initializeAuth = async () => {
    if (typeof window === 'undefined') return;

    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      try {
        // Validate the token
        const validUser = await validateToken(storedToken);
        if (validUser) {
          setToken(storedToken);
          setUser(validUser);
          setupSessionTimeout();
          console.log('Auth initialized from localStorage');
        } else {
          // Only clear storage if it's not a network error
          // For network errors, we'll keep the stored auth and let the user try again
          const parsedUser = JSON.parse(storedUser);
          setToken(storedToken);
          setUser(parsedUser);
          setupSessionTimeout();
          console.log('Using stored auth due to network issues');
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        // Don't clear storage on network errors
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
        setupSessionTimeout();
        console.log('Using stored auth due to initialization error');
      }
    }
    
    setLoading(false);
    isInitializingRef.current = false;
  };

  // Cross-tab synchronization with action tracking
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'token' || e.key === 'user') {
        console.log('Storage change detected:', e.key, e.newValue);
        
        // Another tab changed the auth state, sync with current tab
        const newToken = localStorage.getItem('token');
        const newUser = localStorage.getItem('user');
        const lastAction = localStorage.getItem('lastAction');
        
        if (newToken && newUser) {
          const parsedUser = JSON.parse(newUser);
          setToken(newToken);
          setUser(parsedUser);
          setupSessionTimeout();
          
          console.log('Synced login from other tab:', parsedUser.email);
          
          // Trigger redirect if this is a login action and we're not already on the right page
          if (lastAction === 'login' && lastActionRef.current !== 'login') {
            lastActionRef.current = 'login';
            const targetPath = parsedUser.role === 'admin' ? '/admin/dashboard' : '/driver/deliveries';
            if (window.location.pathname !== targetPath) {
              console.log('Redirecting to:', targetPath);
              window.location.href = targetPath;
            }
          }
        } else {
          setToken(null);
          setUser(null);
          if (sessionTimeoutRef.current) {
            clearTimeout(sessionTimeoutRef.current);
          }
          
          console.log('Synced logout from other tab');
          
          // Trigger redirect if this is a logout action
          if (lastAction === 'logout' && lastActionRef.current !== 'logout') {
            lastActionRef.current = 'logout';
            if (window.location.pathname !== '/login') {
              console.log('Redirecting to login');
              window.location.href = '/login';
            }
          }
        }
      }
    };

    // Handle custom auth change events
    const handleAuthChange = (e: CustomEvent) => {
      const { token: newToken, user: newUser, action } = e.detail;
      console.log('Auth change event:', action, newUser?.email);
      
      setToken(newToken);
      setUser(newUser);
      
      if (newUser) {
        setupSessionTimeout();
        if (action === 'login' && lastActionRef.current !== 'login') {
          lastActionRef.current = 'login';
          const targetPath = newUser.role === 'admin' ? '/admin/dashboard' : '/driver/deliveries';
          if (window.location.pathname !== targetPath) {
            console.log('Redirecting to:', targetPath);
            window.location.href = targetPath;
          }
        }
      } else {
        if (sessionTimeoutRef.current) {
          clearTimeout(sessionTimeoutRef.current);
        }
        if (action === 'logout' && lastActionRef.current !== 'logout') {
          lastActionRef.current = 'logout';
          if (window.location.pathname !== '/login') {
            console.log('Redirecting to login');
            window.location.href = '/login';
          }
        }
      }
    };

    // Handle page visibility changes
    const handleVisibilityChange = () => {
      if (!document.hidden && !isInitializingRef.current) {
        // Tab became visible, refresh auth state
        const storedToken = localStorage.getItem('token');
        if (storedToken && storedToken !== token) {
          console.log('Tab became visible, refreshing auth');
          refreshAuth();
        }
      }
    };

    // Handle user activity
    const handleUserActivity = () => {
      resetSessionTimeout();
    };

    // Listen for storage changes from other tabs
    window.addEventListener('storage', handleStorageChange);
    
    // Listen for custom auth change events
    window.addEventListener('authChange', handleAuthChange as EventListener);
    
    // Listen for page visibility changes
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Listen for user activity to reset session timeout
    document.addEventListener('mousedown', handleUserActivity);
    document.addEventListener('keydown', handleUserActivity);
    document.addEventListener('scroll', handleUserActivity);
    document.addEventListener('click', handleUserActivity);

    // Initialize auth state
    initializeAuth();

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('authChange', handleAuthChange as EventListener);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('mousedown', handleUserActivity);
      document.removeEventListener('keydown', handleUserActivity);
      document.removeEventListener('scroll', handleUserActivity);
      document.removeEventListener('click', handleUserActivity);
      
      if (sessionTimeoutRef.current) {
        clearTimeout(sessionTimeoutRef.current);
      }
    };
  }, [token]);

  // Broadcast auth changes to other tabs
  const broadcastAuthChange = (newToken: string | null, newUser: Omit<User, 'password'> | null, action: string = '') => {
    if (typeof window !== 'undefined') {
      // Store the action for cross-tab synchronization
      localStorage.setItem('lastAction', action);
      
      console.log('Broadcasting auth change:', action, newUser?.email);
      
      // Dispatch a custom event to notify other tabs
      window.dispatchEvent(new CustomEvent('authChange', {
        detail: { token: newToken, user: newUser, action }
      }));
    }
  };

  const login = async (email: string, password: string) => {
    try {
      console.log('Attempting login for:', email);
      const response = await api.post('/api/auth/login', { email, password });
      const data: AuthResponse = response.data;
      
      setUser(data.user);
      setToken(data.token);
      setupSessionTimeout();
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        broadcastAuthChange(data.token, data.user, 'login');
      }
      
      console.log('Login successful for:', data.user.email);
    } catch (error: unknown) {
      console.error('Login error:', error);
      
      // Handle network errors more gracefully
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = (error as { code?: string })?.code;
      
      if (errorCode === 'ECONNREFUSED' || errorMessage.includes('Network Error')) {
        throw new Error('Database server is not running. Please start the JSON server with: npm run db');
      }
      
      throw error;
    }
  };

  const register = async (email: string, password: string, name: string, role: 'admin' | 'driver', phone?: string) => {
    try {
      console.log('Attempting registration for:', email);
      const response = await api.post('/api/auth/register', { email, password, name, role, phone });
      const data: AuthResponse = response.data;
      
      setUser(data.user);
      setToken(data.token);
      setupSessionTimeout();
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        broadcastAuthChange(data.token, data.user, 'register');
      }
      
      console.log('Registration successful for:', data.user.email);
    } catch (error: unknown) {
      console.error('Registration error:', error);
      
      // Handle network errors more gracefully
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode = (error as { code?: string })?.code;
      
      if (errorCode === 'ECONNREFUSED' || errorMessage.includes('Network Error')) {
        throw new Error('Database server is not running. Please start the JSON server with: npm run db');
      }
      
      throw error;
    }
  };

  const logout = () => {
    console.log('Logging out user:', user?.email);
    setUser(null);
    setToken(null);
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      broadcastAuthChange(null, null, 'logout');
    }
  };

  const refreshAuth = async () => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      const validUser = await validateToken(storedToken);
      if (validUser) {
        setToken(storedToken);
        setUser(validUser);
        setupSessionTimeout();
        console.log('Auth refreshed for:', validUser.email);
      } else {
        // Only logout if it's not a network error
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          setToken(storedToken);
          setUser(parsedUser);
          setupSessionTimeout();
          console.log('Using stored auth due to network issues');
        } else {
          console.log('Token validation failed, logging out');
          logout();
        }
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading, refreshAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
} 