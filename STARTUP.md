# 🚀 Quick Start Guide

## Prerequisites
- Node.js 18+ installed
- npm or yarn package manager

## Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

## Starting the Application

### Option 1: Start Both Servers (Recommended)
```bash
npm run start:all
```

This will start both the JSON server (database) and Next.js development server simultaneously.

### Option 2: Start Servers Separately

**Terminal 1 - Start JSON Server (Database):**
```bash
npm run db
```

**Terminal 2 - Start Next.js Development Server:**
```bash
npm run dev
```

## Accessing the Application

- **Main Application:** http://localhost:3000
- **Database Admin:** http://localhost:3001
- **System Status:** http://localhost:3000/status

## Default Test Accounts

**Admin Account:**
- Email: `admin@gmail.com`
- Password: `password`

**Driver Account:**
- Email: `test@gmail.com`
- Password: `password`

## Troubleshooting

### If you see "Database server is not running" error:
1. Make sure the JSON server is running on port 3001
2. Run `npm run db` in a separate terminal
3. Check the system status at http://localhost:3000/status

### If you see infinite loading:
1. Check that both servers are running
2. Clear browser cache and localStorage
3. Check browser console for errors
4. Visit the status page to verify server connectivity

### If ports are already in use:
1. Stop any existing processes on ports 3000 and 3001
2. Or change the ports in the configuration files

## Development Commands

```bash
# Start both servers
npm run start:all

# Start only database
npm run db

# Start only Next.js app
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint
```

## File Structure

```
delivery-management-system/
├── db/
│   └── db.json          # Database file
├── src/
│   ├── app/             # Next.js pages and API routes
│   ├── components/      # React components
│   ├── contexts/        # React contexts
│   ├── lib/            # Utility functions
│   └── types/          # TypeScript types
├── scripts/
│   └── dev.js          # Development startup script
└── package.json
```

## Stopping the Application

Press `Ctrl+C` in the terminal(s) where the servers are running to stop them. 