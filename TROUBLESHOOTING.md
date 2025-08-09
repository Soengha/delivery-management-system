# 🔧 Troubleshooting Guide

## Common Issues and Solutions

### 1. "Always Loading" or "Redirecting to dashboard..." Issue

**Symptoms:**
- Page shows "Redirecting to dashboard..." indefinitely
- Loading spinner never stops
- Can't access the application after login/registration

**Root Cause:**
The JSON server (database) is not running, causing API calls to fail.

**Solution:**
1. **Start both servers properly:**
   ```bash
   npm run start:all
   ```

2. **Or start them separately:**
   ```bash
   # Terminal 1: Start JSON server
   npm run db
   
   # Terminal 2: Start Next.js app
   npm run dev
   ```

3. **Verify servers are running:**
   - JSON Server: http://localhost:3001
   - Next.js App: http://localhost:3000
   - System Status: http://localhost:3000/status

### 2. "Database server is not running" Error

**Symptoms:**
- Error message appears on login/register forms
- API calls fail with connection errors

**Solution:**
1. Check if JSON server is running on port 3001
2. Run `npm run db` to start the JSON server
3. Make sure port 3001 is not used by another application

### 3. Authentication Issues

**Symptoms:**
- Login/register forms show errors
- Can't create new users
- Existing users can't log in

**Solution:**
1. Clear browser cache and localStorage
2. Restart both servers
3. Check the system status page for connectivity issues

### 4. Port Conflicts

**Symptoms:**
- "Address already in use" errors
- Servers won't start

**Solution:**
1. Stop any existing processes on ports 3000 and 3001
2. Use different ports or kill conflicting processes
3. Restart your terminal/command prompt

## Quick Diagnostic Steps

### Step 1: Check Server Status
Visit http://localhost:3000/status to see if both servers are running.

### Step 2: Test Database Connection
Visit http://localhost:3001/users to see if the JSON server is responding.

### Step 3: Check Browser Console
Open browser developer tools (F12) and check the Console tab for error messages.

### Step 4: Verify File Structure
Make sure `db/db.json` exists and contains valid JSON data.

## Development Commands Reference

```bash
# Start both servers (recommended)
npm run start:all

# Start only database
npm run db

# Start only Next.js app
npm run dev

# Check system status
curl http://localhost:3000/api/health

# Test database
curl http://localhost:3001/users
```

## Test Accounts

**Admin:**
- Email: `admin@gmail.com`
- Password: `password`

**Driver:**
- Email: `test@gmail.com`
- Password: `password`

## File Locations

- **Database:** `db/db.json`
- **Startup Script:** `scripts/dev.js`
- **System Status:** `src/app/status/page.tsx`
- **Health Check:** `src/app/api/health/route.ts`

## Still Having Issues?

1. **Check the logs:** Look at terminal output for error messages
2. **Restart everything:** Stop all servers and restart them
3. **Clear browser data:** Clear cache, cookies, and localStorage
4. **Try a different browser:** Test in an incognito/private window
5. **Check firewall/antivirus:** Ensure they're not blocking localhost connections

## Getting Help

If you're still experiencing issues:
1. Check the system status page: http://localhost:3000/status
2. Look at browser console errors (F12 → Console)
3. Check terminal output for server errors
4. Verify both servers are running on the correct ports 