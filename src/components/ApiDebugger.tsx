'use client';

import { useState, useEffect } from 'react';

interface ApiCall {
  url: string;
  timestamp: number;
  method: string;
  status?: number;
  error?: string;
}

interface ServerStatus {
  jsonServer: boolean;
  nextServer: boolean;
  lastChecked: number;
}

export default function ApiDebugger() {
  const [apiCalls, setApiCalls] = useState<ApiCall[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    jsonServer: false,
    nextServer: false,
    lastChecked: 0,
  });

  useEffect(() => {
    // Monitor console logs for API calls
    const originalLog = console.log;
    console.log = (...args) => {
      const message = args[0];
      if (typeof message === 'string' && message.includes('[Axios Request]')) {
        const method = message.includes('GET') ? 'GET' : 
                     message.includes('POST') ? 'POST' : 
                     message.includes('PUT') ? 'PUT' : 
                     message.includes('DELETE') ? 'DELETE' : 'GET';
        const url = message.split(' ').pop() || '';
        
        setApiCalls(prev => [...prev, {
          url,
          timestamp: Date.now(),
          method
        }]);
      }
      originalLog.apply(console, args);
    };

    // Monitor console errors for API errors
    const originalError = console.error;
    console.error = (...args) => {
      const message = args[0];
      if (typeof message === 'string' && message.includes('[Axios]')) {
        // Update the last API call with error info
        setApiCalls(prev => {
          if (prev.length > 0) {
            const lastCall = prev[prev.length - 1];
            return [...prev.slice(0, -1), {
              ...lastCall,
              error: args[1] || 'Request failed'
            }];
          }
          return prev;
        });
      }
      originalError.apply(console, args);
    };

    return () => {
      console.log = originalLog;
      console.error = originalError;
    };
  }, []);

  const checkServerStatus = async () => {
    const now = Date.now();
    
    // Check JSON Server
    let jsonServerStatus = false;
    try {
      const response = await fetch('http://localhost:3001', { 
        method: 'HEAD',
        mode: 'no-cors'
      });
      jsonServerStatus = true;
    } catch (error) {
      jsonServerStatus = false;
    }

    // Check Next.js Server
    let nextServerStatus = false;
    try {
      const response = await fetch('/api/health', { 
        method: 'GET'
      });
      nextServerStatus = response.ok;
    } catch (error) {
      nextServerStatus = false;
    }

    setServerStatus({
      jsonServer: jsonServerStatus,
      nextServer: nextServerStatus,
      lastChecked: now,
    });
  };

  useEffect(() => {
    checkServerStatus();
    const interval = setInterval(checkServerStatus, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const clearCalls = () => {
    setApiCalls([]);
  };

  const getRecentCalls = () => {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    return apiCalls.filter(call => call.timestamp > oneMinuteAgo);
  };

  const recentCalls = getRecentCalls();

  if (!isVisible) {
    const hasErrors = recentCalls.some(call => call.error);
    const errorCount = recentCalls.filter(call => call.error).length;
    
    return (
      <button
        onClick={() => setIsVisible(true)}
        className={`fixed bottom-4 right-4 px-3 py-2 rounded-md text-sm z-50 ${
          hasErrors 
            ? 'bg-red-500 text-white' 
            : 'bg-green-500 text-white'
        }`}
      >
        API Debug ({recentCalls.length})
        {errorCount > 0 && ` - ${errorCount} errors`}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 bg-white border border-gray-300 rounded-lg shadow-lg p-4 max-w-md z-50">
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-gray-900">API Debug Panel</h3>
        <div className="flex space-x-2">
          <button
            onClick={checkServerStatus}
            className="text-xs bg-blue-500 text-white px-2 py-1 rounded"
          >
            Check
          </button>
          <button
            onClick={clearCalls}
            className="text-xs bg-gray-500 text-white px-2 py-1 rounded"
          >
            Clear
          </button>
          <button
            onClick={() => setIsVisible(false)}
            className="text-xs bg-red-500 text-white px-2 py-1 rounded"
          >
            Close
          </button>
        </div>
      </div>

      {/* Server Status */}
      <div className="mb-3 p-2 bg-gray-50 rounded">
        <h4 className="text-sm font-semibold mb-1">Server Status</h4>
        <div className="text-xs space-y-1">
          <div className="flex justify-between">
            <span>JSON Server (3001):</span>
            <span className={serverStatus.jsonServer ? 'text-green-600' : 'text-red-600'}>
              {serverStatus.jsonServer ? '✓ Online' : '✗ Offline'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Next.js API:</span>
            <span className={serverStatus.nextServer ? 'text-green-600' : 'text-red-600'}>
              {serverStatus.nextServer ? '✓ Online' : '✗ Offline'}
            </span>
          </div>
          <div className="text-gray-500 text-xs">
            Last checked: {new Date(serverStatus.lastChecked).toLocaleTimeString()}
          </div>
        </div>
      </div>
      
      <div className="max-h-64 overflow-y-auto space-y-2">
        <h4 className="text-sm font-semibold">Recent API Calls</h4>
        {recentCalls.length === 0 ? (
          <p className="text-sm text-gray-500">No recent API calls</p>
        ) : (
          recentCalls.map((call, index) => (
            <div key={index} className="text-xs border-b border-gray-100 pb-1">
              <div className="font-mono text-gray-700">{call.method} {call.url}</div>
              <div className="text-gray-500">
                {new Date(call.timestamp).toLocaleTimeString()}
              </div>
              {call.error && (
                <div className="text-red-500 text-xs mt-1">
                  Error: {call.error}
                </div>
              )}
            </div>
          ))
        )}
      </div>
      
      <div className="mt-3 text-xs text-gray-600">
        Total calls: {apiCalls.length} | Recent: {recentCalls.length}
      </div>

      {/* Troubleshooting Tips */}
      {!serverStatus.jsonServer && (
        <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded">
          <h4 className="text-sm font-semibold text-yellow-800">Troubleshooting</h4>
          <ul className="text-xs text-yellow-700 mt-1 space-y-1">
            <li>• JSON Server is offline. Run: <code className="bg-yellow-100 px-1 rounded">npm run db</code></li>
            <li>• Or start both servers: <code className="bg-yellow-100 px-1 rounded">npm run dev:full</code></li>
            <li>• Check if port 3001 is available</li>
          </ul>
        </div>
      )}
    </div>
  );
} 