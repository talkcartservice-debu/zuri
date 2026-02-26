import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  FlatList
} from 'react-native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const PaymentScreen = ({ navigation }) => {
  const [selectedRoses, setSelectedRoses] = useState(null);
  const [loading, setLoading] = useState(false);
  const { userId } = useContext(AuthContext);

  const rosePackages = [
    {
      id: 'small-bouquet',
      name: 'Small Bouquet',
      roses: 5,
      price: 4.99,
      description: 'Perfect for saying hello'
    },
    {
      id: 'medium-bouquet',
      name: 'Medium Bouquet',
      roses: 12,
      price: 9.99,
      description: 'Show your interest'
    },
    {
      id: 'large-bouquet',
      name: 'Large Bouquet',
      roses: 25,
      price: 17.99,
      description: 'Make a statement'
    },
    {
      id: 'extra-large-bouquet',
      name: 'Extra Large Bouquet',
      roses: 50,
      price: 29.99,
      description: 'Win their heart'
    }
  ];

  const handlePurchase = async () => {
    if (!selectedRoses) {
      Alert.alert('Error', 'Please select a rose package');
      return;
    }

    if (!userId) {
      Alert.alert('Error', 'Authentication failed. Please log in again.');
      return;
    }

    setLoading(true);
    try {
      console.log('[PaymentScreen] Purchasing roses:', { userId, rosesToAdd: selectedRoses.roses });
      const response = await api.post('/payment-success', {
        userId,
        rosesToAdd: selectedRoses.roses
      });

      Alert.alert('Success', `${selectedRoses.roses} roses added to your account!`);
      navigation.goBack();
    } catch (error) {
      console.error('[PaymentScreen] Payment error:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to purchase roses');
    } finally {
      setLoading(false);
    }
  };

  const renderPackage = ({ item }) => (
    <TouchableOpacity
      style={[
        styles.packageCard,
        selectedRoses?.id === item.id && styles.selectedPackageCard
      ]}
      onPress={() => setSelectedRoses(item)}
    >
      <View style={styles.packageHeader}>
        <Text style={styles.packageName}>{item.name}</Text>
        <Text style={styles.packagePrice}>${item.price}</Text>
      </View>
      <Text style={styles.rosesCount}>{item.roses} Roses</Text>
      <Text style={styles.packageDescription}>{item.description}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Buy More Roses</Text>
      <Text style={styles.subtitle}>Send roses to show extra interest in someone special</Text>

      <FlatList
        data={rosePackages}
        renderItem={renderPackage}
        keyExtractor={(item) => item.id}
        style={styles.packagesList}
      />

      <TouchableOpacity
        style={[styles.purchaseButton, loading && styles.disabledButton]}
        onPress={handlePurchase}
        disabled={loading}
      >
        {loading ? (
          <Text style={styles.buttonText}>Processing...</Text>
        ) : (
          <Text style={styles.buttonText}>
            {selectedRoses ? `Buy ${selectedRoses.roses} Roses - $${selectedRoses.price}` : 'Select a Package'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.cancelButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.cancelButtonText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 10,
    color: '#ff6b9d',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 20,
  },
  packagesList: {
    flex: 1,
    marginBottom: 20,
  },
  packageCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  selectedPackageCard: {
    borderColor: '#ff6b9d',
    backgroundColor: '#fff0f5',
  },
  packageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  packageName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  packagePrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ff6b9d',
  },
  rosesCount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 5,
  },
  packageDescription: {
    fontSize: 14,
    color: '#666',
  },
  purchaseButton: {
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  disabledButton: {
    backgroundColor: '#cccccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  cancelButton: {
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
  },
});

export default PaymentScreen;