import React, { useState, useEffect, useContext } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet,
  Alert,
  ScrollView,
  Image,
  Modal,
  Switch,
  FlatList,
  ActivityIndicator
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';

const ProfileScreen = ({ navigation }) => {
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    email: '',
    gender: '',
    dateOfBirth: '',
    location: '',
    hometown: '',
    workPlace: '',
    jobTitle: '',
    datingPreferences: [],
    lookingFor: '',
    imageUrls: [],
    prompts: [],
    interests: [],
    socialLinks: {
      instagram: '',
      tiktok: '',
      spotify: ''
    },
    bio: '',
    verified: false,
    showOnlineStatus: true,
    distancePreference: 50
  });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showPromptsModal, setShowPromptsModal] = useState(false);
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(null);
  const [newPromptAnswer, setNewPromptAnswer] = useState('');
  const [showInterestsModal, setShowInterestsModal] = useState(false);
  const [profileStats, setProfileStats] = useState({
    views: 0,
    likesReceived: 0,
    matches: 0,
    lastActive: null
  });
  const { token, userId, logout, isPremium } = useContext(AuthContext);

  useEffect(() => {
    if (token) {
      fetchProfile();
    }
    requestCameraPermissions();
  }, [token]);

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you absolutely sure? This will permanently delete all your data, matches, and messages. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              if (!userId) {
                Alert.alert('Error', 'User ID not found. Please log in again.');
                return;
              }
              await api.delete(`/account/${userId}`);
              logout();
            } catch (error) {
              console.error('Delete account error:', error);
              Alert.alert('Error', 'Failed to delete account. Please try again.');
            }
          }
        }
      ]
    );
  };

  const requestCameraPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Sorry', 'We need camera roll permissions to make this work!');
    }
  };

  const pickImage = async () => {
    // Limit to 6 images
    if (profile.imageUrls.length >= 6) {
      Alert.alert('Limit Reached', 'You can only add up to 6 profile pictures');
      return;
    }
    
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      uploadImage(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri) => {
    setUploading(true);
    try {
      console.log('Starting image upload for:', uri);
      
      // Convert URI to blob
      const response = await fetch(uri);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`);
      }
      const blob = await response.blob();
      console.log('Image converted to blob, size:', blob.size);
      
      // Create FormData
      const formData = new FormData();
      formData.append('image', blob, 'profile.jpg');
      
      // Upload to server
      console.log('Uploading to server...');
      const uploadResponse = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      console.log('Upload response:', uploadResponse.data);
      
      if (!uploadResponse.data || !uploadResponse.data.url) {
        throw new Error('Invalid upload response');
      }
      
      // Update profile with new image URL
      const imageUrl = uploadResponse.data.url;
      const updatedImageUrls = [...profile.imageUrls, imageUrl];
      setProfile({...profile, imageUrls: updatedImageUrls});
      
      Alert.alert('Success', 'Profile picture uploaded and added!');
    } catch (error) {
      console.error('Upload error details:', {
        message: error.message,
        stack: error.stack,
        response: error.response?.data
      });
      Alert.alert('Error', `Failed to upload image: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index) => {
    const updatedImages = profile.imageUrls.filter((_, i) => i !== index);
    setProfile({...profile, imageUrls: updatedImages});
  };

  // Calculate profile completeness
  const calculateProfileCompleteness = () => {
    const fields = [
      profile.firstName,
      profile.lastName,
      profile.gender,
      profile.dateOfBirth,
      profile.location,
      profile.bio,
      profile.imageUrls.length > 0,
      profile.prompts.length > 0,
      profile.interests.length > 0
    ];
    const filledFields = fields.filter(field => field && field !== '').length;
    return Math.round((filledFields / fields.length) * 100);
  };

  // Handle prompt selection and editing
  const openPromptModal = (index = null) => {
    setSelectedPromptIndex(index);
    setNewPromptAnswer(index !== null ? profile.prompts[index]?.answer || '' : '');
    setShowPromptsModal(true);
  };

  const savePrompt = () => {
    if (!newPromptAnswer.trim()) {
      Alert.alert('Error', 'Please enter an answer');
      return;
    }
    
    const promptQuestions = [
      "What's your ideal weekend look like?",
      "What are you passionate about?",
      "What's the best advice you've ever received?",
      "What's your go-to karaoke song?",
      "If you could have dinner with anyone, who would it be?"
    ];
    
    const newPrompt = {
      question: selectedPromptIndex !== null ? 
        profile.prompts[selectedPromptIndex]?.question || promptQuestions[selectedPromptIndex] :
        promptQuestions[profile.prompts.length] || "Tell us something interesting about yourself",
      answer: newPromptAnswer.trim()
    };
    
    let updatedPrompts;
    if (selectedPromptIndex !== null) {
      updatedPrompts = [...profile.prompts];
      updatedPrompts[selectedPromptIndex] = newPrompt;
    } else {
      updatedPrompts = [...profile.prompts, newPrompt];
    }
    
    setProfile({...profile, prompts: updatedPrompts});
    setShowPromptsModal(false);
    setNewPromptAnswer('');
    setSelectedPromptIndex(null);
  };

  // Interest management
  const availableInterests = [
    'Photography', 'Travel', 'Cooking', 'Fitness', 'Music', 'Art',
    'Reading', 'Gaming', 'Sports', 'Movies', 'Dancing', 'Hiking',
    'Technology', 'Fashion', 'Food', 'Animals', 'Yoga', 'Writing'
  ];

  const toggleInterest = (interest) => {
    const updatedInterests = profile.interests.includes(interest)
      ? profile.interests.filter(i => i !== interest)
      : [...profile.interests, interest];
    setProfile({...profile, interests: updatedInterests});
  };

  // Social media validation
  const validateSocialLink = (platform, url) => {
    if (!url.trim()) return true;
    
    const patterns = {
      instagram: /^@?[a-zA-Z0-9._]+$/,
      tiktok: /^@?[a-zA-Z0-9._]+$/,
      spotify: /^(https?:\/\/)?(open\.|play\.)?spotify\.com\/.+$/
    };
    
    return patterns[platform]?.test(url) || false;
  };

  // Mock profile stats (would come from backend in real app)
  const getMockProfileStats = () => {
    return {
      views: Math.floor(Math.random() * 1000) + 50,
      likesReceived: Math.floor(Math.random() * 200) + 10,
      matches: Math.floor(Math.random() * 50) + 5,
      lastActive: new Date(Date.now() - Math.random() * 86400000).toISOString()
    };
  };

  const fetchProfileStats = async (userId) => {
    try {
      const response = await api.get(`/profile-stats/${userId}`);
      setProfileStats(response.data);
    } catch (error) {
      console.error('Error fetching profile stats:', error);
    }
  };

  const fetchProfile = async () => {
    try {
      console.log('Fetching profile...');
      
      if (!userId) {
        console.log('[ProfileScreen] No userId found, skipping fetch');
        setLoading(false);
        return;
      }

      console.log('Fetching profile for user:', userId);
      
      const response = await api.get(`/user-info?userId=${userId}`);
      console.log('Profile fetch response:', response.data);
      
      const userData = response.data.user || {};
      setProfile({
        ...userData,
        interests: userData.interests || [],
        socialLinks: userData.socialLinks || { instagram: '', tiktok: '', spotify: '' },
        bio: userData.bio || '',
        verified: userData.verified || false,
        showOnlineStatus: userData.showOnlineStatus !== undefined ? userData.showOnlineStatus : true,
        distancePreference: userData.distancePreference || 50
      });
      
      await fetchProfileStats(userId);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching profile:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });
      
      let errorMessage = 'Failed to load profile';
      if (error.response?.status === 401) {
        errorMessage = 'Authentication failed. Please log in again.';
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      }
      
      Alert.alert('Error', errorMessage);
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      console.log('Saving profile:', profile);
      
      if (!userId) {
        Alert.alert('Error', 'Authentication failed. Please log in again.');
        return;
      }
      
      console.log('Updating profile for user:', userId);
      
      const updatedProfile = {
        ...profile,
        verified: isPremium ? true : profile.verified
      };
      
      const response = await api.put(`/update-profile/${userId}`, updatedProfile);
      console.log('Profile update response:', response.data);
      
      // Update local state with server response to ensure consistency
      if (response.data.user) {
        setProfile({
          ...response.data.user,
          interests: response.data.user.interests || profile.interests,
          socialLinks: response.data.user.socialLinks || profile.socialLinks,
          bio: response.data.user.bio || profile.bio
        });
      }
      
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      console.error('Profile save error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        stack: error.stack
      });
      
      let errorMessage = 'Failed to update profile';
      if (error.response) {
        if (error.response.status === 401) {
          errorMessage = 'Authentication failed. Please log in again.';
        } else if (error.response.status === 404) {
          errorMessage = 'User not found.';
        } else if (error.response.data?.error) {
          errorMessage = error.response.data.error;
        } else if (error.response.data?.message) {
          errorMessage = error.response.data.message;
        }
      } else if (error.request) {
        errorMessage = 'Network error. Please check your connection.';
      }
      
      Alert.alert('Error', errorMessage);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#ff6b9d" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Profile Header Section */}
      <View style={styles.headerSection}>
        <View style={styles.avatarContainer}>
          <Image 
            source={{ uri: profile.imageUrls[0] || 'https://picsum.photos/400/400' }} 
            style={styles.mainAvatar}
            resizeMode="cover"
          />
          {profile.verified && (
            <View style={styles.verifiedBadge}>
              <MaterialIcons name="verified" size={20} color="#00B2FF" />
            </View>
          )}
        </View>
        <View style={styles.nameRow}>
          <Text style={styles.userName}>{profile.firstName} {profile.lastName}</Text>
          {profile.verified && (
            <MaterialIcons name="verified" size={22} color="#00B2FF" style={styles.nameVerifiedIcon} />
          )}
        </View>
        <Text style={styles.userLocation}>{profile.location || 'Location not set'}</Text>
        
        <View style={styles.profileStatsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{profileStats.views}</Text>
            <Text style={styles.statLabel}>Views</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{profileStats.likesReceived}</Text>
            <Text style={styles.statLabel}>Likes</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{profileStats.matches}</Text>
            <Text style={styles.statLabel}>Matches</Text>
          </View>
        </View>
      </View>

      {/* Profile Completeness Meter */}
      <View style={styles.completenessCard}>
        <View style={styles.completenessHeader}>
          <Text style={styles.completenessTitle}>Profile Strength</Text>
          <Text style={styles.completenessPercent}>{calculateProfileCompleteness()}%</Text>
        </View>
        <View style={styles.progressBarContainer}>
          <View 
            style={[
              styles.progressBar, 
              { width: `${calculateProfileCompleteness()}%` },
              { backgroundColor: calculateProfileCompleteness() > 70 ? '#4CAF50' : 
                                calculateProfileCompleteness() > 40 ? '#FF9800' : '#F44336' }
            ]}
          />
        </View>
        <Text style={styles.completenessTip}>
          {calculateProfileCompleteness() > 80 ? 'Excellent! Your profile is very attractive to others.' :
           calculateProfileCompleteness() > 50 ? 'Good start! Add more details to increase your matches.' :
           'Complete your profile to get more matches!'}
        </Text>
      </View>
      
      {/* Profile Pictures Section */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📸 Photos</Text>
          <Text style={styles.photoCounter}>{profile.imageUrls.length}/6</Text>
        </View>
        
        <View style={styles.imagesContainer}>
          {profile.imageUrls && profile.imageUrls.map((imageUrl, index) => (
            <View key={index} style={styles.imageWrapper}>
              <Image 
                source={{ uri: imageUrl }} 
                style={styles.profileImage}
                resizeMode="cover"
                onLoad={() => console.log(`Image ${index} loaded successfully: ${imageUrl}`)}
                onError={(error) => console.error(`Image ${index} failed to load:`, error.nativeEvent.error)}
              />
              <TouchableOpacity 
                style={styles.removeImageButton} 
                onPress={() => removeImage(index)}
              >
                <MaterialIcons name="close" size={16} color="white" />
              </TouchableOpacity>
            </View>
          ))}
          
          {uploading && (
            <View style={[styles.imageWrapper, styles.loadingImageWrapper]}>
              <View style={styles.loadingIndicator}>
                <ActivityIndicator size="small" color="#ff6b9d" />
                <Text style={styles.loadingText}>Uploading...</Text>
              </View>
            </View>
          )}
          
          {profile.imageUrls.length < 6 && (
            <TouchableOpacity 
              style={[styles.addImageButton, uploading && styles.disabledButton]} 
              onPress={pickImage}
              disabled={uploading}
            >
              {uploading ? (
                <MaterialIcons name="autorenew" size={32} color="#666" />
              ) : (
                <MaterialIcons name="add-a-photo" size={32} color="#666" />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
      
      {/* Bio Section */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>📝 About Me</Text>
        <TextInput
          style={styles.textArea}
          placeholder="Tell people a bit about yourself... What makes you unique?"
          value={profile.bio}
          onChangeText={(text) => setProfile({...profile, bio: text})}
          multiline
          numberOfLines={4}
          maxLength={500}
        />
        <Text style={styles.charCount}>{profile.bio.length}/500</Text>
      </View>

      {/* Interactive Prompts Section */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>💡 Quick Prompts</Text>
          <TouchableOpacity onPress={() => openPromptModal()}>
            <MaterialIcons name="add-circle-outline" size={24} color="#ff6b9d" />
          </TouchableOpacity>
        </View>
        
        {profile.prompts && profile.prompts.map((prompt, index) => (
          <TouchableOpacity 
            key={index} 
            style={styles.promptCard}
            onPress={() => openPromptModal(index)}
          >
            <Text style={styles.promptQuestion}>{prompt.question}</Text>
            <Text style={styles.promptAnswer}>{prompt.answer}</Text>
            <MaterialIcons name="edit" size={16} color="#999" style={styles.editIcon} />
          </TouchableOpacity>
        ))}
        
        {profile.prompts.length === 0 && (
          <TouchableOpacity 
            style={styles.emptyPromptCard}
            onPress={() => openPromptModal()}
          >
            <MaterialIcons name="lightbulb-outline" size={32} color="#ccc" />
            <Text style={styles.emptyPromptText}>Add your first prompt to stand out!</Text>
            <Text style={styles.emptyPromptSubtext}>People love getting to know you through fun questions</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Interests Section */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🎯 Interests</Text>
          <TouchableOpacity onPress={() => setShowInterestsModal(true)}>
            <MaterialIcons name="edit" size={20} color="#666" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.interestsContainer}>
          {profile.interests.length > 0 ? (
            profile.interests.map((interest, index) => (
              <View key={index} style={styles.interestChip}>
                <Text style={styles.interestText}>{interest}</Text>
              </View>
            ))
          ) : (
            <TouchableOpacity 
              style={styles.addInterestsButton}
              onPress={() => setShowInterestsModal(true)}
            >
              <Text style={styles.addInterestsText}>+ Add your interests</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Social Media Links */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>📱 Social Links</Text>
        
        <View style={styles.socialLinkContainer}>
          <FontAwesome name="instagram" size={20} color="#E1306C" />
          <TextInput
            style={styles.socialInput}
            placeholder="@username"
            value={profile.socialLinks.instagram}
            onChangeText={(text) => setProfile({
              ...profile, 
              socialLinks: {...profile.socialLinks, instagram: text}
            })}
          />
        </View>
        
        <View style={styles.socialLinkContainer}>
          <FontAwesome name="music" size={20} color="#1DB954" />
          <TextInput
            style={styles.socialInput}
            placeholder="Spotify profile link"
            value={profile.socialLinks.spotify}
            onChangeText={(text) => setProfile({
              ...profile, 
              socialLinks: {...profile.socialLinks, spotify: text}
            })}
            keyboardType="url"
          />
        </View>
      </View>
      
      {/* Action Buttons */}
      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity style={styles.saveButton} onPress={handleSaveProfile}>
          <MaterialIcons name="save" size={20} color="white" />
          <Text style={styles.saveButtonText}>Save Changes</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.refreshButton} 
          onPress={fetchProfile}
        >
          <MaterialIcons name="refresh" size={20} color="white" />
          <Text style={styles.refreshButtonText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.premiumSection}>
        <Text style={styles.premiumTitle}>💎 Premium Features</Text>
        <View style={styles.premiumFeaturesGrid}>
          <TouchableOpacity 
            style={styles.premiumFeatureCard}
            onPress={() => navigation.navigate('Subscription')}
          >
            <MaterialIcons name="star" size={24} color="#FFD700" />
            <Text style={styles.premiumFeatureText}>Boost Profile</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.premiumFeatureCard}
            onPress={() => navigation.navigate('Payment')}
          >
            <MaterialIcons name="local-florist" size={24} color="#ff6b9d" />
            <Text style={styles.premiumFeatureText}>Buy Roses</Text>
          </TouchableOpacity>
          
          <View style={styles.premiumFeatureCard}>
            <Ionicons name="eye-outline" size={24} color="#4CAF50" />
            <Text style={styles.premiumFeatureText}>See Who Liked You</Text>
          </View>
        </View>
      </View>

      {/* Account Settings */}
      <View style={styles.settingsSection}>
        <View style={styles.settingRow}>
          <View>
            <Text style={styles.settingLabel}>Show Online Status</Text>
            <Text style={styles.settingSubLabel}>Allow others to see when you're active</Text>
          </View>
          <Switch
            value={profile.showOnlineStatus}
            onValueChange={(value) => setProfile({...profile, showOnlineStatus: value})}
            trackColor={{ false: "#767577", true: "#ffb3cc" }}
            thumbColor={profile.showOnlineStatus ? "#ff6b9d" : "#f4f3f4"}
          />
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={logout}>
          <MaterialIcons name="exit-to-app" size={20} color="#666" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.deleteAccountButton} onPress={handleDeleteAccount}>
          <MaterialIcons name="delete-forever" size={20} color="#dc3545" />
          <Text style={styles.deleteAccountButtonText}>Delete Account</Text>
        </TouchableOpacity>
      </View>

      {/* Prompts Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showPromptsModal}
        onRequestClose={() => setShowPromptsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {selectedPromptIndex !== null ? 'Edit Prompt' : 'Add New Prompt'}
              </Text>
              <TouchableOpacity onPress={() => setShowPromptsModal(false)}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Your answer..."
              value={newPromptAnswer}
              onChangeText={setNewPromptAnswer}
              multiline
              numberOfLines={4}
              maxLength={200}
            />
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setShowPromptsModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.savePromptButton}
                onPress={savePrompt}
              >
                <Text style={styles.savePromptButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interests Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showInterestsModal}
        onRequestClose={() => setShowInterestsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Your Interests</Text>
              <TouchableOpacity onPress={() => setShowInterestsModal(false)}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={availableInterests}
              numColumns={2}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={[
                    styles.interestOption,
                    profile.interests.includes(item) && styles.selectedInterest
                  ]}
                  onPress={() => toggleInterest(item)}
                >
                  <Text style={[
                    styles.interestOptionText,
                    profile.interests.includes(item) && styles.selectedInterestText
                  ]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.doneButton}
                onPress={() => setShowInterestsModal(false)}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  headerSection: {
    backgroundColor: '#fff',
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 15,
  },
  mainAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#ff6b9d',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 5,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 2,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    gap: 5,
  },
  nameVerifiedIcon: {
    marginLeft: 2,
  },
  userLocation: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  profileStatsCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#f8f9fa',
    borderRadius: 15,
    padding: 15,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff6b9d',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  completenessCard: {
    backgroundColor: '#fff',
    margin: 15,
    padding: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  completenessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  completenessTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  completenessPercent: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ff6b9d',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#eee',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  completenessTip: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  sectionCard: {
    backgroundColor: '#fff',
    margin: 15,
    marginTop: 0,
    padding: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  photoCounter: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  imagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imageWrapper: {
    position: 'relative',
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  loadingImageWrapper: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingIndicator: {
    padding: 20,
  },
  loadingText: {
    color: '#666',
    fontSize: 14,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ff6b6b',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  addImageButton: {
    width: 100,
    height: 100,
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  disabledButton: {
    opacity: 0.6,
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 12,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  charCount: {
    alignSelf: 'flex-end',
    fontSize: 12,
    color: '#999',
    marginTop: 5,
  },
  promptCard: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#ff6b9d',
  },
  promptQuestion: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 5,
  },
  promptAnswer: {
    fontSize: 16,
    color: '#333',
    lineHeight: 22,
  },
  editIcon: {
    position: 'absolute',
    top: 15,
    right: 15,
  },
  emptyPromptCard: {
    backgroundColor: '#f8f9fa',
    padding: 25,
    borderRadius: 12,
    alignItems: 'center',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  emptyPromptText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 10,
    textAlign: 'center',
  },
  emptyPromptSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 5,
    textAlign: 'center',
  },
  interestsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestChip: {
    backgroundColor: '#ff6b9d',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  interestText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  addInterestsButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
  },
  addInterestsText: {
    color: '#666',
    fontSize: 14,
  },
  socialLinkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
  },
  socialInput: {
    flex: 1,
    marginLeft: 15,
    fontSize: 16,
    color: '#333',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 10,
    margin: 15,
    marginTop: 0,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  refreshButton: {
    backgroundColor: '#6c757d',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  premiumSection: {
    backgroundColor: '#fff',
    margin: 15,
    marginTop: 0,
    padding: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  premiumTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  premiumFeaturesGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  premiumFeatureCard: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 5,
  },
  premiumFeatureText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 12,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  savePromptButton: {
    flex: 1,
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  savePromptButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  doneButton: {
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  doneButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  interestOption: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    margin: 5,
    borderRadius: 20,
    alignItems: 'center',
    flex: 1,
  },
  selectedInterest: {
    backgroundColor: '#ff6b9d',
  },
  interestOptionText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedInterestText: {
    color: 'white',
  },
  settingsSection: {
    margin: 15,
    marginTop: 0,
    gap: 10,
    marginBottom: 30,
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  settingSubLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#eee',
  },
  logoutButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteAccountButton: {
    backgroundColor: '#fff5f5',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#ffe5e5',
  },
  deleteAccountButtonText: {
    color: '#dc3545',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ProfileScreen;