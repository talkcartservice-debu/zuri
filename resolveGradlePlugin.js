#!/usr/bin/env node
const path = require('path');

try {
  const reactNativeGradlePlugin = require.resolve('@react-native/gradle-plugin/package.json', {
    paths: [path.join(__dirname, 'frontend', 'node_modules')]
  });
  console.log(path.dirname(reactNativeGradlePlugin));
} catch (e) {
  console.error('Error resolving @react-native/gradle-plugin:', e.message);
  process.exit(1);
}
