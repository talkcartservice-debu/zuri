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

const SubscriptionScreen = ({ navigation }) => {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const { userId } = useContext(AuthContext);

  const subscriptionPlans = [
    {
      id: 'hingeplus-week',
      name: 'HingePlus Weekly',
      type: 'HingePlus',
      plan: '1 week',
      price: 4.99,
      features: ['Unlimited likes', 'See who liked you', 'Read receipts']
    },
    {
      id: 'hingeplus-month',
      name: 'HingePlus Monthly',
      type: 'HingePlus',
      plan: '1 month',
      price: 14.99,
      features: ['Unlimited likes', 'See who liked you', 'Read receipts', 'Advanced filters']
    },
    {
      id: 'hingex-month',
      name: 'HingeX Monthly',
      type: 'HingeX',
      plan: '1 month',
      price: 24.99,
      features: ['All HingePlus features', 'Top of the stack', 'Undo last like', 'Incognito mode']
    },
    {
      id: 'hingex-3month',
      name: 'HingeX 3 Months',
      type: 'HingeX',
      plan: '3 months',
      price: 59.99,
      features: ['All HingePlus features', 'Top of the stack', 'Undo last like', 'Incognito mode', 'Save 17%']
    }
  ];

  const handleSubscribe = async () => {
    if (!selectedPlan) {
      Alert.alert('Error', 'Please select a subscription plan');
      return;
    }

    if (!userId) {
      Alert.alert('Error', 'Authentication failed. Please log in again.');
      return;
    }

    setLoading(true);
    try {
      console.log('[SubscriptionScreen] Subscribing to plan:', { userId, ...selectedPlan });
      const response = await api.post('/subscribe', {
        userId,
        plan: {
          plan: selectedPlan.plan,
          price: selectedPlan.price
        },
        type: selectedPlan.type
      });

      Alert.alert('Success', 'Subscription purchased successfully!');
      navigation.goBack();
    } catch (error) {
      console.error('[SubscriptionScreen] Subscription error:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to subscribe');
    } finally {
      setLoading(false);
    }
  };

  const renderPlan = ({ item }) => (
    <TouchableOpacity
      style={[
        styles.planCard,
        selectedPlan?.id === item.id && styles.selectedPlanCard
      ]}
      onPress={() => setSelectedPlan(item)}
    >
      <View style={styles.planHeader}>
        <Text style={styles.planName}>{item.name}</Text>
        <Text style={styles.planPrice}>${item.price}</Text>
      </View>
      <Text style={styles.planDescription}>Per {item.plan}</Text>
      <View style={styles.featuresContainer}>
        {item.features.map((feature, index) => (
          <View key={index} style={styles.featureRow}>
            <Text style={styles.featureBullet}>•</Text>
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Choose Your Plan</Text>
      <Text style={styles.subtitle}>Unlock premium features to enhance your experience</Text>

      <FlatList
        data={subscriptionPlans}
        renderItem={renderPlan}
        keyExtractor={(item) => item.id}
        style={styles.plansList}
      />

      <TouchableOpacity
        style={[styles.subscribeButton, loading && styles.disabledButton]}
        onPress={handleSubscribe}
        disabled={loading}
      >
        {loading ? (
          <Text style={styles.buttonText}>Processing...</Text>
        ) : (
          <Text style={styles.buttonText}>
            {selectedPlan ? `Subscribe - $${selectedPlan.price}` : 'Select a Plan'}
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
  plansList: {
    flex: 1,
    marginBottom: 20,
  },
  planCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  selectedPlanCard: {
    borderColor: '#ff6b9d',
    backgroundColor: '#fff0f5',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  planName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  planPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ff6b9d',
  },
  planDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  featuresContainer: {
    marginTop: 10,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 5,
  },
  featureBullet: {
    fontSize: 16,
    color: '#ff6b9d',
    marginRight: 8,
    marginTop: 2,
  },
  featureText: {
    fontSize: 14,
    color: '#555',
    flex: 1,
  },
  subscribeButton: {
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

export default SubscriptionScreen;