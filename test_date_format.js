const axios = require('axios');

async function testDateFormat() {
  console.log('Testing date format validation...\n');

  // Test with a valid date format
  const validDateData = {
    firstName: 'Test',
    lastName: 'User',
    email: 'test.format@example.com',
    password: 'password123',
    gender: 'male',
    dateOfBirth: '1990-01-01',  // Valid format
    location: 'Test City',
    datingPreferences: ['female'],
    lookingFor: 'dating',
    type: 'user',
    hometown: '',
    workPlace: '',
    jobTitle: '',
    imageUrls: [],
    prompts: []
  };

  try {
    console.log('Testing with valid date format (YYYY-MM-DD):', validDateData.dateOfBirth);
    const response = await axios.post('http://localhost:9000/register', validDateData);
    console.log('✅ Valid date format accepted');
  } catch (error) {
    console.log('❌ Valid date format rejected:', error.response?.data?.error);
  }

  // Test with an invalid date format
  const invalidDateData = {
    firstName: 'Test',
    lastName: 'User2',
    email: 'test.format2@example.com',
    password: 'password123',
    gender: 'female',
    dateOfBirth: '01-01-1990',  // Invalid format (MM-DD-YYYY)
    location: 'Test City',
    datingPreferences: ['male'],
    lookingFor: 'dating',
    type: 'user',
    hometown: '',
    workPlace: '',
    jobTitle: '',
    imageUrls: [],
    prompts: []
  };

  try {
    console.log('\nTesting with invalid date format (MM-DD-YYYY):', invalidDateData.dateOfBirth);
    const response = await axios.post('http://localhost:9000/register', invalidDateData);
    console.log('✅ Invalid date format accepted (unexpected)');
  } catch (error) {
    console.log('✅ Invalid date format rejected as expected:', error.response?.data?.error);
  }

  // Test with another invalid format
  const invalidDateData2 = {
    firstName: 'Test',
    lastName: 'User3',
    email: 'test.format3@example.com',
    password: 'password123',
    gender: 'male',
    dateOfBirth: '1990/01/01',  // Invalid format (using slashes)
    location: 'Test City',
    datingPreferences: ['female'],
    lookingFor: 'dating',
    type: 'user',
    hometown: '',
    workPlace: '',
    jobTitle: '',
    imageUrls: [],
    prompts: []
  };

  try {
    console.log('\nTesting with invalid date format (YYYY/MM/DD):', invalidDateData2.dateOfBirth);
    const response = await axios.post('http://localhost:9000/register', invalidDateData2);
    console.log('✅ Invalid date format accepted (unexpected)');
  } catch (error) {
    console.log('✅ Invalid date format rejected as expected:', error.response?.data?.error);
  }

  // Test with a date that's too recent (under 18)
  const youngDateData = {
    firstName: 'Test',
    lastName: 'User4',
    email: 'test.format4@example.com',
    password: 'password123',
    gender: 'female',
    dateOfBirth: new Date().getFullYear() + '-01-01',  // Current year (under 18)
    location: 'Test City',
    datingPreferences: ['male'],
    lookingFor: 'dating',
    type: 'user',
    hometown: '',
    workPlace: '',
    jobTitle: '',
    imageUrls: [],
    prompts: []
  };

  try {
    console.log('\nTesting with date under 18 years old:', youngDateData.dateOfBirth);
    const response = await axios.post('http://localhost:9000/register', youngDateData);
    console.log('✅ Young date accepted (unexpected)');
  } catch (error) {
    console.log('✅ Young date rejected as expected:', error.response?.data?.error);
  }

  console.log('\nDate format validation test completed.');
}

testDateFormat();