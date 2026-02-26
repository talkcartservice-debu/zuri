const { getDefaultConfig } = require('@expo/metro-config');

const defaultConfig = getDefaultConfig(__dirname);

// Fix for Windows path issues
if (process.platform === 'win32') {
  defaultConfig.resolver.assetExts.push('bin');
}

// Ensure metro properly resolves modules for dev client
defaultConfig.resolver.sourceExts = ['jsx', 'js', 'json', 'ts', 'tsx'];

module.exports = defaultConfig;