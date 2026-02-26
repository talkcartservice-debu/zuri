// Minimal test to isolate the slice error
import React from 'react';
import { View, Text } from 'react-native';

const MinimalTest = () => {
  // Test array operations that might cause slice errors
  const testArray = undefined;
  
  try {
    // This should cause the slice error if not handled
    const result = testArray?.slice(0, 5) || [];
    console.log('Slice test passed:', result);
  } catch (error) {
    console.error('Slice error caught:', error.message);
  }
  
  return (
    <View>
      <Text>Minimal Test Component</Text>
    </View>
  );
};

export default MinimalTest;