# API Endpoints Reference

## Base URL
```
http://localhost:9000 (Development)
```

---

## Authentication Endpoints

### Check Email Availability
```
POST /check-email
```
**Authentication**: None  
**Rate Limit**: 5 per minute per IP  
**Request Body**:
```json
{
  "email": "user@example.com"
}
```
**Response** (200 OK):
```json
{
  "available": true,
  "message": "Email is available"
}
```
**Response** (200 OK - already registered):
```json
{
  "available": false,
  "message": "Email already registered"
}
```

### Register User
```
POST /register
```
**Authentication**: None  
**Rate Limit**: 5 per minute per IP  
**Request Body**:
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "SecurePassword123!",
  "gender": "male",
  "dateOfBirth": "1990-05-15",
  "location": "New York"
}
```
**Response** (200 OK):
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Login
```
POST /login
```
**Authentication**: None  
**Rate Limit**: 5 per minute per IP  
**Request Body**:
```json
{
  "email": "john@example.com",
  "password": "SecurePassword123!"
}
```
**Response** (200 OK):
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
**Response** (401):
```json
{
  "error": "Invalid password"
}
```

---

## User Endpoints

### Get User Info
```
GET /user-info?userId={userId}
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (query, required)

**Response** (200 OK):
```json
{
  "user": {
    "userId": "uuid",
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "gender": "male",
    "dateOfBirth": "1990-05-15",
    "location": "New York",
    "imageUrls": ["url1", "url2"],
    "profileCompleteness": 85,
    "profileViews": 42,
    ...
  }
}
```

### Get User Status
```
GET /user-status?userId={userId}
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (query, required)

**Response** (200 OK):
```json
{
  "isPremium": true,
  "subscriptionType": "HingeX",
  "subscriptions": [...]
}
```

### Get User Profile Stats
```
GET /profile-stats/{userId}
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (path, required)

**Response** (200 OK):
```json
{
  "likes": 15,
  "messages": 42,
  "profileViews": 120,
  "responseRate": 85
}
```

### Update Profile
```
PUT /update-profile/{userId}
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "bio": "Looking for connection...",
  "interests": ["travel", "music"],
  "location": "New York",
  "jobTitle": "Software Engineer",
  ...
}
```
**Response** (200 OK):
```json
{
  "message": "Profile updated successfully"
}
```

### Delete Account
```
DELETE /account/{userId}
```
**Authentication**: Required (Bearer token)  
**Response** (200 OK):
```json
{
  "message": "Account deleted successfully"
}
```

---

## Discovery Endpoints

### Get Matches
```
GET /matches?userId={userId}&page=1&limit=10&sortBy=compatibility
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (query, required)
- `page` (query, optional, default: 1)
- `limit` (query, optional, default: 10)
- `sortBy` (query, optional: compatibility | recent | popular)

**Response** (200 OK):
```json
{
  "matches": [
    {
      "userId": "uuid",
      "firstName": "Jane",
      "lastName": "Smith",
      "age": 28,
      "location": "New York",
      "distance": 2.5,
      "imageUrls": ["url1"],
      "compatibilityScore": 92,
      "mutualInterests": 5
    }
  ],
  "total": 150,
  "page": 1,
  "hasMore": true
}
```

### Get Discover Profiles
```
GET /discover/{userId}
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (path, required)

**Response** (200 OK):
```json
{
  "profiles": [...]
}
```

### Update Discovery Settings
```
POST /update-discovery-settings
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "minAge": 25,
  "maxAge": 35,
  "distance": 50,
  "genders": ["female"],
  "lookingFor": "relationship"
}
```
**Response** (200 OK):
```json
{
  "message": "Discovery settings updated"
}
```

---

## Interactions Endpoints

### Like Profile
```
POST /like-profile
```
**Authentication**: Required (Bearer token)  
**Rate Limit**: 50 per hour  
**Request Body**:
```json
{
  "userId": "uuid",
  "likedUserId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "liked": true,
  "isMatch": false
}
```
**Response** (200 OK - Mutual like creates match):
```json
{
  "liked": true,
  "isMatch": true,
  "matchId": "uuid"
}
```

### Send Rose
```
POST /send-rose
```
**Authentication**: Required (Bearer token)  
**Rate Limit**: 5 per day  
**Request Body**:
```json
{
  "userId": "uuid",
  "toUserId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "sent": true,
  "notification": true
}
```

### Dislike Profile
```
POST /dislike-profile
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "dislikedUserId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "disliked": true
}
```

### Undo Like
```
POST /undo-like
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "likedUserId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "undone": true
}
```

