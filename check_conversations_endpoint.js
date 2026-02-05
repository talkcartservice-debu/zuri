// Test script to verify conversations endpoint
const axios = require('axios');

console.log('Testing conversations endpoint...');

// Test with a fake token to see if the route exists
axios.get('http://localhost:9000/conversations/test-user-id', {
  headers: {
    'Authorization': 'Bearer fake-token-for-test'
  }
})
.then(response => {
  console.log('✅ Success: Endpoint exists and returned data');
  console.log('Response:', response.data);
})
.catch(error => {
  if (error.response) {
    console.log('❌ Response Error:', error.response.status, error.response.data);
  } else if (error.request) {
    console.log('❌ Request Error: No response received. Is the server running?');
  } else {
    console.log('❌ General Error:', error.message);
  }
});