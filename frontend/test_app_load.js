// Simple test to verify app loads without slice errors
console.log('Testing app components...');

// Test HomeScreen imports
try {
  const HomeScreen = require('./screens/HomeScreen.js');
  console.log('✓ HomeScreen loads successfully');
} catch (error) {
  console.error('✗ HomeScreen error:', error.message);
}

// Test LikesScreen imports
try {
  const LikesScreen = require('./screens/LikesScreen.js');
  console.log('✓ LikesScreen loads successfully');
} catch (error) {
  console.error('✗ LikesScreen error:', error.message);
}

// Test MatchesScreen imports
try {
  const MatchesScreen = require('./screens/MatchesScreen.js');
  console.log('✓ MatchesScreen loads successfully');
} catch (error) {
  console.error('✗ MatchesScreen error:', error.message);
}

// Test ProfileScreen imports
try {
  const ProfileScreen = require('./screens/ProfileScreen.js');
  console.log('✓ ProfileScreen loads successfully');
} catch (error) {
  console.error('✗ ProfileScreen error:', error.message);
}

console.log('Test completed');