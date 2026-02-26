import { registerRootComponent } from 'expo';
import { LogBox } from 'react-native';

// Ignore specific warnings if necessary
LogBox.ignoreLogs(['Setting a timer']);

console.log('[Root] App starting...');

// Global error handler
if (global.ErrorUtils) {
  const previousHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    console.error('[Root] Global Error:', error);
    if (previousHandler) {
      previousHandler(error, isFatal);
    }
  });
}

// Attempt to load App with error handling
let App;
try {
  App = require('./App').default;
  console.log('[Root] App loaded successfully');
} catch (error) {
  console.error('[Root] Failed to load App component:', error);
  // Fallback app if the main one fails to even load
  const React = require('react');
  const { View, Text } = require('react-native');
  App = () => (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fee' }}>
      <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#c33' }}>Critical Load Error</Text>
      <Text style={{ marginTop: 10 }}>{error.toString()}</Text>
    </View>
  );
}

registerRootComponent(App);
