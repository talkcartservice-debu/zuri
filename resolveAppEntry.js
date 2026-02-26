#!/usr/bin/env node
const path = require('path');
const args = process.argv.slice(2);

if (args.length < 1) {
  console.error('Usage: node resolveAppEntry.js <projectRoot> [platform] [absolutePath]');
  process.exit(1);
}

try {
  const result = require('expo/scripts/resolveAppEntry')(args[0], args[1] || 'android', args[2] === 'absolute');
  console.log(result);
} catch (e) {
  console.error('Error resolving app entry:', e.message);
  process.exit(1);
}
