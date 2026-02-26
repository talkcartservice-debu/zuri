const path = require('path');
const { execSync } = require('child_process');

try {
  // Try to resolve expo-modules-autolinking
  const autolinking = require.resolve('expo-modules-autolinking');
  console.log('expo-modules-autolinking found at:', autolinking);
  
  // Run autolinking command to see what modules are being detected
  const cwd = process.cwd();
  const result = execSync('npx expo-modules-autolinking react-native-config --json --platform android', {
    cwd,
    encoding: 'utf8'
  });
  
  console.log('\nAutolinking JSON output:');
  console.log(JSON.stringify(JSON.parse(result), null, 2));
} catch (e) {
  console.error('Error:', e.message);
}
