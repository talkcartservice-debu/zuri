import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MinimalApp = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Minimal App Running</Text>
      <Text style={styles.text}>No slice errors here!</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0'
  },
  text: {
    fontSize: 18,
    marginBottom: 10
  }
});

export default MinimalApp;