import React, { useState, useEffect, useContext } from 'react';
import { 
  View, 
  Text, 
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  FlatList
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const HomeScreen = () => {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation();
  const { token } = useContext(AuthContext);

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      // Get user ID from token (decode JWT to get userId)
      const userId = token ? decodeTokenUserId(token) : null;
      if (userId) {
        // Enhanced matching with sorting options
        const response = await api.get(`/matches?userId=${userId}&page=1&limit=20&sortBy=compatibility`);
        setProfiles(response.data.matches || []);
      }
      setLoading(false);
    } catch (error) {
      console.log('Error fetching profiles:', error);
      setLoading(false);
    }
  };

  const handleLikeProfile = async (likedUserId) => {
    try {
      await api.post('/like-profile', {
        userId: token ? decodeTokenUserId(token) : null,
        likedUserId,
        type: 'profile'
      });
      
      // Remove the liked profile from the list
      setProfiles(prev => prev.filter(profile => profile.userId !== likedUserId));
    } catch (error) {
      console.log('Error liking profile:', error);
    }
  };

  // Helper function to decode user ID from JWT token
  const decodeTokenUserId = (token) => {
    try {
      if (!token) return null;
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = parts[1];
      const decodedPayload = JSON.parse(atob(payload));
      return decodedPayload.userId;
    } catch (error) {
      console.error('Error decoding token:', error);
      return null;
    }
  };

  const renderProfile = ({ item }) => (
    <View style={styles.profileCard}>
      <Image 
        source={{uri: item.imageUrls?.[0] || 'https://via.placeholder.com/200x200'}} 
        style={styles.profileImage} 
      />
      <View style={styles.profileInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{item.firstName}</Text>
          <Text style={styles.compatibilityScore}>{item.compatibilityScore}/5</Text>
        </View>
        <Text style={styles.location}>{item.location}</Text>
        <Text style={styles.age}>{item.age} years old</Text>
        <Text style={styles.description}>
          {item.prompts?.[0]?.answer || 'No description available'}
        </Text>
        <View style={styles.profileStats}>
          <Text style={styles.stat}>📷 {item.imageUrls?.length || 0} photos</Text>
          <Text style={styles.stat}>📊 {item.profileCompleteness || 0}% complete</Text>
        </View>
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={styles.dislikeButton}
          onPress={() => setProfiles(prev => prev.filter(profile => profile.userId !== item.userId))}
        >
          <Text style={styles.dislikeText}>X</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.likeButton}
          onPress={() => handleLikeProfile(item.userId)}
        >
          <Text style={styles.likeText}>❤️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading profiles...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Discover People</Text>
      <TouchableOpacity 
        style={styles.subscriptionButton} 
        onPress={() => navigation.navigate('Subscription')}
      >
        <Text style={styles.subscriptionButtonText}>Upgrade to Premium</Text>
      </TouchableOpacity>
      {profiles.length > 0 ? (
        <FlatList
          data={profiles}
          renderItem={renderProfile}
          keyExtractor={(item) => item.userId}
          contentContainerStyle={styles.listContainer}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No more profiles</Text>
          <Text style={styles.emptySubtext}>Check back later for new matches!</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  listContainer: {
    paddingBottom: 20,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
    textAlign: 'center',
  },
  profileCard: {
    backgroundColor: '#f8f8f8',
    borderRadius: 15,
    padding: 15,
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  profileImage: {
    width: '100%',
    height: 300,
    borderRadius: 10,
    marginBottom: 15,
  },
  profileInfo: {
    marginBottom: 15,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  name: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  compatibilityScore: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ff6b9d',
    backgroundColor: '#ffe6f0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  age: {
    fontSize: 16,
    color: '#666',
    marginTop: 3,
  },
  location: {
    fontSize: 16,
    color: '#666',
    marginTop: 5,
  },
  description: {
    fontSize: 14,
    color: '#888',
    marginTop: 8,
    lineHeight: 20,
  },
  profileStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  stat: {
    fontSize: 12,
    color: '#999',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  dislikeButton: {
    backgroundColor: '#ff6b6b',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dislikeText: {
    fontSize: 24,
    color: 'white',
  },
  likeButton: {
    backgroundColor: '#ff6b9d',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  likeText: {
    fontSize: 24,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
  },
  subscriptionButton: {
    backgroundColor: '#FF9800',
    padding: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 15,
    paddingHorizontal: 15,
  },
  subscriptionButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
});

export default HomeScreen;