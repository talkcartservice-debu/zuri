#!/usr/bin/env node
const path = require('path');

try {
  const reactNative = require.resolve('react-native/package.json');
  console.log(reactNative);
} catch (e) {
  console.error('Error resolving react-native:', e.message);
  process.exit(1);
}
