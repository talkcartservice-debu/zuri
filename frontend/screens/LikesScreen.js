import React, { useState, useContext, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const LikesScreen = ({ navigation }) => {
  const [likes, setLikes] = useState([]);
  const [isPremium, setIsPremium] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { userId } = useContext(AuthContext);

  useEffect(() => {
    fetchReceivedLikes();
  }, [userId]);

  const fetchReceivedLikes = async () => {
    try {
      if (!userId) {
        setLoading(false);
        return;
      }
      
      const response = await api.get(`/received-likes/${userId}`);
      setLikes(response.data.receivedLikes || []);
      setIsPremium(response.data.isPremium || false);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching likes:', error);
      Alert.alert('Error', 'Failed to load likes');
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReceivedLikes();
    setRefreshing(false);
  };

  const handleAcceptLike = async (like) => {
    try {
      if (!userId) {
        Alert.alert('Error', 'Authentication failed. Please log in again.');
        return;
      }
      
      const selectedUserId = like.user?.userId;
      
      await api.post('/create-match', {
        currentUserId: userId,
        selectedUserId
      });
      
      Alert.alert('Match!', 'You have created a match!');
      // Refresh likes
      fetchReceivedLikes();
    } catch (error) {
      console.log('Error creating match:', error);
      Alert.alert('Error', 'Failed to create match');
    }
  };

  const handleSendRose = async (targetUserId) => {
    try {
      if (!userId) {
        Alert.alert('Error', 'Authentication failed. Please log in again.');
        return;
      }
      
      await api.post('/send-rose', {
        userId: userId,
        likedUserId: targetUserId
      });
      
      Alert.alert('Rose Sent!', 'You sent a rose!');
    } catch (error) {
      console.log('Error sending rose:', error);
      Alert.alert('Error', 'Failed to send rose');
    }
  };

  const renderLike = ({ item }) => {
    const isBlurred = item.user?.isBlurred;

    return (
      <TouchableOpacity 
        style={styles.likeCard}
        onPress={() => {
          if (isBlurred) {
            navigation.navigate('Subscription');
          } else {
            navigation.navigate('ProfileDetail', { userId: item.user.userId });
          }
        }}
      >
        <Image 
          source={{uri: (item.user && Array.isArray(item.user.imageUrls) && item.user.imageUrls.length > 0) ? item.user.imageUrls[0] : 'https://picsum.photos/100/100'}} 
          style={styles.avatar}
          blurRadius={isBlurred ? 15 : 0}
        />
        <View style={styles.likeInfo}>
          <Text style={styles.name}>{(item.user && item.user.firstName) || 'Unknown'}</Text>
          <Text style={styles.type}>Liked your {item.type || 'profile'}</Text>
          {item.comment && !isBlurred && <Text style={styles.comment}>{item.comment}</Text>}
          {isBlurred && <Text style={styles.premiumHint}>Subscribe to see who liked you</Text>}
        </View>
        {!isBlurred && (
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={styles.acceptButton}
              onPress={() => handleAcceptLike(item)}
            >
              <Text style={styles.acceptButtonText}>Match</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.roseButton}
              onPress={() => handleSendRose((item.user && item.user.userId) || '')}
            >
              <Text style={styles.roseButtonText}>Rose</Text>
            </TouchableOpacity>
          </View>
        )}
        {isBlurred && (
          <View style={styles.lockContainer}>
            <Text style={styles.lockIcon}>🔒</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#ff6b9d" />
        <Text style={styles.loadingText}>Loading likes...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Received Likes</Text>
      <TouchableOpacity 
        style={styles.subscriptionButton} 
        onPress={() => navigation.navigate('Payment')}
      >
        <Text style={styles.subscriptionButtonText}>Buy More Roses</Text>
      </TouchableOpacity>
      {likes.length > 0 ? (
        <FlatList
          data={likes}
          renderItem={renderLike}
          keyExtractor={(item) => item.userId || Math.random().toString()}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#ff6b9d']} />
          }
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No likes yet</Text>
          <Text style={styles.emptySubtext}>Keep engaging to receive more likes!</Text>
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
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#666',
  },
  listContainer: {
    paddingBottom: 20,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },
  likeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 15,
  },
  likeInfo: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  type: {
    fontSize: 14,
    color: '#666',
    marginTop: 3,
  },
  comment: {
    fontSize: 12,
    color: '#999',
    marginTop: 5,
    fontStyle: 'italic',
  },
  premiumHint: {
    fontSize: 12,
    color: '#ff6b9d',
    marginTop: 5,
    fontWeight: 'bold',
  },
  lockContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  lockIcon: {
    fontSize: 20,
  },
  actionButtons: {
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginBottom: 5,
  },
  acceptButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  roseButton: {
    backgroundColor: '#ff6b9d',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  roseButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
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

export default LikesScreen;