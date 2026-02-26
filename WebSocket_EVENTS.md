# WebSocket Events Reference

## Overview

WebSocket events are handled through Socket.io with JWT authentication. All events require a valid JWT token passed in the query parameter.

**Base URL**: `http://192.168.1.2:9000` (Android) or `http://localhost:9000` (Other platforms)

---

## Connection Setup

### Client Connection
```javascript
import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const token = await AsyncStorage.getItem('token');
const socket = io('http://192.168.1.2:9000', {
  query: { token },
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 10,
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('disconnect', () => {
  console.log('Disconnected from server');
});
```

### Authentication
- All WebSocket connections require JWT token in query string
- Token is validated on the server before accepting messages
- Invalid/expired tokens result in disconnection

---

## Message Events

### Send Message (Client → Server)
```javascript
socket.emit('sendMessage', {
  senderId: 'uuid',
  receiverId: 'uuid',
  message: 'Hello!',
  messageType: 'text',  // 'text', 'image', 'voice', etc.
  mediaUrl: null,       // URL to media if messageType is media
  replyTo: null         // messageId to reply to (optional)
});
```

**Parameters**:
- `senderId` (string, required): ID of message sender
- `receiverId` (string, required): ID of message recipient
- `message` (string, required): Message content
- `messageType` (string, required): Type of message
- `mediaUrl` (string, optional): URL to attached media
- `replyTo` (string, optional): ID of message being replied to

### Receive Message (Server → Client)
```javascript
socket.on('receiveMessage', (data) => {
  console.log('New message:', {
    messageId: data.messageId,
    senderId: data.senderId,
    message: data.message,
    timestamp: data.timestamp,
    reactions: data.reactions
  });
});
```

**Parameters**:
- `messageId` (string): Unique message ID
- `senderId` (string): Sender's user ID
- `message` (string): Message content
- `messageType` (string): Type of message
- `timestamp` (ISO string): When message was sent
- `reactions` (array): Message reactions

### Message Sent Acknowledgment (Server → Client)
```javascript
socket.on('messageSent', (data) => {
  console.log('Message delivered:', data.messageId);
});
```

**Parameters**:
- `messageId` (string): ID of sent message
- `timestamp` (ISO string): Server timestamp
- `delivered` (boolean): Delivery status

---

## Read Status Events

### Mark Message as Read (Client → Server)
```javascript
socket.emit('markAsRead', {
  messageId: 'uuid',
  userId: 'uuid'
});
```

**Parameters**:
- `messageId` (string, required): ID of message being read
- `userId` (string, required): ID of user reading message

### Message Read Notification (Server → Client)
```javascript
socket.on('messageRead', (data) => {
  console.log('Message read by:', data.userId);
});
```

**Parameters**:
- `messageId` (string): ID of message that was read
- `userId` (string): ID of user who read it
- `timestamp` (ISO string): When it was read

---

## Typing Indicator Events

### Start Typing (Client → Server)
```javascript
socket.emit('typingStart', {
  chatId: 'uuid',
  userId: 'uuid'
});
```

**Parameters**:
- `chatId` (string, required): Chat room ID
- `userId` (string, required): ID of user typing

### Stop Typing (Client → Server)
```javascript
socket.emit('typingStop', {
  chatId: 'uuid',
  userId: 'uuid'
});
```

**Parameters**:
- `chatId` (string, required): Chat room ID
- `userId` (string, required): ID of user stopping typing

### User Typing Notification (Server → Client)
```javascript
socket.on('userTyping', (data) => {
  console.log('User is typing:', {
    userId: data.userId,
    chatId: data.chatId
  });
});
```

**Parameters**:
- `userId` (string): ID of user typing
- `chatId` (string): Chat room ID
- `timestamp` (ISO string): When typing started

### User Stopped Typing (Server → Client)
```javascript
socket.on('userStoppedTyping', (data) => {
  console.log('User stopped typing:', data.userId);
});
```

**Parameters**:
- `userId` (string): ID of user who stopped typing
- `chatId` (string): Chat room ID

---

## Reaction Events

### Add Reaction (Client → Server)
```javascript
socket.emit('addReaction', {
  messageId: 'uuid',
  userId: 'uuid',
  emoji: '❤️'
});
```

**Parameters**:
- `messageId` (string, required): ID of message
- `userId` (string, required): ID of user reacting
- `emoji` (string, required): Emoji to add (1 character)

### Reaction Added Notification (Server → Client)
```javascript
socket.on('reactionAdded', (data) => {
  console.log('Reaction added:', {
    messageId: data.messageId,
    emoji: data.emoji,
    userId: data.userId
  });
});
```

**Parameters**:
- `messageId` (string): ID of reacted message
- `emoji` (string): Emoji that was added
- `userId` (string): ID of user who reacted

---

## Message Deletion Events

### Delete Message (Client → Server)
```javascript
socket.emit('deleteMessage', {
  messageId: 'uuid',
  userId: 'uuid'
});
```

**Parameters**:
- `messageId` (string, required): ID of message to delete
- `userId` (string, required): ID of user deleting (must be sender)

### Message Deleted Notification (Server → Client)
```javascript
socket.on('messageDeleted', (data) => {
  console.log('Message deleted:', data.messageId);
});
```

