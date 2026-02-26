# Zuri Dating App - Startup & Troubleshooting Guide

## Prerequisites
- **Node.js** (v18+) installed
- **MongoDB** running locally on `mongodb://localhost:27017/zuri`
- **Expo CLI** installed: `npm install -g expo-cli`
- **Android SDK** or **Xcode** for mobile builds
- **.env files** configured (created automatically - verify paths match your setup)

---

## 1. Backend Setup

### Start the Backend Server

```bash
cd backend
npm install          # Install dependencies if needed
npm start            # Runs on port 9000
```

**Expected output:**
```
HTTP Server running on http://localhost:9000
[nodemon] watching path(s): *.*
```

### Verify Backend is Running
```bash
curl http://localhost:9000/check-email -X POST -H "Content-Type: application/json" -d "{\"email\":\"test@example.com\"}"
```

---

## 2. Frontend Setup

### Install Dependencies
```bash
cd frontend
npm install
```

### Configuration Check
The `.env` file should contain:
```
BASE_URL=http://localhost:9000
WS_URL=http://localhost:4000
NODE_ENV=development
```

**Note:** For physical Android device, replace `localhost` with your machine's IP address:
```
BASE_URL=http://YOUR_IP_ADDRESS:9000
WS_URL=http://YOUR_IP_ADDRESS:4000
```

Find your IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)

---

## 3. Running on Android

### Option A: Using Expo Go (Fastest for Testing)
```bash
cd frontend
npm start
# Scan QR code with Expo Go app on your phone
```

### Option B: Development Build (Full Native Features)
```bash
cd frontend
npm run android
# Or: expo run:android
```

**If you get "problem loading project" error:**

1. **Check if Metro bundler is running properly:**
   ```bash
   npm start --clear
   ```

2. **Clear cache and rebuild:**
   ```bash
   npm start --clear
   rm -rf node_modules/.cache
   npm install
   npm start
   ```

3. **Check console logs in the app:**
   - The app should show logs prefixed with `[App]`, `[AuthContext]`, `[SocketContext]`
   - If you see errors, they will be displayed on the phone

---

## 4. Debugging Checklist

### ✅ Backend Issues
- [ ] Port 9000 is free (not in use)
- [ ] MongoDB is running
- [ ] `.env` file exists with correct credentials
- [ ] No dependency issues: `npm list`

### ✅ Frontend Issues
- [ ] `.env` file configured with correct backend URL
- [ ] Device/emulator can reach backend (check firewall)
- [ ] Metro bundler is running without errors
- [ ] Check phone logs for specific errors

### ✅ Network Connection
- [ ] Backend and frontend on same network
- [ ] Firewall allows port 9000 and 4000
- [ ] For physical device: use `ipconfig` to get machine IP

---

## 5. Common Errors & Fixes

### **"problem loading project in development build"**
**Solution:**
```bash
# In frontend directory
rm -rf .expo node_modules
npm install
npm start --clear
```

### **"EADDRINUSE: address already in use :::9000"**
**Solution:**
```bash
# Kill process on port 9000
# Windows:
netstat -ano | findstr :9000
taskkill /PID <PID> /F

# Mac/Linux:
lsof -i :9000
kill -9 <PID>
```

### **"Cannot connect to backend"**
1. Verify backend is running: `npm start` in backend directory
2. Check `.env` file BASE_URL matches backend address
3. For physical device, use IP address instead of localhost:
   ```
   BASE_URL=http://192.168.x.x:9000
   ```

### **Socket connection errors**
- App will still work without WebSocket
- Check backend is listening on port 4000
- If development, socket will attempt reconnection automatically

### **Missing screens or imports**
- All screens should log initialization
- Check if you see logs like `[App] Starting application...`
- If not, check terminal for errors

---

## 6. Viewing Logs

### Android Device Logs
```bash
# Real-time logs from Android device
adb logcat | grep -E "Zuri|[App]|ERROR"

# Or use React Native debugger
npm start
# Press 'j' to open debugger
```

### Emulator Logs
- Emulator console shows all logs automatically
- Or use: `adb logcat`

### Expected Log Output
```
[Root] App starting...
[Root] App loaded successfully
[App] Starting application...
[AuthContext] Initializing...
[AuthContext] Loading token from storage...
[AuthContext] Initialization complete
[SocketContext] Initializing socket...
[AppContent] Initialized - isLoading: false token exists: false
[Navigation] Container ready
```

---

## 7. Database Setup (MongoDB)

### Install MongoDB (if not already)
- **Windows:** Download from https://www.mongodb.com/try/download/community
- **Mac:** `brew install mongodb-community`
- **Linux:** Follow official guides

### Start MongoDB
```bash
# Windows (installed as service, usually auto-starts)
# Or manually: mongod

# Mac/Linux:
mongod
```

### Verify MongoDB is running
```bash
mongo
# Should connect successfully
# Exit with: exit()
```

---

## 8. Full Clean Startup

If everything is broken, try this complete reset:

```bash
# Stop any running processes (Ctrl+C)

# Backend
cd backend
rm -rf node_modules package-lock.json
npm install
npm start

# In another terminal:
# Frontend
cd frontend
rm -rf node_modules package-lock.json .expo
npm install
npm start
# Scan QR code or press 'a' for Android
```

---

## 9. Production Notes

Before deploying:
1. Update `.env` with production MongoDB URI
2. Use secure JWT_SECRET (not the default)
3. Configure CORS properly for production domains
4. Set NODE_ENV=production
5. Enable proper error logging
6. Consider using pm2 for process management

---

## Still Having Issues?

1. **Check all console logs** - they are prefixed with `[ComponentName]`
2. **Verify backend is running** - test with curl/Postman
3. **Check network connectivity** - ensure device can reach backend
4. **Clear all caches** - `.expo`, `node_modules`, Metro cache
5. **Rebuild from scratch** - clean install and build

Good luck! 🚀
