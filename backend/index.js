import express from 'express';
import bodyParser from 'body-parser';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dayjs from 'dayjs';
import crypto from 'crypto';
import http from 'http';
import {Server} from 'socket.io';
import dotenv from 'dotenv';
import validator from 'validator';

// Utility function to validate date of birth (ensure user is at least 18 years old)
const validateDateOfBirth = (dobString) => {
  if (!dobString) return true; // Allow null/undefined
  
  // Validate format (YYYY-MM-DD)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dobString)) {
    return false;
  }
  
  const dob = dayjs(dobString);
  if (!dob.isValid()) {
    return false;
  }
  
  // Check if user is at least 18 years old
  const eighteenYearsAgo = dayjs().subtract(18, 'year');
  return dob.isSame(eighteenYearsAgo, 'year') || dob.isBefore(eighteenYearsAgo);
};

dotenv.config();

import {cloudinary, connectDB, User, Message, Payment} from './db/cloudinary.js';
import config from './config/config.js';
import multer from 'multer';
import { v2 as cloudinaryV2 } from 'cloudinary';

// Configure Cloudinary
cloudinaryV2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Connect to MongoDB
connectDB();

const app = express();

// CORS configuration
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:19000', 
    'http://localhost:19001', 
    'http://localhost:19006',  // Web support
    'http://127.0.0.1:19000',
    'http://127.0.0.1:19001',
    'http://127.0.0.1:19006',  // Web support
    'exp://*',
    '*.expo.io'
  ],
  credentials: true
}));

app.use(bodyParser.urlencoded({extended: false}));
app.use(bodyParser.json());
app.use(express.json());

// Add request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path} - IP: ${req.ip || req.connection.remoteAddress}`);
  // Debug: Log headers for authentication issues
  if (req.headers.authorization) {
    console.log('Authorization header present:', !!req.headers.authorization);
  }
  next();
});

// Rate limiting middleware
const rateLimit = (maxRequests, windowMs, message) => {
  const requests = new Map();
  
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    
    if (!requests.has(ip)) {
      requests.set(ip, []);
    }
    
    // Clean old requests
    const recentRequests = requests.get(ip).filter(time => now - time < windowMs);
    requests.set(ip, recentRequests);
    
    if (recentRequests.length >= maxRequests) {
      return res.status(429).json({ 
        error: message || 'Too many requests, please try again later.' 
      });
    }
    
    // Add current request
    recentRequests.push(now);
    requests.set(ip, recentRequests);
    
    next();
  };
};

// Apply rate limiting to sensitive endpoints
const authRateLimit = rateLimit(50, 15 * 60 * 1000, 'Too many authentication attempts, please try again later.'); // 50 attempts per 15 minutes (very generous for testing)
const likeRateLimit = rateLimit(10, 60 * 1000, 'Too many like requests, please slow down.'); // 10 likes per minute

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, config.JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.userId = decoded.userId;
    next();
  });
};

// Add error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = config.SERVER.PORT;
const WS_PORT = config.SERVER.WS_PORT;

// Create HTTP server with express app
const httpServer = http.createServer(app);

// HTTP Server Configuration
httpServer.listen(PORT, () => {
  console.log(`HTTP Server running on http://localhost:${PORT}`);
});

