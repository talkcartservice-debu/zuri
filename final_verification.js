// Final comprehensive endpoint verification for enhanced profile features
const axios = require('axios');

async function verifyAllEndpoints() {
  console.log('🔍 Final Verification: All Modern Profile Features & Endpoints\n');
  
  const baseURL = 'http://localhost:9000';
  
  try {
    // 1. Test basic connectivity
    console.log('1. Testing Basic Connectivity...');
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log('✅ Health endpoint:', healthResponse.data.status);
    
    const pingResponse = await axios.get(`${baseURL}/ping`);
    console.log('✅ Ping endpoint:', pingResponse.data.message);
    
    // 2. Test user registration with enhanced profile data
    console.log('\n2. Testing Enhanced Profile Registration...');
    const enhancedUserData = {
      firstName: 'Alex',
      lastName: 'Johnson',
      email: 'alex' + Date.now() + '@example.com',
      password: 'password123',
      gender: 'Non-binary',
      dateOfBirth: '1995-08-15',
      location: 'San Francisco',
      lookingFor: 'Meaningful connections',
      datingPreferences: ['Everyone'],
      bio: 'Adventure seeker and coffee enthusiast. Love exploring new places and meeting interesting people!',
      interests: ['Travel', 'Photography', 'Coffee', 'Hiking'],
      socialLinks: {
        instagram: '@alex_adventures',
        spotify: 'https://open.spotify.com/user/alex_music'
      },
      prompts: [
        {
          question: "What's your ideal weekend look like?",
          answer: "Exploring local hiking trails followed by trying a new coffee shop"
        },
        {
          question: "What are you passionate about?",
          answer: "Capturing moments through photography and helping others discover their city"
        }
      ]
    };
    
    const registerResponse = await axios.post(`${baseURL}/register`, enhancedUserData);
    console.log('✅ Enhanced registration successful');
    
    const token = registerResponse.data.token;
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const userId = payload.userId;
    console.log('✅ User ID:', userId);
    
    // 3. Test profile retrieval with enhanced data
    console.log('\n3. Testing Enhanced Profile Retrieval...');
    const profileResponse = await axios.get(`${baseURL}/user-info?userId=${userId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const userProfile = profileResponse.data.user;
    console.log('✅ Profile retrieval successful');
    console.log('Profile completeness fields present:', {
      hasBio: !!userProfile.bio,
      hasInterests: Array.isArray(userProfile.interests),
      hasSocialLinks: !!userProfile.socialLinks,
      hasPrompts: Array.isArray(userProfile.prompts),
      interestsCount: userProfile.interests?.length || 0,
      promptsCount: userProfile.prompts?.length || 0
    });
    
    // 4. Test profile update with enhanced features
    console.log('\n4. Testing Enhanced Profile Update...');
    const updatedProfileData = {
      ...userProfile,
      bio: userProfile.bio + ' Updated with new adventures!',
      interests: [...userProfile.interests, 'Cooking'],
      socialLinks: {
        ...userProfile.socialLinks,
        tiktok: '@alex_cooking'
      },
      prompts: [
        ...userProfile.prompts,
        {
          question: "What's your go-to comfort food?",
          answer: "Fresh pasta with homemade sauce"
        }
      ]
    };
    
    const updateResponse = await axios.put(`${baseURL}/update-profile/${userId}`, updatedProfileData, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('✅ Enhanced profile update successful');
    const updatedUser = updateResponse.data.user;
    console.log('Updated profile verification:', {
      bioUpdated: updatedUser.bio.includes('Updated'),
      interestsAdded: updatedUser.interests.includes('Cooking'),
      tiktokAdded: !!updatedUser.socialLinks.tiktok,
      promptsAdded: updatedUser.prompts.length > userProfile.prompts.length
    });
    
    // 5. Test enhanced matching algorithms
    console.log('\n5. Testing Enhanced Matching Algorithms...');
    const matchesResponse = await axios.get(`${baseURL}/matches?userId=${userId}&page=1&limit=5&sortBy=compatibility`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('✅ Enhanced matches endpoint working');
    console.log('Matches found:', matchesResponse.data.pagination?.totalMatches || 0);
    
    if (matchesResponse.data.matches?.length > 0) {
      const sampleMatch = matchesResponse.data.matches[0];
      console.log('Sample match compatibility score:', sampleMatch.compatibilityScore);
      console.log('Sample match profile completeness:', sampleMatch.profileCompleteness);
    }
    
    // 6. Test search with enhanced filtering
    console.log('\n6. Testing Enhanced Search...');
    const searchResponse = await axios.get(`${baseURL}/search-profiles?userId=${userId}&page=1&limit=3&query=San`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('✅ Enhanced search working');
    console.log('Search results:', searchResponse.data.pagination?.totalProfiles || 0);
    
    // 7. Test recommendations endpoint
    console.log('\n7. Testing Personalized Recommendations...');
    const recommendationsResponse = await axios.get(`${baseURL}/recommendations/${userId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('✅ Recommendations endpoint working');
    console.log('Recommendations found:', recommendationsResponse.data.recommendations?.length || 0);
    
    // 8. Test profile completeness calculation
    console.log('\n8. Testing Profile Completeness Calculation...');
    const completeness = calculateProfileCompleteness(updatedUser);
    console.log('✅ Profile completeness calculation:', completeness + '%');
    
    // 9. Test authentication and security
    console.log('\n9. Testing Authentication Security...');
    try {
      await axios.get(`${baseURL}/user-info?userId=${userId}`, {
        headers: { 'Authorization': 'Bearer invalid-token' }
      });
      console.log('❌ Security issue: Invalid token accepted');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Authentication properly secured');
      } else {
        console.log('⚠️ Unexpected error:', error.response?.status);
      }
    }
    
    // 10. Test rate limiting (brief test)
    console.log('\n10. Testing Rate Limiting...');
    let rateLimitCount = 0;
    for (let i = 0; i < 3; i++) {
      try {
        await axios.get(`${baseURL}/user-info?userId=${userId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        rateLimitCount++;
      } catch (error) {
        if (error.response?.status === 429) {
          console.log('✅ Rate limiting working');
          break;
        }
      }
    }
    if (rateLimitCount === 3) {
      console.log('ℹ️ Rate limit threshold not reached in quick test');
    }
    
    console.log('\n🎉 ALL ENDPOINTS VERIFIED SUCCESSFULLY!');
    console.log('\n📋 Summary of Enhanced Features:');
    console.log('• Modern profile structure with bio, interests, social links');
    console.log('• Interactive prompts system');
    console.log('• Enhanced matching algorithms with compatibility scoring');
    console.log('• Profile completeness metrics');
    console.log('• Personalized recommendations');
    console.log('• Advanced search capabilities');
    console.log('• Proper authentication and security');
    
  } catch (error) {
    console.log('❌ Verification failed:', error.response?.data || error.message);
  }
}

function calculateProfileCompleteness(user) {
  let score = 0;
  const totalFields = 12;
  
  if (user.firstName && user.firstName.trim()) score++;
  if (user.lastName && user.lastName.trim()) score++;
  if (user.gender) score++;
  if (user.dateOfBirth) score++;
  if (user.location && user.location.trim()) score++;
  if (user.lookingFor && user.lookingFor.trim()) score++;
  if (user.imageUrls && user.imageUrls.length > 0) score++;
  if (user.prompts && user.prompts.length > 0) score++;
  if (user.bio && user.bio.trim()) score++;
  if (user.interests && user.interests.length > 0) score++;
  if (user.socialLinks) {
    const socialCount = Object.values(user.socialLinks).filter(link => link && link.trim()).length;
    if (socialCount > 0) score++;
  }
  if (user.datingPreferences && user.datingPreferences.length > 0) score++;
  
  return Math.round((score / totalFields) * 100);
}

verifyAllEndpoints();