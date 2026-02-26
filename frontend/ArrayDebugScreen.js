import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';

const ArrayDebugScreen = () => {
  const [debugInfo, setDebugInfo] = useState([]);

  useEffect(() => {
    // Test various array operations that might cause slice errors
    const tests = [];
    
    try {
      // Test 1: undefined array slice
      const undefinedArray = undefined;
      const result1 = undefinedArray?.slice(0, 5) || 'safe';
      tests.push({ test: 'undefined.slice()', result: result1, status: 'passed' });
    } catch (error) {
      tests.push({ test: 'undefined.slice()', result: error.message, status: 'failed' });
    }
    
    try {
      // Test 2: null array slice
      const nullArray = null;
      const result2 = nullArray?.slice(0, 5) || 'safe';
      tests.push({ test: 'null.slice()', result: result2, status: 'passed' });
    } catch (error) {
      tests.push({ test: 'null.slice()', result: error.message, status: 'failed' });
    }
    
    try {
      // Test 3: empty array slice
      const emptyArray = [];
      const result3 = emptyArray.slice(0, 5);
      tests.push({ test: '[].slice()', result: result3, status: 'passed' });
    } catch (error) {
      tests.push({ test: '[].slice()', result: error.message, status: 'failed' });
    }
    
    try {
      // Test 4: valid array slice
      const validArray = [1, 2, 3, 4, 5];
      const result4 = validArray.slice(0, 3);
      tests.push({ test: '[1,2,3,4,5].slice(0,3)', result: result4, status: 'passed' });
    } catch (error) {
      tests.push({ test: '[1,2,3,4,5].slice(0,3)', result: error.message, status: 'failed' });
    }
    
    setDebugInfo(tests);
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Array Debug Tests</Text>
      {debugInfo.map((test, index) => (
        <View key={index} style={[
          styles.testItem, 
          test.status === 'passed' ? styles.passed : styles.failed
        ]}>
          <Text style={styles.testName}>{test.test}</Text>
          <Text style={styles.testResult}>Result: {JSON.stringify(test.result)}</Text>
          <Text style={styles.testStatus}>Status: {test.status}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff'
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center'
  },
  testItem: {
    padding: 15,
    marginVertical: 5,
    borderRadius: 8,
    borderWidth: 1
  },
  passed: {
    backgroundColor: '#e8f5e8',
    borderColor: '#4caf50'
  },
  failed: {
    backgroundColor: '#ffebee',
    borderColor: '#f44336'
  },
  testName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5
  },
  testResult: {
    fontSize: 14,
    marginBottom: 5,
    fontFamily: 'monospace'
  },
  testStatus: {
    fontSize: 14,
    fontWeight: 'bold'
  }
});

export default ArrayDebugScreen;