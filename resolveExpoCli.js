#!/usr/bin/env node
const path = require('path');

try {
  const expoCli = require.resolve('@expo/cli', { paths: [require.resolve('expo/package.json')] });
  console.log(expoCli);
} catch (e) {
  console.error('Error resolving @expo/cli:', e.message);
  process.exit(1);
}
