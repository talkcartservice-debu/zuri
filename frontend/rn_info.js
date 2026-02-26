// React Native environment info
import { Platform } from 'react-native';

console.log('=== React Native Environment Info ===');
console.log('Platform:', Platform.OS);
console.log('Version:', Platform.Version);
console.log('Constants:', Platform.constants);

// Test Hermes availability
try {
  const hermes = global.HermesInternal;
  console.log('Hermes Internal:', hermes ? 'Available' : 'Not Available');
} catch (error) {
  console.log('Hermes check error:', error.message);
}

// Test array prototype methods
console.log('Array.prototype.slice exists:', typeof Array.prototype.slice === 'function');
console.log('String.prototype.slice exists:', typeof String.prototype.slice === 'function');

export {};