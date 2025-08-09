'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/axios';
import { useToast } from '@/components/ToastContainer';
import { toastMessages } from '@/lib/toastUtils';

interface HealthStatus {
  status: string;
  timestamp: string;
  database: string;
  environment: string;
  error?: string;
}

interface SystemStats {
  totalUsers: number;
  totalOrders: number;
  totalDeliveries: number;
  activeDrivers: number;
  pendingOrders: number;
  completedDeliveries: number;
}

interface StatItem {
  name: string;
  value: number;
  color: string;
}

interface ServiceStatus {
  name: string;
  url: string;
  status: 'online' | 'offline' | 'checking';
  responseTime?: number;
  error?: string;
}

type SortOption = 'name' | 'status' | 'responseTime' | 'value' | 'none';
type SortOrder = 'asc' | 'desc';

export default function StatusPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [services, setServices] = useState<ServiceStatus[]>([
    {
      name: 'Next.js App Server',
      url: 'http://localhost:3000',
      status: 'checking'
    },
    {
      name: 'JSON Database Server',
      url: 'http://localhost:3001',
      status: 'checking'
    },
    {
      name: 'Authentication API',
      url: 'http://localhost:3000/api/auth/me',
      status: 'checking'
    }
  ]);

  const [overallStatus, setOverallStatus] = useState<'healthy' | 'degraded' | 'down'>('down');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('value');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const { showToast } = useToast();

  const checkHealth = async () => {
    try {
      const response = await api.get('/api/health');
      setHealth(response.data);
      return response.data;
    } catch (error) {
      const errorData = {
        status: 'error',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        environment: 'development',
        error: error instanceof Error ? error.message : 'Failed to check health',
      };
      setHealth(errorData);
      return errorData;
    }
  };

  const fetchSystemStats = async () => {
    try {
      const [usersResponse, ordersResponse, deliveriesResponse] = await Promise.all([
        api.get('/api/drivers'),
        api.get('/api/orders'),
        api.get('/api/deliveries'),
      ]);

      const users = usersResponse.data || [];
      const orders = ordersResponse.data || [];
      const deliveries = deliveriesResponse.data || [];

      const stats: SystemStats = {
        totalUsers: users.length,
        totalOrders: orders.length,
        totalDeliveries: deliveries.length,
        activeDrivers: users.filter((user: { role: string; isAvailable?: boolean }) => user.role === 'driver' && user.isAvailable).length,
        pendingOrders: orders.filter((order: { status: string }) => order.status === 'pending').length,
        completedDeliveries: deliveries.filter((delivery: { status: string }) => delivery.status === 'delivered').length,
      };

      setStats(stats);
      return stats;
    } catch (error) {
      console.error('Failed to fetch system stats:', error);
      return null;
    }
  };

  const checkService = async (service: ServiceStatus): Promise<ServiceStatus> => {
    const startTime = Date.now();
    
    try {
      if (service.name === 'Next.js App Server') {
        // Check if the app is responding
        const response = await fetch(service.url, { 
          method: 'GET',
          mode: 'no-cors' // This will work for same-origin requests
        });
        return {
          ...service,
          status: 'online',
          responseTime: Date.now() - startTime
        };
      } else if (service.name === 'JSON Database Server') {
        // Check JSON server
        const response = await fetch(`${service.url}/users`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
          return {
            ...service,
            status: 'online',
            responseTime: Date.now() - startTime
          };
        } else {
          return {
            ...service,
            status: 'offline',
            error: `HTTP ${response.status}: ${response.statusText}`
          };
        }
      } else if (service.name === 'Authentication API') {
        // Check auth API (will fail without token, but we can check if it's reachable)
        const response = await fetch(service.url, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        
        // Auth API should return 401 without token, which means it's working
        if (response.status === 401) {
          return {
            ...service,
            status: 'online',
            responseTime: Date.now() - startTime
          };
        } else {
          return {
            ...service,
            status: 'offline',
            error: `Unexpected response: ${response.status}`
          };
        }
      }
      
      return service;
    } catch (error) {
      return {
        ...service,
        status: 'offline',
        error: error instanceof Error ? error.message : 'Connection failed'
      };
    }
  };

  const checkAllServices = async () => {
    setServices(prev => prev.map(service => ({ ...service, status: 'checking' as const })));
    
    const updatedServices = await Promise.all(
      services.map(service => checkService(service))
    );
    
    setServices(updatedServices);
    
    // Determine overall status
    const onlineServices = updatedServices.filter(s => s.status === 'online').length;
    const totalServices = updatedServices.length;
    
    if (onlineServices === totalServices) {
      setOverallStatus('healthy');
    } else if (onlineServices > 0) {
      setOverallStatus('degraded');
    } else {
      setOverallStatus('down');
    }
  };

  const refreshStatus = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        checkHealth(),
        fetchSystemStats(),
        checkAllServices(),
      ]);
      
      const toast = toastMessages.statusUpdateSuccess('System Status');
      showToast(toast.type, toast.title, toast.message);
    } catch (error) {
      const toast = toastMessages.updateError('System Status');
      showToast(toast.type, toast.title, toast.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSort = (option: SortOption) => {
    if (sortOption === option) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortOption(option);
      setSortOrder('asc');
    }
  };

  const getSortedServices = () => {
    if (sortOption === 'none') return services;

    return [...services].sort((a, b) => {
      let aValue: string | number, bValue: string | number;

      switch (sortOption) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        case 'responseTime':
          aValue = a.responseTime || 0;
          bValue = b.responseTime || 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  };

  const getSortedStats = (): StatItem[] | null => {
    if (!stats || sortOption === 'none') {
      return stats ? [
        { name: 'Total Users', value: stats.totalUsers, color: 'blue' },
        { name: 'Active Drivers', value: stats.activeDrivers, color: 'green' },
        { name: 'Total Orders', value: stats.totalOrders, color: 'yellow' },
        { name: 'Total Deliveries', value: stats.totalDeliveries, color: 'purple' },
        { name: 'Pending Orders', value: stats.pendingOrders, color: 'orange' },
        { name: 'Completed Deliveries', value: stats.completedDeliveries, color: 'indigo' },
      ] : null;
    }

    const statsArray: StatItem[] = [
      { name: 'Total Users', value: stats.totalUsers, color: 'blue' },
      { name: 'Active Drivers', value: stats.activeDrivers, color: 'green' },
      { name: 'Total Orders', value: stats.totalOrders, color: 'yellow' },
      { name: 'Total Deliveries', value: stats.totalDeliveries, color: 'purple' },
      { name: 'Pending Orders', value: stats.pendingOrders, color: 'orange' },
      { name: 'Completed Deliveries', value: stats.completedDeliveries, color: 'indigo' },
    ];

    return statsArray.sort((a: StatItem, b: StatItem) => {
      if (sortOption === 'value') {
        return sortOrder === 'asc' ? a.value - b.value : b.value - a.value;
      }
      if (sortOption === 'name') {
        const aName = a.name.toLowerCase();
        const bName = b.name.toLowerCase();
        if (aName < bName) return sortOrder === 'asc' ? -1 : 1;
        if (aName > bName) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      }
      return 0;
    });
  };

  useEffect(() => {
    const initializeStatus = async () => {
      await Promise.all([
        checkHealth(),
        fetchSystemStats(),
        checkAllServices(),
      ]);
      setLoading(false);
    };

    initializeStatus();

    // Auto-refresh every 30 seconds
    const interval = setInterval(initializeStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ok':
      case 'online':
      case 'connected':
        return 'bg-green-100 text-green-800';
      case 'error':
      case 'offline':
      case 'disconnected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getColorClasses = (color: string) => {
    switch (color) {
      case 'blue': return 'bg-blue-50 text-blue-600';
      case 'green': return 'bg-green-50 text-green-600';
      case 'yellow': return 'bg-yellow-50 text-yellow-600';
      case 'purple': return 'bg-purple-50 text-purple-600';
      case 'orange': return 'bg-orange-50 text-orange-600';
      case 'indigo': return 'bg-indigo-50 text-indigo-600';
      default: return 'bg-gray-50 text-gray-600';
    }
  };

  const getServiceStatusColor = (status: string) => {
    switch (status) {
      case 'online': return 'text-green-600 bg-green-100';
      case 'offline': return 'text-red-600 bg-red-100';
      case 'checking': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getOverallStatusColor = () => {
    switch (overallStatus) {
      case 'healthy': return 'text-green-600 bg-green-100';
      case 'degraded': return 'text-yellow-600 bg-yellow-100';
      case 'down': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading system status...</p>
        </div>
      </div>
    );
  }

  const sortedServices = getSortedServices();
  const sortedStats = getSortedStats();

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-2xl font-bold text-gray-900">System Status</h1>
              <div className="flex items-center space-x-2">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getOverallStatusColor()}`}>
                  {overallStatus === 'healthy' && '🟢 All Systems Operational'}
                  {overallStatus === 'degraded' && '🟡 Partial Outage'}
                  {overallStatus === 'down' && '🔴 System Down'}
                </span>
                <button
                  onClick={refreshStatus}
                  disabled={refreshing}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {refreshing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      <span>Refreshing...</span>
                    </>
                  ) : (
                    <span>Refresh</span>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {sortedServices.map((service, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full ${
                        service.status === 'online' ? 'bg-green-500' :
                        service.status === 'offline' ? 'bg-red-500' :
                        'bg-yellow-500 animate-pulse'
                      }`} />
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">{service.name}</h3>
                        <p className="text-sm text-gray-500">{service.url}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      {service.responseTime && (
                        <span className="text-sm text-gray-500">
                          {service.responseTime}ms
                        </span>
                      )}
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getServiceStatusColor(service.status)}`}>
                        {service.status === 'online' && '🟢 Online'}
                        {service.status === 'offline' && '🔴 Offline'}
                        {service.status === 'checking' && '🟡 Checking...'}
                      </span>
                    </div>
                  </div>
                  {service.error && (
                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                      Error: {service.error}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="text-lg font-medium text-blue-900 mb-2">Troubleshooting</h3>
              <div className="text-sm text-blue-800 space-y-2">
                <p><strong>If JSON Database Server is offline:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Run <code className="bg-blue-100 px-1 rounded">npm run db</code> to start the JSON server</li>
                  <li>Make sure port 3001 is not being used by another application</li>
                </ul>
                
                <p className="mt-4"><strong>If Next.js App Server is offline:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Run <code className="bg-blue-100 px-1 rounded">npm run dev</code> to start the Next.js server</li>
                  <li>Make sure port 3000 is not being used by another application</li>
                </ul>
                
                <p className="mt-4"><strong>To start both servers at once:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Run <code className="bg-blue-100 px-1 rounded">npm run start:all</code></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 