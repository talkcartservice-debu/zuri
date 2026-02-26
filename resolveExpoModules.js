#!/usr/bin/env node
const path = require('path');

try {
  const expoModulesAutolinking = require.resolve('expo-modules-autolinking/package.json', {
    paths: [path.join(__dirname, 'frontend', 'node_modules')]
  });
  console.log(path.dirname(expoModulesAutolinking));
} catch (e) {
  console.error('Error resolving expo-modules-autolinking:', e.message);
  process.exit(1);
}
