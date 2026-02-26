import React, { useState, useEffect, useContext } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Switch,
  TextInput,
  ActivityIndicator,
  Alert,
  PanResponder
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const DiscoverySettingsScreen = ({ navigation }) => {
  const { userId } = useContext(AuthContext);
  const [distance, setDistance] = useState(50);
  const [ageRange, setAgeRange] = useState([18, 35]);
  const [showMe, setShowMe] = useState('Women');
  const [globalVisible, setGlobalVisible] = useState(true);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [travelLocation, setTravelLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Simplified Slider Component
  const CustomSlider = ({ value, min, max, onValueChange, label }) => {
    const percentage = ((value - min) / (max - min)) * 100;
    
    return (
      <View style={styles.sliderContainer}>
        <View style={styles.sliderTrack}>
          <View style={[styles.sliderFill, { width: `${percentage}%` }]} />
          <View style={[styles.sliderThumb, { left: `${percentage}%` }]} />
        </View>
        <View style={styles.sliderButtons}>
          <TouchableOpacity 
            style={styles.sliderBtn}
            onPress={() => onValueChange(Math.max(min, value - 1))}
          >
            <Ionicons name="remove-circle-outline" size={24} color="#ff6b9d" />
          </TouchableOpacity>
          <Text style={styles.sliderValue}>{value} {label}</Text>
          <TouchableOpacity 
            style={styles.sliderBtn}
            onPress={() => onValueChange(Math.min(max, value + 1))}
          >
            <Ionicons name="add-circle-outline" size={24} color="#ff6b9d" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const [userRes, statusRes] = await Promise.all([
        api.get(`/user/${userId}`),
        api.get(`/user-status?userId=${userId}`)
      ]);
      
      const userData = userRes.data.user;
      setIsPremium(statusRes.data.isPremium);
      
      if (userData) {
        if (userData.distancePreference) setDistance(userData.distancePreference);
        if (userData.minAgePreference && userData.maxAgePreference) {
          setAgeRange([userData.minAgePreference, userData.maxAgePreference]);
        }
        if (userData.datingPreferences && userData.datingPreferences.length > 0) {
          setShowMe(userData.datingPreferences[0]);
        }
        if (typeof userData.globalVisible === 'boolean') {
          setGlobalVisible(userData.globalVisible);
        }
        if (typeof userData.verifiedOnly === 'boolean') {
          setVerifiedOnly(userData.verifiedOnly);
        }
        if (userData.travelLocation) {
          setTravelLocation(userData.travelLocation);
        }
      }
    } catch (error) {
      console.log('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.post('/update-discovery-settings', {
        userId,
        distancePreference: distance,
        ageRange,
        showMe,
        globalVisible,
        verifiedOnly: isPremium ? verifiedOnly : false,
        travelLocation: isPremium ? travelLocation : null
      });
      navigation.goBack();
    } catch (error) {
      console.log('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const GenderOption = ({ label }) => (
    <TouchableOpacity 
      style={[styles.option, showMe === label && styles.optionSelected]}
      onPress={() => setShowMe(label)}
    >
      <Text style={[styles.optionText, showMe === label && styles.optionTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#ff6b9d" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={28} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Discovery Settings</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color="#ff6b9d" />
          ) : (
            <Text style={styles.doneText}>Done</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Location</Text>
            <Text style={styles.value}>{travelLocation ? `Traveling: ${travelLocation}` : 'My Current Location'}</Text>
          </View>
          
          {isPremium ? (
            <View style={styles.travelContainer}>
              <Text style={styles.subLabel}>Travel Mode (Premium Only)</Text>
              <TextInput
                style={styles.travelInput}
                placeholder="Enter a city to travel to..."
                value={travelLocation}
                onChangeText={setTravelLocation}
              />
              <TouchableOpacity onPress={() => setTravelLocation('')}>
                <Text style={styles.resetText}>Reset to Current Location</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.premiumBanner}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.premiumBannerText}>✈️ Unlock Travel Mode with Premium</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Distance Preference</Text>
          <CustomSlider 
            value={distance} 
            min={1} 
            max={100} 
            onValueChange={setDistance} 
            label="mi." 
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Show Me</Text>
          <View style={styles.optionsRow}>
            <GenderOption label="Men" />
            <GenderOption label="Women" />
            <GenderOption label="Everyone" />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Age Range (Min)</Text>
          <CustomSlider 
            value={ageRange[0]} 
            min={18} 
            max={ageRange[1]} 
            onValueChange={(val) => setAgeRange([val, ageRange[1]])} 
            label="years" 
          />
          <Text style={[styles.sectionTitle, { marginTop: 15 }]}>Age Range (Max)</Text>
          <CustomSlider 
            value={ageRange[1]} 
            min={ageRange[0]} 
            max={100} 
            onValueChange={(val) => setAgeRange([ageRange[0], val])} 
            label="years" 
          />
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <View>
              <Text style={styles.sectionTitle}>Global</Text>
              <Text style={styles.subLabel}>Show me people from all over the world</Text>
            </View>
            <Switch 
              value={globalVisible} 
              onValueChange={setGlobalVisible}
              trackColor={{ false: "#767577", true: "#ffb3cc" }}
              thumbColor={globalVisible ? "#ff6b9d" : "#f4f3f4"}
            />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <View>
              <Text style={styles.sectionTitle}>Verified Only</Text>
              <Text style={styles.subLabel}>Only show me verified profiles (Premium Only)</Text>
            </View>
            <Switch 
              value={verifiedOnly} 
              onValueChange={isPremium ? setVerifiedOnly : () => navigation.navigate('Subscription')}
              trackColor={{ false: "#767577", true: "#ffb3cc" }}
              thumbColor={verifiedOnly ? "#ff6b9d" : "#f4f3f4"}
            />
          </View>
          {!isPremium && (
            <TouchableOpacity 
              style={styles.premiumBanner}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.premiumBannerText}>✨ Verified filter is a Premium feature</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity 
          style={styles.saveButton} 
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Apply Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  doneText: {
    color: '#ff6b9d',
    fontWeight: 'bold',
    fontSize: 16,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 15,
    color: '#666',
  },
  subLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  value: {
    fontSize: 15,
    color: '#ff6b9d',
    fontWeight: '600',
  },
  travelContainer: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  travelInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    fontSize: 16,
    color: '#333',
  },
  resetText: {
    color: '#999',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'right',
    textDecorationLine: 'underline',
  },
  premiumBanner: {
    marginTop: 15,
    backgroundColor: '#fff5f8',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffd6e0',
    alignItems: 'center',
  },
  premiumBannerText: {
    color: '#ff6b9d',
    fontWeight: '600',
    fontSize: 13,
  },
  sliderContainer: {
    marginTop: 10,
  },
  sliderTrack: {
    height: 4,
    backgroundColor: '#eee',
    borderRadius: 2,
    position: 'relative',
    marginBottom: 15,
  },
  sliderFill: {
    height: '100%',
    backgroundColor: '#ff6b9d',
    borderRadius: 2,
  },
  sliderThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#ff6b9d',
    position: 'absolute',
    top: -8,
    marginLeft: -10,
  },
  sliderButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  sliderBtn: {
    padding: 5,
  },
  sliderValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    minWidth: 100,
    textAlign: 'center',
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#eee',
  },
  optionSelected: {
    borderColor: '#ff6b9d',
    backgroundColor: '#ffe6f0',
  },
  optionText: {
    color: '#666',
    fontWeight: '500',
  },
  optionTextSelected: {
    color: '#ff6b9d',
    fontWeight: 'bold',
  },
  saveButton: {
    backgroundColor: '#ff6b9d',
    paddingVertical: 15,
    borderRadius: 30,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 50,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
});

export default DiscoverySettingsScreen;