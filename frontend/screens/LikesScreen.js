import React, { useState, useEffect, useContext } from 'react';
import { 
  View, 
  Text, 
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  Alert
} from 'react-native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const LikesScreen = ({ navigation }) => {
  const [likes, setLikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const { token } = useContext(AuthContext);

  useEffect(() => {
    fetchReceivedLikes();
  }, []);

  const fetchReceivedLikes = async () => {
    try {
      // Extract user ID from token (simple implementation)
      const payload = JSON.parse(atob(token.split('.')[1]));
      const userId = payload.userId;
      
      const response = await api.get(`/received-likes/${userId}`);
      setLikes(response.data.receivedLikes || []);
      setLoading(false);
    } catch (error) {
      console.log('Error fetching likes:', error);
      setLoading(false);
    }
  };

  const handleAcceptLike = async (like) => {
    try {
      // Extract user ID from token (simple implementation)
      const payload = JSON.parse(atob(token.split('.')[1]));
      const currentUserId = payload.userId;
      const selectedUserId = like.user?.userId;
      
      await api.post('/create-match', {
        currentUserId,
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

  const handleSendRose = async (userId) => {
    try {
      // Extract user ID from token (simple implementation)
      const payload = JSON.parse(atob(token.split('.')[1]));
      const currentUserId = payload.userId;
      
      await api.post('/send-rose', {
        userId: currentUserId,
        likedUserId: userId
      });
      
      Alert.alert('Rose Sent!', 'You sent a rose!');
    } catch (error) {
      console.log('Error sending rose:', error);
      Alert.alert('Error', 'Failed to send rose');
    }
  };

  const renderLike = ({ item }) => (
    <View style={styles.likeCard}>
      <Image 
        source={{uri: item.user?.imageUrls?.[0] || 'https://via.placeholder.com/100'}} 
        style={styles.avatar} 
      />
      <View style={styles.likeInfo}>
        <Text style={styles.name}>{item.user?.firstName || 'Unknown'}</Text>
        <Text style={styles.type}>Liked your {item.type || 'profile'}</Text>
        {item.comment && <Text style={styles.comment}>{item.comment}</Text>}
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={styles.acceptButton}
          onPress={() => handleAcceptLike(item)}
        >
          <Text style={styles.acceptButtonText}>Match</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.roseButton}
          onPress={() => handleSendRose(item.user?.userId)}
        >
          <Text style={styles.roseButtonText}>Rose</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading likes...</Text>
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