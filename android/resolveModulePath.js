#!/usr/bin/env node
const path = require('path');
const Module = require('module');

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node resolveModulePath.js <modulePath>');
  process.exit(1);
}

const modulePath = args[0];
const projectRoot = path.resolve(__dirname, '..');

try {
  const resolved = Module.createRequire(path.join(projectRoot, 'package.json')).resolve(modulePath);
  console.log(resolved);
} catch (e) {
  try {
    console.log(require.resolve(modulePath, { paths: [projectRoot] }));
  } catch (e2) {
    console.error(`Failed to resolve ${modulePath}`);
    process.exit(1);
  }
}
