// ProcessTestComponent.js
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';

const ProcessTestComponent = () => {
  useEffect(() => {
    // Test process.version access
    try {
      console.log('Testing process.version access...');
      console.log('process.version:', process.version);
      console.log('process.version.slice(0, 3):', process.version.slice(0, 3));
      console.log('process.versions:', process.versions);
    } catch (error) {
      console.error('Process test failed:', error.message);
    }
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Process Polyfill Test</Text>
      <Text style={styles.info}>Check console for process.version test results</Text>
      <Text style={styles.version}>process.version: {process?.version || 'undefined'}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f0f0f0'
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20
  },
  info: {
    fontSize: 16,
    marginBottom: 10,
    textAlign: 'center'
  },
  version: {
    fontSize: 14,
    fontFamily: 'monospace',
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 5
  }
});

export default ProcessTestComponent;