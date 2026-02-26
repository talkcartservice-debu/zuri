const axios = require('axios');

console.log('Testing registration flow improvements...');

// Test the email availability endpoint
async function testEmailCheck() {
  try {
    console.log('Testing email availability endpoint...');
    const response = await axios.post('http://localhost:3000/check-email', {
      email: 'test@example.com'
    });
    console.log('✓ Email check endpoint working:', response.status);
  } catch (error) {
    console.log('✗ Email check endpoint error:', error.message);
  }
}

// Test registration endpoint with validation
async function testRegistrationValidation() {
  try {
    console.log('Testing registration validation...');
    const response = await axios.post('http://localhost:3000/register', {
      firstName: 'Test',
      lastName: 'User',
      email: 'testuser@example.com',
      password: 'Password123',
      gender: 'Male',
      dateOfBirth: '1990-01-01',
      location: 'Test Location'
    });
    console.log('✓ Registration validation working:', response.status);
  } catch (error) {
    if (error.response?.status === 409 || error.response?.status === 200) {
      // 409 means user already exists, which is expected if running multiple times
      console.log('✓ Registration validation working (expected response)');
    } else {
      console.log('✗ Registration validation error:', error.message);
    }
  }
}

// Run tests
async function runTests() {
  console.log('Starting registration flow tests...\n');
  
  await testEmailCheck();
  await testRegistrationValidation();
  
  console.log('\nRegistration flow tests completed!');
}

runTests().catch(console.error);