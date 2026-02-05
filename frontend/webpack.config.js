const createExpoWebpackConfigAsync = require('@expo/webpack-config');

module.exports = async function (env, argv) {
  const config = await createExpoWebpackConfigAsync(env, argv);
  
  // Fix for crypto and other Node.js modules not found errors
  config.resolve.fallback = {
    ...config.resolve.fallback,
    crypto: require.resolve('crypto-browserify'),
    stream: require.resolve('stream-browserify'),
    buffer: require.resolve('buffer'),
    util: require.resolve('util'),
    vm: require.resolve('vm-browserify'),
    process: require.resolve('process/browser'),
    'process/browser': require.resolve('process/browser')
  };

  // Provide polyfills for Node.js core modules
  config.plugins = config.plugins || [];
  
  // Add Node.js polyfills
  const webpack = require('webpack');
  config.plugins.push(
    new webpack.ProvidePlugin({
      Buffer: ['buffer', 'Buffer'],
      process: 'process/browser'
    })
  );

  return config;
};