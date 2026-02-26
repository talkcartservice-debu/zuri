import React, { useContext, useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  Dimensions,
  Alert,
  ActivityIndicator
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { AuthContext } from '../AuthContext';
import api from '../utils/api';

const { width } = Dimensions.get('window');

const ProfileDetailScreen = ({ route, navigation }) => {
  const { profile: initialProfile, userId: targetUserId } = route.params;
  const { userId: currentUserId } = useContext(AuthContext);
  const [profile, setProfile] = useState(initialProfile || null);
  const [loading, setLoading] = useState(!initialProfile);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    if (!profile && targetUserId) {
      fetchProfile();
    }
  }, [targetUserId]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/user-info?userId=${targetUserId}`);
      if (response.data && response.data.user) {
        setProfile(response.data.user);
      } else {
        Alert.alert('Error', 'Profile not found');
        navigation.goBack();
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      Alert.alert('Error', 'Failed to load profile');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleScroll = (event) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    const index = event.nativeEvent.contentOffset.x / slideSize;
    setActiveImageIndex(Math.round(index));
  };

  const handleLike = async () => {
    if (!profile) return;
    try {
      await api.post('/like-profile', {
        userId: currentUserId,
        likedUserId: profile.userId,
        type: 'profile'
      });
      Alert.alert('Success', `You liked ${profile.firstName}!`);
      navigation.goBack();
    } catch (error) {
      console.log('Error liking profile:', error);
      Alert.alert('Error', 'Failed to like profile. Please try again.');
    }
  };

  const handleSendRose = async () => {
    if (!profile) return;
    try {
      const response = await api.post('/send-rose', {
        userId: currentUserId,
        likedUserId: profile.userId
      });
      
      Alert.alert('Rose Sent! 🌹', 'Your rose has been sent to the top of their list.');
      
      if (response.data.isMatch) {
        Alert.alert("It's a Match! 🎉", `You matched with ${profile.firstName} via Rose!`, [
          { text: "Keep Swiping", style: "cancel" },
          { text: "Send Message", onPress: handleMessage }
        ]);
      }
      navigation.goBack();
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

  const handleDislike = async () => {
    if (!profile) return;
    try {
      await api.post('/dislike-profile', {
        userId: currentUserId,
        dislikedUserId: profile.userId
      });
      navigation.goBack();
    } catch (error) {
      console.log('Error disliking profile:', error);
      Alert.alert('Error', 'Failed to dislike profile.');
    }
  };

  const handleMessage = () => {
    if (!profile) return;
    navigation.navigate('ChatDetail', { 
      receiverId: profile.userId, 
      receiverName: profile.firstName 
    });
  };

  if (loading || !profile) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#ff6b9d" />
      </View>
    );
  }
  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Image Carousel (Simplified) */}
        <View>
          <ScrollView 
            horizontal 
            pagingEnabled 
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            style={styles.imageScroll}
          >
            {profile.imageUrls?.map((url, index) => (
              <Image key={index} source={{ uri: url }} style={styles.image} />
            )) || <Image source={{ uri: 'https://via.placeholder.com/400' }} style={styles.image} />}
          </ScrollView>
          
          {/* Pagination Dots */}
          {profile.imageUrls?.length > 1 && (
            <View style={styles.paginationDots}>
              {profile.imageUrls.map((_, index) => (
                <View 
                  key={index} 
                  style={[
                    styles.dot, 
                    activeImageIndex === index ? styles.activeDot : styles.inactiveDot
                  ]} 
                />
              ))}
            </View>
          )}
        </View>

        {/* Back Button */}
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>

        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.nameContainer}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{profile.firstName}, {profile.age}</Text>
                {profile.verified && (
                  <Ionicons name="checkmark-circle" size={22} color="#00B2FF" style={styles.verifiedIcon} />
                )}
              </View>
              <Text style={styles.location}>📍 {profile.location || 'Nearby'}</Text>
            </View>
            <View style={styles.scoreContainer}>
              <Text style={styles.scoreText}>{Math.round(profile.compatibilityScore * 100)}%</Text>
              <Text style={styles.scoreLabel}>Match</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>About Me</Text>
          <Text style={styles.bio}>
            {profile.bio || 'I love exploring new places and meeting interesting people. Looking for someone to share adventures with!'}
          </Text>

          {profile.prompts?.map((prompt, index) => (
            <View key={index} style={styles.promptContainer}>
              <Text style={styles.promptQuestion}>{prompt.question}</Text>
              <Text style={styles.promptAnswer}>{prompt.answer}</Text>
            </View>
          ))}

          <View style={styles.detailsContainer}>
            <Text style={styles.sectionTitle}>Details</Text>
            <View style={styles.detailRow}>
              <Ionicons name="school-outline" size={20} color="#666" />
              <Text style={styles.detailText}>{profile.education || 'Not specified'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="briefcase-outline" size={20} color="#666" />
              <Text style={styles.detailText}>{profile.jobTitle || 'Not specified'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="wine-outline" size={20} color="#666" />
              <Text style={styles.detailText}>{profile.drinking || 'Socially'}</Text>
            </View>
          </View>
          
          {/* Spacer for buttons */}
          <View style={{ height: 100 }} />
        </View>
      </ScrollView>

      {/* Floating Action Buttons */}
      <View style={styles.floatingActions}>
        {!profile.matches?.includes(currentUserId) && (
          <TouchableOpacity 
            style={[styles.actionBtn, styles.dislikeBtn]}
            onPress={handleDislike}
          >
            <Ionicons name="close" size={30} color="#ff6b6b" />
          </TouchableOpacity>
        )}

        {!profile.matches?.includes(currentUserId) && (
          <TouchableOpacity 
            style={[styles.actionBtn, styles.roseBtn]}
            onPress={handleSendRose}
          >
            <Text style={{ fontSize: 24 }}>🌹</Text>
          </TouchableOpacity>
        )}

        {profile.matches?.includes(currentUserId) ? (
          <TouchableOpacity 
            style={[styles.actionBtn, styles.messageBtn]}
            onPress={handleMessage}
          >
            <Ionicons name="chatbubble" size={30} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={[styles.actionBtn, styles.likeBtn]}
            onPress={handleLike}
          >
            <Ionicons name="heart" size={35} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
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
  imageScroll: {
    width: width,
    height: width * 1.2,
  },
  image: {
    width: width,
    height: width * 1.2,
    resizeMode: 'cover',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -30,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  location: {
    fontSize: 16,
    color: '#666',
    marginTop: 5,
  },
  scoreContainer: {
    backgroundColor: '#ffe6f0',
    padding: 10,
    borderRadius: 15,
    alignItems: 'center',
    minWidth: 70,
  },
  scoreText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff6b9d',
  },
  scoreLabel: {
    fontSize: 10,
    color: '#ff6b9d',
    textTransform: 'uppercase',
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  bio: {
    fontSize: 16,
    color: '#444',
    lineHeight: 24,
    marginBottom: 25,
  },
  promptContainer: {
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 15,
    marginBottom: 20,
  },
  promptQuestion: {
    fontSize: 14,
    color: '#888',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  promptAnswer: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    lineHeight: 26,
  },
  detailsContainer: {
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailText: {
    fontSize: 16,
    color: '#555',
    marginLeft: 15,
  },
  floatingActions: {
    position: 'absolute',
    bottom: 30,
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 20,
  },
  actionBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  dislikeBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ff6b6b',
  },
  roseBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
  },
  likeBtn: {
    backgroundColor: '#ff6b9d',
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  messageBtn: {
    backgroundColor: '#4CAF50',
    width: 70,
    height: 70,
    borderRadius: 35,
  },
});

export default ProfileDetailScreen;