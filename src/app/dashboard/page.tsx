'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function Dashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/login');
        return;
      }

      // Set redirecting state to show loading
      setRedirecting(true);

      // Redirect based on user role with a small delay to ensure proper navigation
      setTimeout(() => {
        if (user.role === 'admin') {
          router.push('/admin/dashboard');
        } else {
          router.push('/driver/deliveries');
        }
      }, 100);
    }
  }, [user, loading, router]);

  // Show loading spinner while checking authentication
  if (loading) {
    return <LoadingSpinner />;
  }

  // If user is already authenticated, show loading while redirecting
  if (user && redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  // If no user and not loading, redirect to login
  if (!user && !loading) {
    router.push('/login');
    return <LoadingSpinner />;
  }

  return <LoadingSpinner />;
} 