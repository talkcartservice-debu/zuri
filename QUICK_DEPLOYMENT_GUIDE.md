# Quick Deployment Guide - Expo Dev Client

## Prerequisites
- Node.js v20+
- MongoDB running on localhost:27017
- Android/iOS device or emulator
- Expo CLI installed

---

## Quick Start

### 1️⃣ Start Backend
```bash
cd backend
npm start
```
**Expected Output**:
```
HTTP Server running on http://0.0.0.0:9000
MongoDB Connected: localhost
```

### 2️⃣ Build Development Build (Android)
```bash
cd frontend
npm install  # If needed
npm run android:dev
```

**Expected Output**:
- App builds and opens in emulator
- Login screen appears
- No Expo Go errors

### 3️⃣ Build Development Build (iOS)
```bash
cd frontend
npm run ios:dev
```

---

## Verify Everything Works

### Test 1: Check Backend Health
```bash
node test_connectivity.js
```
**Expected**: All 5 tests pass ✓

### Test 2: Full Integration Test
```bash
node test_full_integration.js
```
**Expected**: REST API and authentication working

### Test 3: Manual App Testing
1. Open app in emulator
2. Register new user
3. Verify you see home screen
4. Open chat screen
5. Send message to another user

---

## Troubleshooting

### App Won't Build
```bash
# Clear cache and rebuild
cd frontend
npx expo prebuild --clean
npm run android:dev
```

### Can't Connect to Backend
- Check backend is running on port 9000
- Verify IP: Frontend uses 192.168.1.2:9000 for Android
- Update IP in `frontend/config/config.js` if needed
- Try: `ping 192.168.1.2` from Android emulator terminal

### "expo-dev-client not installed" Error
```bash
# The development build must be installed on device
# This is different from Expo Go
# Solution: Run the build command again
npm run android:dev  # or ios:dev
```

### Dependencies Not Installing
```bash
# Clear node_modules and reinstall
rm -r node_modules package-lock.json  # or use Windows equivalents
npm install
```

---

## File Structure
```
date app/
├── backend/           # Node.js server
│   ├── index.js       # Main entry point
│   ├── config/        # Configuration
│   ├── utils/         # Utilities
│   ├── db/            # Database setup
│   └── package.json   # Backend dependencies
├── frontend/          # React Native app
│   ├── App.js         # Main app component
│   ├── AuthContext.js # Authentication state
│   ├── SocketContext.js # WebSocket state
│   ├── screens/       # Screen components
│   ├── utils/         # Utilities
│   ├── config/        # Configuration
│   ├── app.json       # Expo config
│   └── package.json   # Frontend dependencies
├── package.json       # Root package
└── Documentation files
```

---

## Key Configurations

### Frontend Backend URL (Android)
**File**: `frontend/config/config.js`
```javascript
const getBackendURL = () => {
  if (Platform.OS === 'android') {
    return 'http://192.168.1.2:9000';  // Change this IP if needed
  }
  return 'http://localhost:9000';
};
```

### WebSocket Configuration
**File**: `frontend/SocketContext.js`
- Automatic reconnection enabled
- JWT authentication on connection
- Supports websocket + polling transports

### Database
**File**: `backend/config/config.js`
```
MongoDB: localhost:27017/zuri
```

---

## API Endpoints (Quick Reference)

| Feature | Endpoint | Method |
|---------|----------|--------|
| Register | `/register` | POST |
| Login | `/login` | POST |
| User Info | `/user-info?userId=X` | GET |
| Matches | `/matches?userId=X&page=1` | GET |
| Discover | `/discover/userId` | GET |
| Messages | `/messages?userId=X&conversationId=Y` | GET |
| Send Message | `/sendMessage` | POST |
| Like Profile | `/like-profile` | POST |
| Chat | WebSocket events | - |

**Full API Reference**: See `API_ENDPOINTS.md`

---

## WebSocket Events (Quick Reference)

| Event | Direction | Purpose |
|-------|-----------|---------|
| `sendMessage` | Send | Send chat message |
| `receiveMessage` | Receive | Receive chat message |
| `typingStart` | Send | Notify user is typing |
| `userTyping` | Receive | See who's typing |
| `markAsRead` | Send | Mark message as read |
| `messageRead` | Receive | See message read status |
| `checkPresence` | Send/Receive | Check user online status |
| `userOnline` | Receive | User came online |
| `userOffline` | Receive | User went offline |

**Full WebSocket Reference**: See `WebSocket_EVENTS.md`

---

## Environment Variables

### Backend
**File**: `.env` (create if needed)
```
PORT=9000
MONGODB_URI=mongodb://localhost:27017/zuri
JWT_SECRET=zuri_default_secret_key_2024
NODE_ENV=development
```

### Frontend
**File**: `.env` (optional)
```
BASE_URL=http://192.168.1.2:9000
```

---

## Production Deployment

### Build for Distribution
```bash
# Create production build
eas build --platform android --type production
eas build --platform ios --type production

# Submit to stores
eas submit --platform android
eas submit --platform ios
```

### Setup EAS
```bash
npm install -g eas-cli
eas login
eas app:create
eas build:configure
```

---

## Documentation Files

| File | Purpose |
|------|---------|
| `API_ENDPOINTS.md` | Complete REST API reference |
| `WebSocket_EVENTS.md` | All WebSocket events documentation |
| `FINAL_DEPLOYMENT_CHECKLIST.md` | Comprehensive verification checklist |
| `CONNECTIVITY_REPORT.md` | System status and test results |

---

## Support

### Common Issues

**Issue**: App crashes on launch
- **Solution**: Check `App.js` error boundary logs in console
- **Check**: All screen imports in App.js

**Issue**: Can't send messages
- **Solution**: Verify backend is running and WebSocket connected
- **Check**: SocketContext initialization in logs

**Issue**: Login fails
- **Solution**: Verify backend /login endpoint is working
- **Test**: `curl -X POST http://localhost:9000/login -d '{"email":"test@example.com","password":"test"}'`

**Issue**: Images won't load
- **Solution**: Check Cloudinary configuration or CORS settings
- **Check**: Backend /upload endpoint logs

---

## Quick Commands

```bash
# Start everything at once
# Terminal 1: Backend
cd backend && npm start

# Terminal 2: Frontend
cd frontend && npm run android:dev  # or ios:dev

# Test connectivity
node test_connectivity.js

# Test full integration
node test_full_integration.js

# View frontend logs
cd frontend && npm run dev  # with logging

# View backend logs
cd backend && npm start  # logs to console

# Check if ports are in use
# Linux/Mac: lsof -i :9000
# Windows: netstat -ano | findstr :9000

# Kill process on port 9000
# Linux/Mac: kill -9 $(lsof -t -i:9000)
# Windows: taskkill /PID <PID> /F
```

---

## Next Steps

1. ✅ Start backend server
2. ✅ Build development app with expo-dev-client
3. ✅ Test authentication flows
4. ✅ Test messaging features
5. ✅ Test match discovery
6. ✅ Monitor console logs for errors
7. ✅ Deploy to production via EAS Build

---

**Last Updated**: 2026-02-09  
**Status**: ✅ Ready for deployment
