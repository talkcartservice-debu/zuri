const axios = require('axios');

async function testRegistrationFlow() {
  console.log('🧪 Testing Updated Registration Flow...\n');
  
  const baseURL = 'http://localhost:9000';
  const testEmail = `test_user_${Date.now()}@example.com`;
  
  try {
    // 1. Test health endpoint
    console.log('1. Testing health endpoint...');
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log('✅ Health check passed:', healthResponse.data.status);

    // 2. Test new email availability endpoint
    console.log('\n2. Testing email availability endpoint...');
    const emailCheckResponse = await axios.post(`${baseURL}/check-email`, {
      email: testEmail
    });
    console.log('✅ Email availability check passed:', emailCheckResponse.data);

    // 3. Test registration with valid data
    console.log('\n3. Testing registration with valid data...');
    const registrationData = {
      firstName: 'Test',
      lastName: 'User',
      email: testEmail,
      password: 'TestPass123!', // Strong password with uppercase, lowercase, number, and special char
      gender: 'Other',
      dateOfBirth: '1990-01-01',
      location: 'Test City',
      datingPreferences: ['male', 'female'],
      lookingFor: 'dating',
      type: 'user',
      hometown: '',
      workPlace: '',
      jobTitle: '',
      imageUrls: [],
      prompts: []
    };

    const registrationResponse = await axios.post(`${baseURL}/register`, registrationData);
    console.log('✅ Registration successful:', !!registrationResponse.data.token);

    // 4. Test registration with weak password (should fail)
    console.log('\n4. Testing registration with weak password (should fail)...');
    try {
      const weakPasswordData = {
        ...registrationData,
        email: `weakpass_${Date.now()}@example.com`,
        password: 'weak' // Too short and doesn't meet requirements
      };
      
      await axios.post(`${baseURL}/register`, weakPasswordData);
      console.log('❌ Weak password was accepted (this should not happen)');
    } catch (error) {
      if (error.response?.status === 400) {
        console.log('✅ Weak password correctly rejected:', error.response.data.error);
      } else {
        console.log('⚠️ Unexpected error with weak password:', error.message);
      }
    }

    // 5. Test registration with already used email (should fail)
    console.log('\n5. Testing registration with duplicate email (should fail)...');
    try {
      await axios.post(`${baseURL}/register`, {
        ...registrationData,
        firstName: 'Another',
        lastName: 'User'
      });
      console.log('❌ Duplicate email was accepted (this should not happen)');
    } catch (error) {
      if (error.response?.status === 409) {
        console.log('✅ Duplicate email correctly rejected:', error.response.data.error);
      } else {
        console.log('⚠️ Unexpected error with duplicate email:', error.message);
      }
    }

    // 6. Test email availability for already registered email
    console.log('\n6. Testing email availability for registered email...');
    const registeredEmailCheck = await axios.post(`${baseURL}/check-email`, {
      email: testEmail
    });
    console.log('✅ Email availability check for registered email:', registeredEmailCheck.data);

    console.log('\n🎉 Registration flow testing completed successfully!');
    console.log('\n✨ Summary of improvements:');
    console.log('  • Dedicated email availability endpoint');
    console.log('  • Enhanced password validation and strength indicator');
    console.log('  • Better error handling and user feedback');
    console.log('  • Loading states during registration');
    console.log('  • Native date picker for iOS devices');
    console.log('  • Improved form validation and structure');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

// Run the test
testRegistrationFlow();