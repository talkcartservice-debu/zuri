import React, { useState, useContext, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

const HomeScreen = () => {
  const [profiles, setProfiles] = useState([]);
  const [isHingeX, setIsHingeX] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);

  const navigation = useNavigation();
  const { token, userId } = useContext(AuthContext);

  useEffect(() => {
    fetchProfiles(1, true);
  }, [userId]);

  const fetchProfiles = async (pageNumber = 1, shouldReplace = false) => {
    if (!userId) return;
    
    try {
      if (pageNumber === 1 && !refreshing) setLoading(true);
      setError(null);

      const [profilesRes, statusRes] = await Promise.all([
        api.get(`/matches?userId=${userId}&page=${pageNumber}&limit=10&sortBy=compatibility`),
        api.get(`/user-status?userId=${userId}`)
      ]);

      const newMatches = profilesRes.data.matches || [];
      setIsHingeX(statusRes.data.subscriptionType === 'HingeX');
      
      if (shouldReplace) {
        setProfiles(newMatches);
      } else {
        setProfiles(prev => [...prev, ...newMatches]);
      }
      
      setHasMore(newMatches.length === 10);
      setPage(pageNumber);
    } catch (error) {
      console.log('Error fetching profiles:', error);
      setError('Failed to load profiles. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProfiles(1, true);
  }, [userId]);

  const loadMore = () => {
    if (!loadingMore && hasMore && !loading) {
      setLoadingMore(true);
      fetchProfiles(page + 1);
    }
  };

  const handleLikeProfile = async (likedUserId) => {
    try {
      const response = await api.post('/like-profile', {
        userId,
        likedUserId,
        type: 'profile'
      });
      
      if (response.data.isMatch) {
        const matchedProfile = profiles.find(p => p.userId === likedUserId);
        Alert.alert(
          "It's a Match! 🎉",
          `You and ${matchedProfile?.firstName || 'this user'} have liked each other.`,
          [
            { text: "Keep Swiping", style: "cancel" },
            { 
              text: "Send Message", 
              onPress: () => navigation.navigate('Matches') 
            }
          ]
        );
      }
      
      setProfiles(prev => prev.filter(profile => profile.userId !== likedUserId));
      
      // If we filtered out all items on current screen, try loading more
      if (profiles.length <= 3 && hasMore) {
        loadMore();
      }
    } catch (error) {
      console.log('Error liking profile:', error);
      Alert.alert('Error', 'Failed to like profile. Please try again.');
    }
  };

  const handleSendRose = async (likedUserId) => {
    try {
      const response = await api.post('/send-rose', {
        userId,
        likedUserId
      });
      
      Alert.alert('Rose Sent! 🌹', 'Your rose has been sent to the top of their list.');
      
      if (response.data.isMatch) {
        const matchedProfile = profiles.find(p => p.userId === likedUserId);
        Alert.alert(
          "It's a Match! 🎉",
          `You and ${matchedProfile?.firstName || 'this user'} matched via Rose!`,
          [
            { text: "Keep Swiping", style: "cancel" },
            { 
              text: "Send Message", 
              onPress: () => navigation.navigate('Matches') 
            }
          ]
        );
      }
      
      setProfiles(prev => prev.filter(profile => profile.userId !== likedUserId));
    } catch (error) {
      console.log('Error sending rose:', error);
      if (error.response?.status === 403) {
        Alert.alert('No Roses', 'You are out of roses. Would you like to buy more?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Buy Roses', onPress: () => navigation.navigate('Payment') }
        ]);
      } else {
        Alert.alert('Error', 'Failed to send rose. Please try again.');
      }
    }
  };

  const handleDislikeProfile = async (dislikedUserId) => {
    try {
      // Optimistic UI update
      setProfiles(prev => prev.filter(profile => profile.userId !== dislikedUserId));

      await api.post('/dislike-profile', {
        userId,
        dislikedUserId
      });

      if (profiles.length <= 3 && hasMore) {
        loadMore();
      }
    } catch (error) {
      console.log('Error disliking profile:', error);
      // We don't alert here to not interrupt flow, but ideally we'd revert UI or retry
    }
  };

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color="#ff6b9d" />
      </View>
    );
  };

  const handleUndo = async () => {
    if (!isHingeX) {
      Alert.alert('HingeX Feature', 'Undo is only available for HingeX subscribers.');
      return;
    }

    try {
      const response = await api.post('/undo-like', { userId });
      Alert.alert('Success', 'Last action undone. The profile will appear again soon.');
      onRefresh(); // Refresh to show the undone profile
    } catch (error) {
      console.log('Error undoing action:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to undo action.');
    }
  };

  const renderProfile = ({ item }) => (
    <TouchableOpacity 
      activeOpacity={0.9}
      style={styles.profileCard}
      onPress={() => navigation.navigate('ProfileDetail', { profile: item })}
    >
      <Image 
        source={{uri: item.imageUrls?.[0] || 'https://picsum.photos/400/400'}} 
        style={styles.profileImage} 
      />
      <View style={styles.profileInfo}>
        <View style={styles.nameRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.name}>{item.firstName}, {item.age}</Text>
            {item.verified && (
              <MaterialIcons name="verified" size={18} color="#00B2FF" style={{ marginLeft: 5 }} />
            )}
          </View>
          <Text style={styles.compatibilityScore}>{Math.round(item.compatibilityScore * 100)}% Match</Text>
        </View>
        <Text style={styles.location}>{item.location || 'Nearby'}</Text>
        <Text style={styles.description} numberOfLines={3}>
          {Array.isArray(item.prompts) && item.prompts.length > 0 ? item.prompts[0].answer : 'No description available'}
        </Text>
        <View style={styles.profileStats}>
          <Text style={styles.stat}>📷 {item.imageUrls?.length || 0} photos</Text>
          <Text style={styles.stat}>📊 {item.profileCompleteness || 0}% complete</Text>
        </View>
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={styles.dislikeButton}
          onPress={() => handleDislikeProfile(item.userId)}
        >
          <Text style={styles.dislikeText}>✕</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.roseButton}
          onPress={() => handleSendRose(item.userId)}
        >
          <Text style={styles.roseText}>🌹</Text>
        </TouchableOpacity>

        {isHingeX && (
          <TouchableOpacity 
            style={styles.undoButton}
            onPress={handleUndo}
          >
            <Text style={styles.undoText}>↺</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity 
          style={styles.likeButton}
          onPress={() => handleLikeProfile(item.userId)}
        >
          <Text style={styles.likeText}>❤️</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  if (loading && page === 1) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#ff6b9d" />
        <Text style={styles.loadingText}>Finding your matches...</Text>
      </View>
    );
  }

  if (error && profiles.length === 0) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => fetchProfiles(1, true)}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Discover</Text>
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => navigation.navigate('DiscoverySettings')}
        >
          <Text style={styles.filterText}>Filters</Text>
        </TouchableOpacity>
      </View>
      
      <TouchableOpacity 
        style={styles.subscriptionButton} 
        onPress={() => navigation.navigate('Subscription')}
      >
        <Text style={styles.subscriptionButtonText}>⭐ Upgrade to Premium</Text>
      </TouchableOpacity>

      <FlatList
        data={profiles}
        renderItem={renderProfile}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#ff6b9d']} />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No more profiles</Text>
            <Text style={styles.emptySubtext}>Try adjusting your filters or check back later!</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 15,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    marginBottom: 5,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  filterButton: {
    padding: 8,
  },
  filterText: {
    color: '#ff6b9d',
    fontWeight: '600',
    fontSize: 16,
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    marginBottom: 20,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: 400,
  },
  profileInfo: {
    padding: 15,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  name: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  compatibilityScore: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    backgroundColor: '#ff6b9d',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  location: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    color: '#444',
    lineHeight: 22,
  },
  profileStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  stat: {
    fontSize: 13,
    color: '#888',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingBottom: 15,
    gap: 30,
  },
  dislikeButton: {
    backgroundColor: '#fff',
    width: 65,
    height: 65,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  dislikeText: {
    fontSize: 30,
    color: '#ff6b6b',
  },
  roseButton: {
    backgroundColor: '#fff',
    width: 65,
    height: 65,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  roseText: {
    fontSize: 30,
  },
  likeButton: {
    backgroundColor: '#fff',
    width: 65,
    height: 65,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  likeText: {
    fontSize: 30,
  },
  undoButton: {
    backgroundColor: '#fff',
    width: 65,
    height: 65,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  undoText: {
    fontSize: 30,
    color: '#4dabf7',
  },
  emptyContainer: {
    paddingTop: 100,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
  },
  subscriptionButton: {
    backgroundColor: '#FFF9C4',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    alignSelf: 'center',
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#FBC02D',
  },
  subscriptionButtonText: {
    color: '#F57F17',
    fontWeight: 'bold',
    fontSize: 14,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#ff6b6b',
    textAlign: 'center',
    paddingHorizontal: 40,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#ff6b9d',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
});

export default HomeScreen;