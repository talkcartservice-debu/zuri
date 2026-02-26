#!/usr/bin/env node
const path = require('path');

try {
  const codegen = require.resolve('@react-native/codegen/package.json', { paths: [require.resolve('react-native/package.json')] });
  console.log(path.dirname(codegen));
} catch (e) {
  console.error('Error resolving @react-native/codegen:', e.message);
  process.exit(1);
}
