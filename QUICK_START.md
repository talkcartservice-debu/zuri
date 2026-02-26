# Quick Start - 5 Minutes to Running Zuri

## Prerequisites Check (Do Once)
- [ ] Node.js installed: `node -v` (should be v18+)
- [ ] MongoDB running: `mongod` command or service started
- [ ] Expo CLI: `npm install -g expo-cli`
- [ ] Android SDK/Emulator or physical Android device

---

## Step 1: Backend (Terminal 1)
```bash
cd backend
npm install      # Only if dependencies missing
npm start
```

**Wait for:** `HTTP Server running on http://localhost:9000`

---

## Step 2: Frontend (Terminal 2)
```bash
cd frontend
npm install      # Only if dependencies missing
npm start
```

**Wait for:** Shows options like `expo-cli>` with options

---

## Step 3: Run on Device

### Option A: Emulator (Default)
```
Press: a
# Waits for Android emulator or lists available
```

### Option B: Expo Go App (Physical Phone)
```
Press: i (for iOS) or a (for Android)
OR
Scan QR code with phone using Expo Go app
```

---

## What You Should See

### Terminal 1 (Backend)
```
HTTP Server running on http://localhost:9000
Connecting to MongoDB...
Connected to MongoDB
```

### Terminal 2 (Frontend)
```
[Root] App starting...
[AuthContext] Initializing...
[SocketContext] Initializing socket...
[Navigation] Container ready
```

### Phone Screen
App should load and show:
- **Zuri** title
- **"Find your perfect match"** subtitle
- **Login/Register** options

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "problem loading project" | Run `npm start --clear` in frontend folder |
| Port 9000 in use | Kill process: `netstat -ano \| findstr :9000` then `taskkill /PID <ID> /F` |
| "Cannot connect to server" | Make sure backend is running (`npm start` in backend) |
| Emulator not starting | Use physical device with Expo Go app instead |
| Blank screen on phone | Check if logs show errors (should have `[Tag]` prefixes) |

---

## Common Commands

```bash
# Clear cache and restart
npm start --clear

# View device logs
adb logcat

# Kill process on port 9000
taskkill /PID 12340 /F

# Check if backend running
curl http://localhost:9000/check-email -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'
```

---

## For Physical Android Device

### If using physical device (not emulator):
1. **Find your machine IP:**
   ```bash
   ipconfig
   # Look for "IPv4 Address: 192.168.x.x"
   ```

2. **Update `frontend/.env`:**
   ```
   BASE_URL=http://192.168.x.x:9000
   WS_URL=http://192.168.x.x:4000
   ```

3. **Restart frontend:** `npm start` in frontend folder

---

## Full Checklist Before Starting

- [ ] Backend terminal window open
- [ ] Frontend terminal window open  
- [ ] MongoDB running
- [ ] `.env` files created (should be auto-created)
- [ ] No other apps using port 9000
- [ ] Emulator running OR Expo Go app on physical device
- [ ] Same network (emulator on laptop + backend on same machine = works)

---

## Still Stuck?

1. **Read STARTUP_GUIDE.md** - Detailed troubleshooting
2. **Read FIXES_APPLIED.md** - What was fixed and why
3. **Check console logs** - Look for `[Tag]` prefixed messages
4. **Check phone screen** - Error messages show there now
5. **Test backend separately:**
   ```bash
   curl http://localhost:9000/check-email -X POST \
     -H "Content-Type: application/json" \
     -d '{"email":"test@example.com"}'
   ```

---

## Quick Feature Test

Once app is running:

1. **Register a new account**
   - Use email: `user@example.com`
   - Password: `Password123` (must have uppercase, lowercase, number)
   - Age: Must be 18+ (YYYY-MM-DD format)

2. **Login**
   - Use same email and password

3. **View Profiles**
   - Should see matching profiles with cards
   - Like/dislike profiles

4. **Chat**
   - If backend socket connected, chat works in real-time
   - If socket not connected, app still works (just no real-time messages)

---

## Performance Tips

- **First run takes longer** - Metro bundler compiling React Native code (2-3 minutes)
- **Subsequent runs faster** - Changes auto-reload (if hot reload enabled)
- **Clear cache if having issues** - `npm start --clear`
- **Emulator slower than phone** - Use physical device if slow

---

## Backend-Only Test (No Frontend)

Test if backend alone works:
```bash
cd backend
npm start

# In another terminal:
curl http://localhost:9000/check-email -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'

# Should return: {"available":true}
```

If this works, backend is fine. If not, check:
1. Port 9000 free
2. MongoDB running
3. No permission issues
4. Node.js version ok

---

That's it! 🚀 Your app should be running now.
