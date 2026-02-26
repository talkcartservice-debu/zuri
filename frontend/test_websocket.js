const { io } = require('socket.io-client');

const BASE_URL = 'http://localhost:9000';

async function testWebSocket() {
  console.log('🔌 Testing WebSocket Connection...\n');

  // Use a valid token from the registration test
  const testToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIxZWYxNDMxYy1iOTk3LTQ3NDYtOTIwMy0yNTkxNGFkYmZkZmYiLCJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20iLCJpYXQiOjE3NzA2NDUxNjB9.6g3OpuI1ZDm3dUTcZKeewvm4GQKah-Q1VnE_DYMrKec';

  console.log('Token created for testing\n');

  return new Promise((resolve) => {
    try {
      const socket = io(BASE_URL, {
        query: { token: testToken },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 3,
        timeout: 10000
      });

      // Connection successful
      socket.on('connect', () => {
        console.log('✓ WebSocket Connected');
        console.log(`  Socket ID: ${socket.id}`);
        console.log(`  User ID: 1ef14311-b997-4746-9203-25914adbfdff`);
        console.log();

        // Test message events
        console.log('Testing socket events...\n');

        // Test checkPresence
        socket.emit('checkPresence', { targetUserId: '1ef14311-b997-4746-9203-25914adbfdff' }, (response) => {
          console.log('✓ checkPresence event working');
          console.log(`  Response:`, response);
          console.log();
        });

        // Test joinChat
        socket.emit('joinChat', { chatId: 'test-chat-123' });
        console.log('✓ joinChat event sent');
        console.log();

        // Test typing events
        socket.emit('typingStart', { chatId: 'test-chat-123', userId: '1ef14311-b997-4746-9203-25914adbfdff' });
        console.log('✓ typingStart event sent');
        console.log();

        socket.emit('typingStop', { chatId: 'test-chat-123', userId: '1ef14311-b997-4746-9203-25914adbfdff' });
        console.log('✓ typingStop event sent');
        console.log();

        // Listen for user status events
        socket.on('userOnline', (data) => {
          console.log('📡 Received userOnline event:', data);
        });

        socket.on('userOffline', (data) => {
          console.log('📡 Received userOffline event:', data);
        });

        socket.on('messageError', (data) => {
          console.log('⚠️  Received messageError event:', data);
        });

        socket.on('rateLimitError', (data) => {
          console.log('⚠️  Received rateLimitError event:', data);
        });

        // Disconnect after tests
        setTimeout(() => {
          console.log('\nDisconnecting...');
          socket.disconnect();
          console.log('✓ Socket disconnected\n');
          console.log('✅ WebSocket tests completed!');
          resolve();
        }, 2000);
      });

      // Connection error
      socket.on('connect_error', (error) => {
        console.error('❌ Connection Error:', error.message);
        resolve();
      });

      socket.on('error', (error) => {
        console.error('❌ Socket Error:', error);
      });

      socket.on('disconnect', (reason) => {
        console.log(`ℹ️  Socket disconnected: ${reason}`);
      });

    } catch (error) {
      console.error('❌ Error:', error.message);
      resolve();
    }
  });
}

testWebSocket();