// WebSocket Server Configuration - uses the same HTTP server instance
const io = new Server(httpServer, {
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:19000', 
      'http://localhost:19001', 
      'http://localhost:19006',  // Web support
      'http://127.0.0.1:19000',
      'http://127.0.0.1:19001',
      'http://127.0.0.1:19006',  // Web support
      'exp://*',
      '*.expo.io'
    ],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// User registration endpoint
app.post('/register', authRateLimit, async (req, res) => {
  try {
    const userData = req.body;

    // Input validation
    if (!userData.email || !userData.password || !userData.firstName || !userData.lastName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate email format
    if (!validator.isEmail(userData.email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Validate password strength (min 6 chars)
    if (!validator.isLength(userData.password, { min: 6 })) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    // Validate date of birth
    if (userData.dateOfBirth && !validateDateOfBirth(userData.dateOfBirth)) {
      return res.status(400).json({ error: 'Invalid date of birth. Must be in YYYY-MM-DD format and user must be at least 18 years old.' });
    }

    // Sanitize inputs
    const sanitizedFirstName = validator.escape(userData.firstName.trim());
    const sanitizedLastName = validator.escape(userData.lastName.trim());
    const sanitizedEmail = validator.normalizeEmail(userData.email);

    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const userId = crypto.randomUUID();

    const newUser = new User({
      userId,
      firstName: sanitizedFirstName,
      lastName: sanitizedLastName,
      email: sanitizedEmail,
      password: hashedPassword,
      gender: userData.gender,
      dateOfBirth: userData.dateOfBirth,
      type: userData.type,
      location: userData.location,
      hometown: userData.hometown,
      workPlace: userData.workPlace,
      jobTitle: userData.jobTitle,
      datingPreferences: Array.isArray(userData.datingPreferences) ? userData.datingPreferences : [],
      lookingFor: userData.lookingFor,
      imageUrls: Array.isArray(userData.imageUrls) ? userData.imageUrls : [],
      prompts: Array.isArray(userData.prompts) ? userData.prompts : [],
      bio: userData.bio || '',
      interests: Array.isArray(userData.interests) ? userData.interests : [],
      socialLinks: userData.socialLinks || {},
      likes: 2,
      roses: 1,
      likedProfiles: [],
      receivedLikes: [],
      matches: [],
      blockedUsers: [],
    });

    // Check if user already exists
    const existingUser = await User.findOne({ email: sanitizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    await newUser.save();

    const secretKey = config.JWT_SECRET;
    const token = jwt.sign({userId: newUser.userId}, secretKey);

    res.status(200).json({token});
  } catch (error) {
    console.log('Error creating user', error);
    res.status(500).json({error: 'Internal server error'});
  }
});

// Login endpoint
app.post('/login', authRateLimit, async (req, res) => {
  const {email, password} = req.body;

  try {
    // Input validation
    if (!email || !password) {
      return res.status(400).json({error: 'Email and password are required'});
    }

    // Validate email format
    if (!validator.isEmail(email)) {
      return res.status(400).json({error: 'Invalid email format'});
    }

    // Sanitize email
    const sanitizedEmail = validator.normalizeEmail(email);

    const user = await User.findOne({email: sanitizedEmail});
    
    if (!user) {
      return res.status(404).json({error: 'User not found'});
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    
    if (!isPasswordValid) {
      return res.status(401).json({error: 'Invalid password'});
    }

    const secretKey = config.JWT_SECRET;
    const token = jwt.sign({userId: user.userId, email: sanitizedEmail}, secretKey);

    res.status(200).json({token});
  } catch (error) {
    console.log('Error', error);
    return res.status(500).json({message: 'Internal server error'});
  }
});

// Helper function to calculate profile completeness
const calculateProfileCompleteness = (user) => {
  let score = 0;
  const totalFields = 8;
  
  if (user.firstName && user.firstName.trim()) score++;
  if (user.lastName && user.lastName.trim()) score++;
  if (user.gender) score++;
  if (user.dateOfBirth) score++;
  if (user.location && user.location.trim()) score++;
  if (user.lookingFor && user.lookingFor.trim()) score++;
  if (user.imageUrls && user.imageUrls.length > 0) score++;
  if (user.prompts && user.prompts.length > 0) score++;
  
  return Math.round((score / totalFields) * 100);
};

// Enhanced matching algorithm with improved compatibility scoring
app.get('/matches', authenticateToken, async (req, res) => {
  const {userId, page = 1, limit = 10, sortBy = 'compatibility'} = req.query;

  try {
    if (!userId) {
      return res.status(400).json({message: 'UserId is required'});
    }

    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Calculate user's age for better matching
    const getUserAge = (dob) => {
      if (!dob) return null;
      const birthYear = parseInt(dob.substring(0, 4));
      const currentYear = new Date().getFullYear();
      return currentYear - birthYear;
    };

    const userAge = getUserAge(user.dateOfBirth);
    
    // Find potential matches with enhanced compatibility scoring
    const potentialMatches = await User.aggregate([
      {
        $match: {
          userId: {$ne: userId},
          gender: {$in: user.datingPreferences || []},
          datingPreferences: {$in: [user.gender]},
          $and: [
            // Filter out already liked or matched users
            {$expr: {$not: {$in: ["$userId", user.likedProfiles || []]}}},
            {$expr: {$not: {$in: ["$userId", user.matches || []]}}},
            // Filter out blocked users
            {$expr: {$not: {$in: ["$userId", user.blockedUsers || []]}}}
          ]
        }
      },
      {
        $addFields: {
          compatibilityScore: {
            $add: [
              // Gender preference match (highest weight)
              {
                $cond: {
                  if: {$in: [user.gender, "$datingPreferences"]},
                  then: 1.0,
                  else: 0
                }
              },
              // Location proximity score
              {
                $cond: {
                  if: {$eq: [user.location, "$location"]},
                  then: 0.8,
                  else: 0
                }
              },
              // Age compatibility score (more nuanced)
              {
                $let: {
                  vars: {
                    targetAge: {$toInt: {$substr: ["$dateOfBirth", 0, 4]}}
                  },
                  in: {
                    $cond: {
                      if: {
                        $and: [
                          {$ne: ["$$targetAge", null]},
                          {$ne: [userAge, null]}
                        ]
                      },
                      then: {
                        $let: {
                          vars: {
                            ageDifference: {$abs: {$subtract: [userAge, {$subtract: [2024, "$$targetAge"]}]}}
                          },
                          in: {
                            $switch: {
                              branches: [
                                {case: {$lte: ["$$ageDifference", 2]}, then: 0.7},
                                {case: {$lte: ["$$ageDifference", 5]}, then: 0.5},
                                {case: {$lte: ["$$ageDifference", 10]}, then: 0.3},
                                {case: {$lte: ["$$ageDifference", 15]}, then: 0.1}
                              ],
                              default: 0
                            }
                          }
                        }
                      },
                      else: 0
                    }
                  }
                }
              },
              // Looking for compatibility
              {
                $cond: {
                  if: {$eq: [user.lookingFor, "$lookingFor"]},
                  then: 0.6,
                  else: 0
                }
              },
              // Common interests from prompts (enhanced)
              {
                $let: {
                  vars: {
                    userPrompts: {$ifNull: [user.prompts, []]},
                    targetPrompts: {$ifNull: ["$prompts", []]}
                  },
                  in: {
                    $multiply: [
                      {
                        $cond: {
                          if: {
                            $and: [
                              {$gt: [{$size: "$$userPrompts"}, 0]},
                              {$gt: [{$size: "$$targetPrompts"}, 0]}
                            ]
                          },
                          then: {
                            $divide: [
                              {$size: {
                                $setIntersection: [
                                  {$map: {input: "$$userPrompts", as: "up", in: "$$up.answer"}},
                                  {$map: {input: "$$targetPrompts", as: "tp", in: "$$tp.answer"}}
                                ]
                              }},
                              {$max: [1, {$size: "$$userPrompts"}]}
                            ]
                          },
                          else: 0
                        }
                      },
                      0.9 // Weight for common interests
                    ]
                  }
                }
              },
              // Activity level bonus (users with more profile pictures)
              {
                $cond: {
                  if: {$gte: [{$size: {$ifNull: ["$imageUrls", []]}}, 3]},
                  then: 0.3,
                  else: 0
                }
              },
              // Recent activity bonus
              {
                $cond: {
                  if: {
                    $gte: [
                      "$updatedAt",
                      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Active in last 30 days
                    ]
                  },
                  then: 0.2,
                  else: 0
                }
              }
            ]
          }
        }
      },
      {
        $sort: {
          ...(sortBy === 'compatibility' && {compatibilityScore: -1}),
          ...(sortBy === 'recent' && {createdAt: -1}),
          ...(sortBy === 'active' && {updatedAt: -1}),
          compatibilityScore: -1,
          createdAt: -1
        }
      },
      {
        $limit: parseInt(limit) * parseInt(page)
      }
    ]);

    // Return only the requested page
    const startIndex = (parseInt(page) - 1) * parseInt(limit);
    const paginatedMatches = potentialMatches.slice(startIndex, startIndex + parseInt(limit));

    res.status(200).json({
      matches: paginatedMatches.map(match => ({
        userId: match.userId,
        firstName: match.firstName,
        lastName: match.lastName,
        gender: match.gender,
        location: match.location,
        dateOfBirth: match.dateOfBirth,
        age: getUserAge(match.dateOfBirth),
        lookingFor: match.lookingFor,
        imageUrls: match.imageUrls,
        prompts: match.prompts,
        compatibilityScore: Math.round(match.compatibilityScore * 100) / 100,
        lastActive: match.updatedAt,
        profileCompleteness: calculateProfileCompleteness(match)
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(potentialMatches.length / parseInt(limit)),
        totalMatches: potentialMatches.length,
        sortBy: sortBy
      }
    });
  } catch (error) {
    console.log('Error fetching matches', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Get user info endpoint
app.get('/user-info', authenticateToken, async (req, res) => {
  const {userId} = req.query;

  if (!userId) {
    return res.status(400).json({message: 'User id is required'});
  }

  try {
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    res.status(200).json({user});
  } catch (error) {
    console.log('Error fetching user details', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Get personalized recommendations based on user behavior
app.get('/recommendations/:userId', authenticateToken, async (req, res) => {
  try {
    const {userId} = req.params;
    
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Analyze user's preferences and behavior
    const analysis = {
      preferredLocations: [],
      preferredAges: [],
      commonInterests: [],
      activityPattern: 'regular' // Could be enhanced with actual analytics
    };

    // Get users who liked the current user (potential interest)
    const usersWhoLikedMe = await User.find({
      'receivedLikes.userId': userId,
      userId: {$ne: userId},
      gender: {$in: user.datingPreferences || []},
      datingPreferences: {$in: [user.gender]}
    }).select('location dateOfBirth prompts');

    // Extract preferences from users who liked current user
    usersWhoLikedMe.forEach(likingUser => {
      if (likingUser.location) {
        analysis.preferredLocations.push(likingUser.location);
      }
      if (likingUser.dateOfBirth) {
        const age = new Date().getFullYear() - parseInt(likingUser.dateOfBirth.substring(0, 4));
        analysis.preferredAges.push(age);
      }
      if (likingUser.prompts) {
        likingUser.prompts.forEach(prompt => {
          analysis.commonInterests.push(prompt.answer);
        });
      }
    });

    // Get smart recommendations
    const recommendations = await User.aggregate([
      {
        $match: {
          userId: {$ne: userId},
          gender: {$in: user.datingPreferences || []},
          datingPreferences: {$in: [user.gender]},
          $and: [
            {$expr: {$not: {$in: ["$userId", user.likedProfiles || []]}}},
            {$expr: {$not: {$in: ["$userId", user.matches || []]}}},
            {$expr: {$not: {$in: ["$userId", user.blockedUsers || []]}}}
          ]
        }
      },
      {
        $addFields: {
          recommendationScore: {
            $add: [
              // High score for users in preferred locations
              {
                $cond: {
                  if: {$in: ["$location", analysis.preferredLocations]},
                  then: 0.8,
                  else: 0
                }
              },
              // Score based on age preferences
              {
                $let: {
                  vars: {
                    userAge: {$toInt: {$substr: ["$dateOfBirth", 0, 4]}}
                  },
                  in: {
                    $cond: {
                      if: {$ne: ["$$userAge", null]},
                      then: {
                        $let: {
                          vars: {
                            age: {$subtract: [2024, "$$userAge"]}
                          },
                          in: {
                            $cond: {
                              if: {$in: ["$$age", analysis.preferredAges]},
                              then: 0.6,
                              else: 0
                            }
                          }
                        }
                      },
                      else: 0
                    }
                  }
                }
              },
              // Score for common interests
              {
                $let: {
                  vars: {
                    userAnswers: {$ifNull: ["$prompts", []]}
                  },
                  in: {
                    $multiply: [
                      {
                        $cond: {
                          if: {$gt: [{$size: "$$userAnswers"}, 0]},
                          then: {
                            $divide: [
                              {$size: {$setIntersection: [analysis.commonInterests, {$map: {input: "$$userAnswers", as: "p", in: "$$p.answer"}}]}},
                              {$max: [1, {$size: {$ifNull: [analysis.commonInterests, []]}}]}
                            ]
                          },
                          else: 0
                        }
                      },
                      0.7
                    ]
                  }
                }
              },
              // Activity bonus
              {
                $cond: {
                  if: {$gte: ["$updatedAt", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)]},
                  then: 0.3,
                  else: 0
                }
              }
            ]
          }
        }
      },
      {
        $match: {
          recommendationScore: {$gt: 0.1} // Only show relevant recommendations
        }
      },
      {
        $sort: {recommendationScore: -1, createdAt: -1}
      },
      {
        $limit: 15
      }
    ]);

    res.status(200).json({
      recommendations: recommendations.map(rec => ({
        userId: rec.userId,
        firstName: rec.firstName,
        lastName: rec.lastName,
        location: rec.location,
        dateOfBirth: rec.dateOfBirth,
        age: rec.dateOfBirth ? new Date().getFullYear() - parseInt(rec.dateOfBirth.substring(0, 4)) : null,
        imageUrls: rec.imageUrls,
        prompts: rec.prompts,
        recommendationScore: Math.round(rec.recommendationScore * 100) / 100,
        profileCompleteness: calculateProfileCompleteness(rec)
      })),
      analysis: {
        totalAnalyzed: usersWhoLikedMe.length,
        preferredLocations: [...new Set(analysis.preferredLocations)].slice(0, 5),
        preferredAgeRange: analysis.preferredAges.length > 0 ? 
          `${Math.min(...analysis.preferredAges)}-${Math.max(...analysis.preferredAges)}` : 'Not enough data'
      }
    });
  } catch (error) {
    console.log('Error getting recommendations', error);
    res.status(500).json({message: 'Internal server error'});
  }
});
// Get matches for a user (confirmed matches)
app.get('/get-matches/:userId', authenticateToken, async (req, res) => {
  try {
    const {userId} = req.params;
    
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    const matchedUsers = await User.find({
      userId: {$in: user.matches}
    });

    res.status(200).json({matches: matchedUsers});
  } catch (error) {
    console.log('Error getting matches', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Like profile endpoint
app.post('/like-profile', likeRateLimit, async (req, res) => {
  console.log('=== LIKE PROFILE ENDPOINT CALLED ===');
  console.log('Request body:', req.body);
  console.log('Request headers:', req.headers.authorization);
  
  const {userId, likedUserId, image, comment = null, type, prompt} = req.body;

  // Input validation
  console.log('Validating input parameters...');
  if (!userId || !likedUserId) {
    console.log('❌ Missing required parameters');
    return res.status(400).json({message: 'Missing required parameters'});
  }

  // Validate user IDs format (basic check)
  if (typeof userId !== 'string' || typeof likedUserId !== 'string') {
    console.log('❌ Invalid user ID format');
    return res.status(400).json({message: 'Invalid user ID format'});
  }

  try {
    console.log('Searching for users in database...');
    const user = await User.findOne({userId: userId});
    const likedUser = await User.findOne({userId: likedUserId});
    
    console.log('User found:', !!user);
    console.log('Liked user found:', !!likedUser);
    
    if (!user || !likedUser) {
      console.log('❌ User not found - user:', !!user, 'likedUser:', !!likedUser);
      return res.status(404).json({message: 'User not found'});
    }

    // Check if user is trying to like themselves
    if (userId === likedUserId) {
      return res.status(400).json({message: 'Cannot like yourself'});
    }

    // Check daily like limit
    const likesRemaining = user.likes;
    const likesLastUpdated = user.likesLastUpdated || new Date(0);
    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;
    const timeSinceLastUpdate = now - likesLastUpdated;

    if (timeSinceLastUpdate >= oneDay) {
      user.likes = 2;
      user.likesLastUpdated = now;
    } else if (likesRemaining <= 0) {
      return res.status(403).json({
        message: 'Daily like limit reached, please subscribe or try again tomorrow',
      });
    }

    // Prevent double like
    if (user.likedProfiles.includes(likedUserId)) {
      return res.status(400).json({message: 'Already liked this user'});
    }

    // Decrement likes
    user.likes = user.likes - 1;
    
    // Add to liked profiles
    user.likedProfiles.push(likedUserId);
    
    // Add to received likes of the liked user
    console.log('Creating new like object');
    const newLikeObject = {
      userId: userId,
      type: type || 'profile'
    };
    
    if (type === 'image') {
      if (!image) {
        return res.status(400).json({message: 'Image url is required for image type'});
      }
      // Validate image URL format
      if (!validator.isURL(image)) {
        return res.status(400).json({message: 'Invalid image URL format'});
      }
      newLikeObject.image = image;
    } else if (type === 'prompt') {
      if (!prompt || !prompt.question || !prompt.answer) {
        return res.status(400).json({message: 'Prompt question and answer are required'});
      }
      newLikeObject.prompt = {
        question: prompt.question,
        answer: prompt.answer
      };
    }
    
    if (comment) {
      // Sanitize comment
      newLikeObject.comment = validator.escape(comment.toString()).substring(0, 500); // Limit comment length
    }
    
    console.log('Pushing to receivedLikes:', newLikeObject);
    likedUser.receivedLikes.push(newLikeObject);
    
    await user.save();
    await likedUser.save();

    // Check if it's a mutual like to create a match
    if (likedUser.likedProfiles.includes(userId)) {
      // Create mutual match
      user.matches.push(likedUserId);
      likedUser.matches.push(userId);
      await user.save();
      await likedUser.save();
      
      return res.status(200).json({message: 'Profile liked successfully and match created!', isMatch: true});
    }

    res.status(200).json({message: 'Profile liked successfully!', isMatch: false});
  } catch (error) {
    console.log('Error liking', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Get received likes endpoint
app.get('/received-likes/:userId', authenticateToken, async (req, res) => {
  const {userId} = req.params;

  try {
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Enrich received likes with user data
    const enrichedLikes = await Promise.all(
      user.receivedLikes.map(async (like) => {
        const likedUser = await User.findOne({userId: like.userId});
        return {
          ...like,
          user: likedUser ? {
            userId: likedUser.userId,
            firstName: likedUser.firstName,
            lastName: likedUser.lastName,
            imageUrls: likedUser.imageUrls,
            prompts: likedUser.prompts
          } : {userId: like.userId, firstName: null, lastName: null, imageUrl: null}
        };
      })
    );

    res.status(200).json({receivedLikes: enrichedLikes});
  } catch (error) {
    console.log('Error getting the likes');
    res.status(500).json({message: 'Internal server error'});
  }
});

// Create match endpoint (for manual match creation)
app.post('/create-match', async (req, res) => {
  try {
    const {currentUserId, selectedUserId} = req.body;

    const currentUser = await User.findOne({userId: currentUserId});
    const selectedUser = await User.findOne({userId: selectedUserId});

    if (!currentUser || !selectedUser) {
      return res.status(404).json({message: 'User not found'});
    }

    // Remove from received likes
    currentUser.receivedLikes = currentUser.receivedLikes.filter(
      like => like.userId !== selectedUserId
    );

    // Remove from liked profiles of selected user
    selectedUser.likedProfiles = selectedUser.likedProfiles.filter(
      profileId => profileId !== currentUserId
    );

    // Add to matches if not already matched
    if (!currentUser.matches.includes(selectedUserId)) {
      currentUser.matches.push(selectedUserId);
    }
    if (!selectedUser.matches.includes(currentUserId)) {
      selectedUser.matches.push(currentUserId);
    }

    await currentUser.save();
    await selectedUser.save();

    res.status(200).json({message: 'Match created successfully!'});
  } catch (error) {
    console.log('Error creating a match', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Send rose endpoint
app.post('/send-rose', likeRateLimit, async (req, res) => {
  const {userId, likedUserId, image, comment = null, type, prompt} = req.body;

  // Input validation
  if (!userId || !likedUserId) {
    return res.status(400).json({message: 'Missing required parameters'});
  }

  // Validate user IDs format (basic check)
  if (typeof userId !== 'string' || typeof likedUserId !== 'string') {
    return res.status(400).json({message: 'Invalid user ID format'});
  }

  try {
    const user = await User.findOne({userId: userId});
    const likedUser = await User.findOne({userId: likedUserId});
    
    if (!user || !likedUser) {
      return res.status(404).json({message: 'User not found'});
    }

    // Check if user is trying to send rose to themselves
    if (userId === likedUserId) {
      return res.status(400).json({message: 'Cannot send rose to yourself'});
    }

    if (user.roses <= 0) {
      return res.status(403).json({message: 'No roses remaining to send'});
    }

    // Decrement roses from sender
    user.roses = user.roses - 1;
    
    // Prepare rose notification
    const roseNotification = {
      userId: userId,
      type: 'rose',
      timestamp: new Date()
    };

    if (image) {
      // Validate image URL format
      if (validator.isURL(image)) {
        roseNotification.image = image;
      }
    }

    if (comment) {
      // Sanitize comment
      roseNotification.comment = validator.escape(comment.toString()).substring(0, 500); // Limit comment length
    }

    if (prompt) {
      roseNotification.prompt = {
        question: prompt.question,
        answer: prompt.answer
      };
    }

    // Add rose notification to recipient
    likedUser.receivedLikes.push(roseNotification);

    await user.save();
    await likedUser.save();

    res.status(200).json({message: 'Rose sent successfully!'});
  } catch (error) {
    console.log('Error sending rose', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// LEGACY: This route was duplicated and has been removed
// The authenticated version below should be used instead
// app.put('/update-profile/:userId', async (req, res) => { ... }

// Search profiles endpoint with enhanced filtering
app.get('/search-profiles', authenticateToken, async (req, res) => {
  const {userId, query, filters = {}, page = 1, limit = 20} = req.query;

  try {
    if (!userId) {
      return res.status(400).json({message: 'UserId is required'});
    }

    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Build search query
    let searchQuery = {
      userId: {$ne: userId},
      gender: {$in: user.datingPreferences || []},
      datingPreferences: {$in: [user.gender]},
      $and: [
        // Filter out already liked or matched users
        {$expr: {$not: {$in: ["$userId", user.likedProfiles || []]}}},
        {$expr: {$not: {$in: ["$userId", user.matches || []]}}},
        {$expr: {$not: {$in: ["$userId", user.blockedUsers || []]}}}
      ]
    };

    // Add text search if query provided
    if (query && query.trim()) {
      searchQuery.$or = [
        {firstName: {$regex: query, $options: 'i'}},
        {lastName: {$regex: query, $options: 'i'}},
        {location: {$regex: query, $options: 'i'}},
        {lookingFor: {$regex: query, $options: 'i'}}
      ];
    }

    // Add filters if provided
    if (filters.location) {
      searchQuery.location = filters.location;
    }
    
    if (filters.minAge || filters.maxAge) {
      const currentYear = new Date().getFullYear();
      if (filters.minAge) {
        const maxBirthYear = currentYear - parseInt(filters.minAge);
        searchQuery.dateOfBirth = {...searchQuery.dateOfBirth, $lte: `${maxBirthYear}-12-31`};
      }
      if (filters.maxAge) {
        const minBirthYear = currentYear - parseInt(filters.maxAge);
        searchQuery.dateOfBirth = {...searchQuery.dateOfBirth, $gte: `${minBirthYear}-01-01`};
      }
    }
    
    if (filters.gender) {
      searchQuery.gender = filters.gender;
    }
    
    if (filters.lookingFor) {
      searchQuery.lookingFor = filters.lookingFor;
    }
    
    if (filters.minPhotos) {
      searchQuery.imageUrls = {$exists: true, $not: {$size: 0}};
    }
    
    if (filters.onlyActive) {
      searchQuery.updatedAt = {$gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)};
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const profiles = await User.find(searchQuery)
      .select('-password -__v')
      .limit(parseInt(limit))
      .skip(skip)
      .sort({createdAt: -1});

    const totalProfiles = await User.countDocuments(searchQuery);
    
    res.status(200).json({
      profiles: profiles.map(profile => ({
        userId: profile.userId,
        firstName: profile.firstName,
        lastName: profile.lastName,
        gender: profile.gender,
        location: profile.location,
        dateOfBirth: profile.dateOfBirth,
        age: profile.dateOfBirth ? new Date().getFullYear() - parseInt(profile.dateOfBirth.substring(0, 4)) : null,
        imageUrls: profile.imageUrls,
        prompts: profile.prompts,
        lookingFor: profile.lookingFor,
        profileCompleteness: calculateProfileCompleteness(profile),
        lastActive: profile.updatedAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalProfiles / parseInt(limit)),
        totalProfiles: totalProfiles
      }
    });
  } catch (error) {
    console.log('Error searching profiles', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// WebSocket Server Configuration - uses the same HTTP server instance
const io = new Server(httpServer, {
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:19000', 
      'http://localhost:19001', 
      'http://localhost:19006',  // Web support
      'http://127.0.0.1:19000',
      'http://127.0.0.1:19001',
      'http://127.0.0.1:19006',  // Web support
      'exp://*',
      '*.expo.io'
    ],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const userSocketMap = {};
const userTypingMap = {};

io.on('connection', socket => {
  const userId = socket.handshake.query.userId;

  if (userId !== undefined) {
    userSocketMap[userId] = socket.id;
    console.log(`User ${userId} connected with socket ${socket.id}`);
  }

  socket.on('disconnect', () => {
    console.log('User disconnected', socket.id);
    delete userSocketMap[userId];
    // Remove user from typing map
    Object.keys(userTypingMap).forEach(chatId => {
      if (userTypingMap[chatId][userId]) {
        delete userTypingMap[chatId][userId];
        // Notify others in chat that user stopped typing
        io.to(chatId).emit('userStoppedTyping', { userId });
      }
    });
  });

  // Handle message sending
  socket.on('sendMessage', async ({ senderId, receiverId, message, messageType = 'text', mediaUrl = null, replyTo = null }) => {
    try {
      const messageId = crypto.randomUUID();
      
      const newMessage = new Message({
        messageId,
        senderId,
        receiverId,
        message,
        messageType,
        mediaUrl,
        replyTo,
        status: 'sent'
      });

      await newMessage.save();
      
      const receiverSocketId = userSocketMap[receiverId];
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('receiveMessage', {
          messageId,
          senderId,
          receiverId,
          message,
          messageType,
          mediaUrl,
          replyTo,
          timestamp: new Date(),
          status: 'delivered'
        });
        
        // Update message status to delivered
        await Message.findByIdAndUpdate(messageId, { status: 'delivered' });
      }
      
      // Emit back to sender
      socket.emit('messageSent', {
        messageId,
        status: 'sent'
      });
      
    } catch (error) {
      console.error('Error sending message via socket:', error);
      socket.emit('messageError', { error: 'Failed to send message' });
    }
  });

  // Handle message read status
  socket.on('markAsRead', async ({ messageId, userId }) => {
    try {
      const message = await Message.findById(messageId);
      if (message && message.receiverId === userId) {
        message.isRead = true;
        message.readAt = new Date();
        message.status = 'seen';
        await message.save();
        
        // Notify sender that message was read
        const senderSocketId = userSocketMap[message.senderId];
        if (senderSocketId) {
          io.to(senderSocketId).emit('messageRead', {
            messageId,
            readAt: message.readAt
          });
        }
      }
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  });

  // Handle typing indicators
  socket.on('typingStart', ({ chatId, userId }) => {
    if (!userTypingMap[chatId]) {
      userTypingMap[chatId] = {};
    }
    userTypingMap[chatId][userId] = true;
    socket.to(chatId).emit('userTyping', { userId });
  });

  socket.on('typingStop', ({ chatId, userId }) => {
    if (userTypingMap[chatId]) {
      delete userTypingMap[chatId][userId];
      socket.to(chatId).emit('userStoppedTyping', { userId });
    }
  });

  // Handle message reactions
  socket.on('addReaction', async ({ messageId, userId, emoji }) => {
    try {
      const message = await Message.findById(messageId);
      if (message) {
        // Remove existing reaction from this user
        message.reactions = message.reactions.filter(r => r.userId !== userId);
        // Add new reaction
        message.reactions.push({ userId, emoji });
        await message.save();
        
        // Notify both users
        const participants = [message.senderId, message.receiverId];
        participants.forEach(participantId => {
          const socketId = userSocketMap[participantId];
          if (socketId) {
            io.to(socketId).emit('reactionAdded', {
              messageId,
              userId,
              emoji,
              reactions: message.reactions
            });
          }
        });
      }
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  });

  // Handle message deletion
  socket.on('deleteMessage', async ({ messageId, userId }) => {
    try {
      const message = await Message.findById(messageId);
      if (message) {
        // Check if user is sender or receiver
        if (message.senderId === userId || message.receiverId === userId) {
          // Soft delete for the user
          message.deletedFor.push({ userId });
          await message.save();
          
          // Notify both users
          const participants = [message.senderId, message.receiverId];
          participants.forEach(participantId => {
            const socketId = userSocketMap[participantId];
            if (socketId) {
              io.to(socketId).emit('messageDeleted', {
                messageId,
                deletedBy: userId
              });
            }
          });
        }
      }
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  });

  // Join chat room
  socket.on('joinChat', ({ chatId }) => {
    socket.join(chatId);
    console.log(`User joined chat ${chatId}`);
  });

  // Leave chat room
  socket.on('leaveChat', ({ chatId }) => {
    socket.leave(chatId);
    console.log(`User left chat ${chatId}`);
  });
});

// Send message endpoint
app.post('/sendMessage', authenticateToken, async (req, res) => {
  try {
    const {senderId, receiverId, message, messageType = 'text', mediaUrl = null, replyTo = null} = req.body;

    if (!senderId || !receiverId || !message) {
      return res.status(400).json({error: 'Missing fields'});
    }

    const messageId = crypto.randomUUID();

    const newMessage = new Message({
      messageId,
      senderId,
      receiverId,
      message,
      messageType,
      mediaUrl,
      replyTo
    });

    await newMessage.save();

    const receiverSocketId = userSocketMap[receiverId];
    if (receiverSocketId) {
      console.log('Emitting new message to the receiver', receiverId);
      io.to(receiverSocketId).emit('newMessage', {
        messageId,
        senderId,
        receiverId,
        message,
        messageType,
        mediaUrl,
        replyTo,
        timestamp: new Date()
      });
    } else {
      console.log('Receiver socket ID not found');
    }

    res.status(201).json({
      message: 'Message sent successfully!',
      messageId,
      timestamp: new Date()
    });
  } catch (error) {
    console.log('Error', error);
    res.status(500).json({message: 'internal server error'});
  }
});

// Get messages endpoint
app.get('/messages', authenticateToken, async (req, res) => {
  try {
    const {senderId, receiverId, limit = 50, before = null} = req.query;

    if (!senderId || !receiverId) {
      return res.status(400).json({error: 'missing fields'});
    }

    let query = {
      $or: [
        {senderId: senderId, receiverId: receiverId},
        {senderId: receiverId, receiverId: senderId}
      ],
      isDeleted: false,
      deletedFor: { $not: { $elemMatch: { userId: senderId } } }
    };

    // Add pagination if before timestamp is provided
    if (before) {
      query.timestamp = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .sort({timestamp: -1})
      .limit(parseInt(limit))
      .sort({timestamp: 1}); // Sort ascending for display

    res.status(200).json(messages);
  } catch (error) {
    console.log('Error fetching messages', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Get conversation list endpoint
app.get('/conversations/:userId', authenticateToken, async (req, res) => {
  try {
    const {userId} = req.params;
    const {limit = 20} = req.query;

    // Get all messages where user is sender or receiver
    const messages = await Message.find({
      $or: [
        {senderId: userId},
        {receiverId: userId}
      ],
      isDeleted: false,
      deletedFor: { $not: { $elemMatch: { userId: userId } } }
    })
    .sort({timestamp: -1})
    .limit(1000); // Get enough messages to process

    // Group by conversation partner
    const conversations = {};
    
    messages.forEach(msg => {
      const otherUserId = msg.senderId === userId ? msg.receiverId : msg.senderId;
      
      if (!conversations[otherUserId]) {
        conversations[otherUserId] = {
          userId: otherUserId,
          lastMessage: msg,
          unreadCount: 0,
          lastActive: msg.timestamp
        };
      }
      
      // Count unread messages
      if (msg.receiverId === userId && !msg.isRead) {
        conversations[otherUserId].unreadCount++;
      }
      
      // Update last active
      if (msg.timestamp > conversations[otherUserId].lastActive) {
        conversations[otherUserId].lastActive = msg.timestamp;
        conversations[otherUserId].lastMessage = msg;
      }
    });

    // Convert to array and sort by last active
    const conversationList = Object.values(conversations)
      .sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive))
      .slice(0, parseInt(limit));

    // Enrich with user data
    const enrichedConversations = await Promise.all(
      conversationList.map(async (conv) => {
        const user = await User.findOne({userId: conv.userId})
          .select('firstName lastName imageUrls');
        
        return {
          ...conv,
          user: user ? {
            firstName: user.firstName,
            lastName: user.lastName,
            imageUrls: user.imageUrls
          } : null
        };
      })
    );

    res.status(200).json(enrichedConversations);
  } catch (error) {
    console.log('Error fetching conversations', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Mark messages as read endpoint
app.post('/messages/mark-read', authenticateToken, async (req, res) => {
  try {
    const {userId, messageIds} = req.body;

    if (!userId || !messageIds || !Array.isArray(messageIds)) {
      return res.status(400).json({error: 'Invalid parameters'});
    }

    const result = await Message.updateMany(
      {
        _id: { $in: messageIds },
        receiverId: userId,
        isRead: false
      },
      {
        $set: {
          isRead: true,
          readAt: new Date()
        }
      }
    );

    res.status(200).json({
      message: 'Messages marked as read',
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.log('Error marking messages as read', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Search messages endpoint
app.get('/messages/search', authenticateToken, async (req, res) => {
  try {
    const {userId, query, limit = 20} = req.query;

    if (!userId || !query) {
      return res.status(400).json({error: 'Missing parameters'});
    }

    const messages = await Message.find({
      $or: [
        {senderId: userId},
        {receiverId: userId}
      ],
      message: { $regex: query, $options: 'i' },
      isDeleted: false,
      deletedFor: { $not: { $elemMatch: { userId: userId } } }
    })
    .sort({timestamp: -1})
    .limit(parseInt(limit));

    res.status(200).json(messages);
  } catch (error) {
    console.log('Error searching messages', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Add reaction to message endpoint
app.post('/messages/:messageId/react', authenticateToken, async (req, res) => {
  try {
    const {messageId} = req.params;
    const {userId, emoji} = req.body;

    if (!userId || !emoji) {
      return res.status(400).json({error: 'Missing parameters'});
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({error: 'Message not found'});
    }

    // Remove existing reaction from this user
    message.reactions = message.reactions.filter(r => r.userId !== userId);
    
    // Add new reaction
    message.reactions.push({
      userId,
      emoji,
      timestamp: new Date()
    });

    await message.save();

    // Notify via socket
    const receiverSocketId = userSocketMap[message.receiverId];
    const senderSocketId = userSocketMap[message.senderId];
    
    [receiverSocketId, senderSocketId].forEach(socketId => {
      if (socketId) {
        io.to(socketId).emit('reactionAdded', {
          messageId,
          userId,
          emoji,
          reactions: message.reactions
        });
      }
    });

    res.status(200).json({message: 'Reaction added successfully'});
  } catch (error) {
    console.log('Error adding reaction', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Delete message endpoint
app.delete('/messages/:messageId', authenticateToken, async (req, res) => {
  try {
    const {messageId} = req.params;
    const {userId} = req.body;

    if (!userId) {
      return res.status(400).json({error: 'Missing user ID'});
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({error: 'Message not found'});
    }

    // Check if user can delete (sender or receiver)
    if (message.senderId !== userId && message.receiverId !== userId) {
      return res.status(403).json({error: 'Not authorized to delete this message'});
    }

    // Soft delete for the user
    message.deletedFor.push({
      userId,
      deletedAt: new Date()
    });

    await message.save();

    // Notify via socket
    const receiverSocketId = userSocketMap[message.receiverId];
    const senderSocketId = userSocketMap[message.senderId];
    
    [receiverSocketId, senderSocketId].forEach(socketId => {
      if (socketId) {
        io.to(socketId).emit('messageDeleted', {
          messageId,
          deletedBy: userId
        });
      }
    });

    res.status(200).json({message: 'Message deleted successfully'});
  } catch (error) {
    console.log('Error deleting message', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Upload image endpoint
app.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Upload to Cloudinary
    const result = await new Promise((resolve, reject) => {
      cloudinaryV2.uploader.upload_stream(
        { folder: 'zuri_app' },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      ).end(req.file.buffer);
    });

    res.status(200).json({
      message: 'File uploaded successfully',
      url: result.secure_url,
      public_id: result.public_id
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Subscribe endpoint
app.post('/subscribe', authenticateToken, async (req, res) => {
  const {userId, plan, type} = req.body;

  // Input validation
  if (!userId || !plan) {
    return res.status(400).json({message: 'Missing required fields'});
  }

  // Validate user ID format
  if (typeof userId !== 'string') {
    return res.status(400).json({message: 'Invalid user ID format'});
  }

  // Validate plan object
  if (!plan.plan || !plan.price) {
    return res.status(400).json({message: 'Plan must include plan name and price'});
  }

  // Validate plan type
  const validPlanTypes = ['HingePlus', 'HingeX', 'Premium', 'Standard'];
  if (type && !validPlanTypes.includes(type)) {
    return res.status(400).json({message: 'Invalid subscription type'});
  }

  // Validate plan name
  const validPlanNames = ['1 week', '1 month', '3 months', '6 months'];
  if (!validPlanNames.includes(plan.plan)) {
    return res.status(400).json({message: 'Invalid plan name'});
  }

  // Validate price format
  if (isNaN(parseFloat(plan.price)) || parseFloat(plan.price) < 0) {
    return res.status(400).json({message: 'Invalid price format'});
  }

  try {
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    const startDate = new Date().toISOString();
    const duration = plan.plan === '1 week' ? 7 : plan.plan === '1 month' ? 30 : plan.plan === '3 months' ? 90 : 180;
    const endDate = dayjs(startDate).add(duration, 'day').toISOString();

    const paymentId = crypto.randomUUID();

    user.subscriptions.push({
      subscriptionId: paymentId,
      plan: type || 'HingePlus', // Default to HingePlus if no type provided
      planName: plan.plan,
      price: plan.price,
      startDate: startDate,
      endDate: endDate,
      status: 'active'
    });

    await user.save();

    res.status(200).json({message: 'Subscription saved successfully!'});
  } catch (error) {
    console.log('ERROR subscribing', error);
    return res.status(500).json({message: 'Internal server error'});
  }
});

// Payment success endpoint
app.post('/payment-success', authenticateToken, async (req, res) => {
  try {
    const {userId, rosesToAdd} = req.body;

    // Input validation
    if (!userId || rosesToAdd === undefined || rosesToAdd === null) {
      return res.status(400).json({message: 'Missing required fields'});
    }

    // Validate user ID format
    if (typeof userId !== 'string') {
      return res.status(400).json({message: 'Invalid user ID format'});
    }

    // Validate rosesToAdd is a positive integer
    const roses = parseInt(rosesToAdd);
    if (isNaN(roses) || roses <= 0) {
      return res.status(400).json({message: 'Roses to add must be a positive number'});
    }

    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    user.roses = Number(user.roses) + roses;
    
    const paymentId = crypto.randomUUID();
    
    const newPayment = new Payment({
      paymentId,
      userId,
      rosesPurchased: roses
    });

    await user.save();
    await newPayment.save();

    return res.status(200).json({message: 'Payment successful and roses updated'});
  } catch (error) {
    console.log('Error', error);
    return res.status(500).json({message: 'Internal server error'});
  }
});

// Update profile endpoint
app.put('/update-profile/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const updateData = req.body;
    
    // Remove fields that shouldn't be updated
    const { _id, __v, userId: bodyUserId, ...allowedUpdates } = updateData;
    
    // Validate date of birth if provided
    if (allowedUpdates.dateOfBirth && !validateDateOfBirth(allowedUpdates.dateOfBirth)) {
      return res.status(400).json({ error: 'Invalid date of birth format or age requirement not met' });
    }
    
    // Sanitize text fields
    if (allowedUpdates.firstName) {
      allowedUpdates.firstName = validator.escape(allowedUpdates.firstName.trim());
    }
    if (allowedUpdates.lastName) {
      allowedUpdates.lastName = validator.escape(allowedUpdates.lastName.trim());
    }
    if (allowedUpdates.email) {
      allowedUpdates.email = validator.normalizeEmail(allowedUpdates.email);
    }
    
    const updatedUser = await User.findOneAndUpdate(
      { userId: userId },
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );
    
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.status(200).json({ message: 'Profile updated successfully', user: updatedUser });
  } catch (error) {
    console.log('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Ping endpoint
app.get('/ping', (req, res) => {
  res.status(200).json({ message: 'pong' });
});