### Get Received Likes
```
GET /received-likes/{userId}
```
**Authentication**: Required (Bearer token)  
**Response** (200 OK):
```json
{
  "likes": [
    {
      "userId": "uuid",
      "firstName": "Jane",
      "imageUrls": ["url1"]
    }
  ],
  "total": 15
}
```

---

## Messaging Endpoints

### Send Message (REST)
```
POST /sendMessage
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "senderId": "uuid",
  "receiverId": "uuid",
  "message": "Hello! How are you?",
  "messageType": "text"
}
```
**Response** (200 OK):
```json
{
  "messageId": "uuid",
  "timestamp": "2026-02-09T13:54:00Z",
  "delivered": true
}
```

### Get Messages
```
GET /messages?userId={userId}&conversationId={convId}&limit=20&offset=0
```
**Authentication**: Required (Bearer token)  
**Request Parameters**:
- `userId` (query, required)
- `conversationId` (query, required)
- `limit` (query, optional, default: 20)
- `offset` (query, optional, default: 0)

**Response** (200 OK):
```json
{
  "messages": [
    {
      "messageId": "uuid",
      "senderId": "uuid",
      "receiverId": "uuid",
      "message": "Hello!",
      "messageType": "text",
      "timestamp": "2026-02-09T13:54:00Z",
      "isRead": true,
      "reactions": [{"emoji": "❤️", "userId": "uuid"}]
    }
  ],
  "total": 45,
  "hasMore": true
}
```

### Get Conversations
```
GET /conversations/{userId}?limit=20&offset=0
```
**Authentication**: Required (Bearer token)  
**Response** (200 OK):
```json
{
  "success": true,
  "data": [
    {
      "userId": "uuid",
      "lastMessage": {...},
      "unreadCount": 3,
      "lastActive": "2026-02-09T13:54:00Z",
      "user": {
        "firstName": "Jane",
        "lastName": "Smith",
        "imageUrls": ["url1"]
      }
    }
  ],
  "total": 12,
  "hasMore": false
}
```

### Mark Message as Read
```
POST /messages/mark-read
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "messageId": "uuid",
  "userId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "marked": true
}
```

### Search Messages
```
GET /search-messages?userId={userId}&query={text}&limit=20
```
**Authentication**: Required (Bearer token)  
**Response** (200 OK):
```json
{
  "messages": [...]
}
```

### Add Reaction to Message
```
POST /messages/{messageId}/react
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "emoji": "❤️"
}
```
**Response** (200 OK):
```json
{
  "reacted": true
}
```

### Delete Message
```
DELETE /messages/{messageId}
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid"
}
```
**Response** (200 OK):
```json
{
  "deleted": true
}
```

---

## Subscription Endpoints

### Subscribe
```
POST /subscribe
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "planType": "HingeX",
  "plan": "1 month"
}
```
**Response** (200 OK):
```json
{
  "success": true,
  "subscription": {
    "plan": "1 month",
    "type": "HingeX",
    "startDate": "2026-02-09",
    "endDate": "2026-03-09"
  }
}
```

### Payment Success
```
POST /payment-success
```
**Authentication**: Required (Bearer token)  
**Request Body**:
```json
{
  "userId": "uuid",
  "paymentId": "pay_123456",
  "planType": "HingeX",
  "plan": "1 month"
}
```
**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payment processed"
}
```

---

## Image Upload

### Upload Image
```
POST /upload
```
**Authentication**: Required (Bearer token)  
**Content-Type**: multipart/form-data  
**Form Data**:
- `image` (file, required)

**Response** (200 OK):
```json
{
  "url": "https://cloudinary.com/image-url"
}
```

---

## Health Endpoints

### Health Check
```
GET /health
```
**Authentication**: None  
**Response** (200 OK):
```json
{
  "status": "OK",
  "timestamp": "2026-02-09T13:54:00.000Z",
  "uptime": 1234.5
}
```

### Ping
```
GET /ping
```
**Authentication**: None  
**Response** (200 OK):
```json
{
  "message": "pong"
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Email and password are required"
}
```

### 401 Unauthorized
```json
{
  "error": "Invalid or expired token"
}
```

### 404 Not Found
```json
{
  "error": "User not found"
}
```

### 429 Too Many Requests
```json
{
  "error": "Too many requests, please try again later."
}
```

### 500 Internal Server Error
```json
{
  "message": "Internal server error"
}
```

---

## WebSocket Events

See `WebSocket_EVENTS.md` for complete WebSocket event documentation.

