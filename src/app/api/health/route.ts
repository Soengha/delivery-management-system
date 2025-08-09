import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

export async function GET(request: NextRequest) {
  try {
    const timestamp = new Date().toISOString();
    
    // Check JSON server connectivity
    let databaseStatus = 'connected';
    let databaseError = null;
    
    try {
      const response = await axios.get('http://localhost:3001/users', {
        timeout: 5000 // 5 second timeout
      });
      
      if (response.status === 200) {
        databaseStatus = 'connected';
      } else {
        databaseStatus = 'error';
        databaseError = `HTTP ${response.status}: ${response.statusText}`;
      }
    } catch (error: any) {
      databaseStatus = 'disconnected';
      databaseError = error.message || 'Connection failed';
    }

    const healthData = {
      status: databaseStatus === 'connected' ? 'ok' : 'error',
      timestamp,
      database: databaseStatus,
      environment: process.env.NODE_ENV || 'development',
      error: databaseError,
      services: {
        nextjs: 'running',
        jsonServer: databaseStatus,
        port: {
          nextjs: 3000,
          jsonServer: 3001
        }
      }
    };

    return NextResponse.json(healthData);
  } catch (error) {
    console.error('Health check error:', error);
    
    return NextResponse.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      database: 'unknown',
      environment: process.env.NODE_ENV || 'development',
      error: error instanceof Error ? error.message : 'Unknown error',
      services: {
        nextjs: 'running',
        jsonServer: 'unknown',
        port: {
          nextjs: 3000,
          jsonServer: 3001
        }
      }
    }, { status: 500 });
  }
} 