**Parameters**:
- `messageId` (string): ID of deleted message
- `timestamp` (ISO string): When it was deleted

---

## Presence Events

### Check Single User Presence (Client → Server)
```javascript
socket.emit('checkPresence', {
  targetUserId: 'uuid'
});
```

**Parameters**:
- `targetUserId` (string, required): ID of user to check

### Check Multiple Users Presence (Client → Server)
```javascript
socket.emit('checkPresenceBatch', {
  userIds: ['uuid1', 'uuid2', 'uuid3']
});
```

**Parameters**:
- `userIds` (array, required): Array of user IDs to check

### User Online (Server → Client)
```javascript
socket.on('userOnline', (data) => {
  console.log('User came online:', {
    userId: data.userId,
    status: 'online',
    timestamp: data.timestamp
  });
});
```

**Parameters**:
- `userId` (string): ID of user who came online
- `status` (string): 'online'
- `timestamp` (ISO string): When they came online

### User Offline (Server → Client)
```javascript
socket.on('userOffline', (data) => {
  console.log('User went offline:', {
    userId: data.userId,
    lastSeen: data.lastSeen
  });
});
```

**Parameters**:
- `userId` (string): ID of user who went offline
- `status` (string): 'offline'
- `lastSeen` (ISO string): Last activity timestamp

---

## Chat Management Events

### Join Chat (Client → Server)
```javascript
socket.emit('joinChat', {
  chatId: 'uuid'
});
```

**Parameters**:
- `chatId` (string, required): Chat room to join

### Leave Chat (Client → Server)
```javascript
socket.emit('leaveChat', {
  chatId: 'uuid'
});
```

**Parameters**:
- `chatId` (string, required): Chat room to leave

---

## Error Handling

### Message Error (Server → Client)
```javascript
socket.on('messageError', (data) => {
  console.error('Message error:', {
    code: data.code,
    message: data.message,
    messageId: data.messageId
  });
});
```

**Parameters**:
- `code` (string): Error code
- `message` (string): Error description
- `messageId` (string, optional): Related message ID

### Rate Limit Error (Server → Client)
```javascript
socket.on('rateLimitError', (data) => {
  console.warn('Rate limit exceeded:', {
    limit: data.limit,
    remaining: data.remaining,
    resetTime: data.resetTime
  });
});
```

**Parameters**:
- `limit` (number): Max requests per window
- `remaining` (number): Remaining requests
- `resetTime` (ISO string): When limit resets

---

## Connection Events

### Connect
```javascript
socket.on('connect', () => {
  console.log('Successfully connected to server');
});
```

### Disconnect
```javascript
socket.on('disconnect', () => {
  console.log('Disconnected from server');
});
```

### Connect Error
```javascript
socket.on('connect_error', (error) => {
  console.error('Connection error:', error.message);
});
```

### Reconnect Attempt
```javascript
socket.on('reconnect_attempt', () => {
  console.log('Attempting to reconnect...');
});
```

---

## Best Practices

1. **Always Include Token**
   - Never connect without a valid JWT token
   - Refresh token before expiry if needed

2. **Handle Disconnections**
   - Implement reconnection logic with exponential backoff
   - Notify user when connection is lost

3. **Validate Events**
   - Always validate incoming event data
   - Check required fields before processing

4. **Error Handling**
   - Listen for error events
   - Provide user feedback on failures
   - Log errors for debugging

5. **Clean Up**
   - Disconnect socket when component unmounts
   - Leave chat rooms when navigating away
   - Remove event listeners to prevent memory leaks

6. **Performance**
   - Debounce typing indicators
   - Batch presence checks when possible
   - Implement message queuing for offline scenarios

---

## Example: Complete Chat Implementation

```javascript
import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';

export const useChat = () => {
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    const initSocket = async () => {
      const token = await AsyncStorage.getItem('token');
      const socket = io('http://192.168.1.2:9000', {
        query: { token },
        reconnection: true
      });

      socket.on('connect', () => {
        setIsConnected(true);
      });

      socket.on('receiveMessage', (data) => {
        setMessages(prev => [...prev, data]);
      });

      socket.on('disconnect', () => {
        setIsConnected(false);
      });

      socketRef.current = socket;
    };

    initSocket();

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const sendMessage = (receiverId, message) => {
    socketRef.current?.emit('sendMessage', {
      senderId: userId,
      receiverId,
      message,
      messageType: 'text'
    });
  };

  return { isConnected, messages, sendMessage };
};
```

---

## Troubleshooting

### Connection Fails
- Verify JWT token is valid
- Check backend is running on 9000
- Ensure firewall allows WebSocket connections
- Try polling transport: `transports: ['polling', 'websocket']`

### Messages Not Sending
- Verify connection is established (listen for 'connect' event)
- Check user IDs are valid
- Review rate limiting (max 50 per hour)
- Check for error events

### Typing Indicators Not Working
- Ensure chatId is correct
- Debounce typing events (don't emit too frequently)
- Listen for both typingStart and typingStop events

### Presence Updates Delayed
- Ping interval is 25 seconds (adjust in backend if needed)
- Check network connectivity
- Verify targetUserId is valid

