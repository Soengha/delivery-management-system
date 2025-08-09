'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useState } from 'react';

export default function AuthStatus() {
  const { user, token, loading } = useAuth();
  const [tabId] = useState(() => Math.random().toString(36).substr(2, 9));

  useEffect(() => {
    // Log auth status changes for debugging
    console.log(`[Tab ${tabId}] Auth Status:`, {
      user: user ? { id: user.id, email: user.email, role: user.role } : null,
      hasToken: !!token,
      loading
    });
  }, [user, token, loading, tabId]);

  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div className="fixed top-4 left-4 bg-black bg-opacity-75 text-white p-2 rounded text-xs z-50">
      <div>Tab: {tabId}</div>
      <div>Status: {loading ? 'Loading' : user ? 'Logged In' : 'Not Logged In'}</div>
      {user && (
        <div>
          User: {user.email} ({user.role})
        </div>
      )}
    </div>
  );
} 