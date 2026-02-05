const { getDefaultConfig } = require('@expo/metro-config');

const defaultConfig = getDefaultConfig(__dirname);

// Remove crypto alias to use Node.js built-in crypto
delete defaultConfig.resolver.extraNodeModules?.crypto;

// Fix for Windows path issues
if (process.platform === 'win32') {
  defaultConfig.resolver.assetExts.push('bin');
}

module.exports = defaultConfig;