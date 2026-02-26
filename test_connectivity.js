const axios = require('axios');

const BASE_URL = 'http://localhost:9000';

async function testConnectivity() {
  console.log('🔍 Testing Frontend-Backend Connectivity...\n');

  try {
    // Test 1: Health Check
    console.log('1️⃣  Testing /health endpoint...');
    const healthRes = await axios.get(`${BASE_URL}/health`);
    console.log('✓ Health: ', healthRes.data);
    console.log();

    // Test 2: Ping
    console.log('2️⃣  Testing /ping endpoint...');
    const pingRes = await axios.get(`${BASE_URL}/ping`);
    console.log('✓ Ping: ', pingRes.data);
    console.log();

    // Test 3: Check Email
    console.log('3️⃣  Testing /check-email endpoint...');
    try {
      const checkEmailRes = await axios.post(`${BASE_URL}/check-email`, {
        email: 'test123@example.com'
      });
      console.log('✓ Check Email Response: ', checkEmailRes.data);
    } catch (error) {
      console.log('✗ Check Email Error: ', error.response?.data || error.message);
    }
    console.log();

    // Test 4: Register
    console.log('4️⃣  Testing /register endpoint...');
    try {
      const registerRes = await axios.post(`${BASE_URL}/register`, {
        firstName: 'Test',
        lastName: 'User',
        email: `testuser${Date.now()}@example.com`,
        password: 'TestPassword123!',
        gender: 'male',
        dateOfBirth: '2000-01-01',
        location: 'Test City'
      });
      console.log('✓ Register Response: ', registerRes.data);
    } catch (error) {
      console.log('✗ Register Error: ', error.response?.data || error.message);
    }
    console.log();

    // Test 5: Login
    console.log('5️⃣  Testing /login endpoint...');
    try {
      const loginRes = await axios.post(`${BASE_URL}/login`, {
        email: 'test@example.com',
        password: 'password123'
      });
      console.log('✓ Login Response: ', loginRes.data);
    } catch (error) {
      console.log('✗ Login Error: ', error.response?.data || error.message);
    }
    console.log();

    console.log('✅ Connectivity tests completed!');
  } catch (error) {
    console.error('❌ Fatal Error:', error.message);
  }
}

testConnectivity();
