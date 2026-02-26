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
import rateLimiter from './utils/rateLimiter.js';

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

// Helper function to check premium status
const checkPremiumStatus = async (userId) => {
  try {
    const user = await User.findOne({ userId }).select('subscriptions');
    if (!user || !user.subscriptions || user.subscriptions.length === 0) {
      return { isPremium: false, type: 'none' };
    }

    const now = new Date();
    // Find active subscription with latest end date
    const activeSub = user.subscriptions
      .filter(sub => sub.status === 'active' && new Date(sub.endDate) > now)
      .sort((a, b) => new Date(b.endDate) - new Date(a.endDate))[0];

    if (activeSub) {
      return { 
        isPremium: true, 
        type: activeSub.plan, // e.g., '1 month'
        planType: activeSub.type // e.g., 'HingePlus', 'HingeX'
      };
    }

    return { isPremium: false, type: 'none' };
  } catch (error) {
    console.error('Error checking premium status:', error);
    return { isPremium: false, type: 'none' };
  }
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
if (!process.env.VERCEL) {
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HTTP Server running on http://0.0.0.0:${PORT} (accessible at http://192.168.1.2:${PORT})`);
  });
}

// WebSocket Server Configuration - uses the same HTTP server instance
const io = new Server(httpServer, {
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:19000', 
      'http://localhost:19001', 
      'http://localhost:19006',
      'http://127.0.0.1:19000',
      'http://127.0.0.1:19001',
      'http://127.0.0.1:19006',
      'http://192.168.1.2:8081',
      'http://192.168.1.2:9000',
      'http://192.168.1.2:4000',
      'exp://*',
      '*.expo.io'
    ],
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
    allowEIO3: true
  },
  transports: ['websocket', 'polling'],
  allowUpgrades: true,
  pingInterval: 25000,
  pingTimeout: 60000
});

// Socket.io JWT Authentication Middleware
io.use((socket, next) => {
  try {
    const token = socket.handshake.query.token;
    
    if (!token) {
      console.warn('[Socket.io] Connection attempt without token');
      return next(new Error('Authentication error: No token provided'));
    }

    const decoded = jwt.verify(token, config.JWT_SECRET);
    socket.userId = decoded.userId;
    socket.userEmail = decoded.email;
    console.log(`[Socket.io] User authenticated: ${socket.userId} (${socket.userEmail})`);
    next();
  } catch (err) {
    console.error('[Socket.io] Token verification failed:', {
      error: err.message,
      name: err.name
    });
    next(new Error(`Authentication error: ${err.message}`));
  }
});

// Check email availability endpoint
app.post('/check-email', authRateLimit, async (req, res) => {
  try {
    const { email } = req.body;
    
    // Validate email format
    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    
    // Sanitize email
    const sanitizedEmail = validator.normalizeEmail(email);
    
    // Check if user already exists
    const existingUser = await User.findOne({ email: sanitizedEmail });
    
    if (existingUser) {
      return res.status(200).json({ available: false, message: 'Email already registered' });
    } else {
      return res.status(200).json({ available: true, message: 'Email is available' });
    }
  } catch (error) {
    console.log('Error checking email availability', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user status endpoint (Premium features check)
app.get('/user-status', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const premiumStatus = await checkPremiumStatus(userId);
    const user = await User.findOne({ userId }).select('travelLocation datingPreferences distancePreference minAgePreference maxAgePreference globalVisible');
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      isPremium: premiumStatus.isPremium,
      subscriptionType: premiumStatus.planType || (premiumStatus.isPremium ? 'Premium' : 'Free'),
      travelLocation: user.travelLocation,
      preferences: {
        datingPreferences: user.datingPreferences,
        distancePreference: user.distancePreference,
        minAgePreference: user.minAgePreference,
        maxAgePreference: user.maxAgePreference,
        globalVisible: user.globalVisible
      }
    });
  } catch (error) {
    console.error('Error fetching user status:', error);
    res.status(500).json({ error: 'Internal server error' });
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

// Register push notification token
app.post('/register-push-token', authenticateToken, async (req, res) => {
  const {userId} = req.body;
  const {pushToken} = req.body;

  try {
    if (!userId || !pushToken) {
      return res.status(400).json({message: 'userId and pushToken are required'});
    }

    const user = await User.findOne({userId});
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    userPushTokenMap[userId] = pushToken;
    console.log(`[Push Notifications] Registered token for user ${userId}`);

    res.status(200).json({message: 'Push token registered successfully'});
  } catch (error) {
    console.log('[Push Notifications] Error registering push token', error);
    res.status(500).json({message: 'Internal server error'});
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

// Improved matching algorithm with optimized compatibility scoring
app.get('/matches', authenticateToken, async (req, res) => {
  const {userId, page = 1, limit = 10, sortBy = 'compatibility', minAge, maxAge, verifiedOnly} = req.query;

  try {
    if (!userId) {
      return res.status(400).json({message: 'UserId is required'});
    }

    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    const premiumStatus = await checkPremiumStatus(userId);

    // Calculate user's age correctly
    const getUserAge = (dob) => {
      if (!dob) return null;
      const birthYear = parseInt(dob.substring(0, 4));
      const currentYear = new Date().getFullYear();
      const birthMonth = parseInt(dob.substring(5, 7));
      const currentMonth = new Date().getMonth() + 1;
      const age = currentYear - birthYear;
      return birthMonth > currentMonth ? age - 1 : age;
    };

    const userAge = getUserAge(user.dateOfBirth);
    const currentYear = new Date().getFullYear();
    
    // Build match query with proper filtering
    const effectiveLocation = user.travelLocation || user.location;
    let matchQuery = {
      userId: {$ne: userId},
      gender: {$in: user.datingPreferences || []},
      datingPreferences: {$in: [user.gender]},
      location: effectiveLocation, // Filter by effective location
      globalVisible: {$ne: false}, // Filter out incognito users
      $and: [
        {$expr: {$not: {$in: ["$userId", user.likedProfiles || []]}}},
        {$expr: {$not: {$in: ["$userId", user.matches || []]}}},
        {$expr: {$not: {$in: ["$userId", user.blockedUsers || []]}}}
      ]
    };

    // Add age filter if provided
    if (minAge || maxAge) {
      const ageFilters = [];
      if (minAge) {
        const maxBirthYear = currentYear - parseInt(minAge);
        ageFilters.push({dateOfBirth: {$lte: `${maxBirthYear}-12-31`}});
      }
      if (maxAge) {
        const minBirthYear = currentYear - parseInt(maxAge);
        ageFilters.push({dateOfBirth: {$gte: `${minBirthYear}-01-01`}});
      }
      if (ageFilters.length > 0) {
        matchQuery.$and.push({$or: ageFilters});
      }
    }

    // Add verified only filter (Premium feature)
    if (verifiedOnly === 'true' && premiumStatus.isPremium) {
      matchQuery.verified = true;
    }
    
    // Find potential matches with improved scoring
    const potentialMatches = await User.aggregate([
      { $match: matchQuery },
      {
        $addFields: {
          // Calculate mutual interest bonus
          mutualInterest: {
            $cond: {
              if: {$in: [userId, {$ifNull: ["$likedProfiles", []]}]},
              then: 1,
              else: 0
            }
          },
          // Calculate target user's age
          targetAge: {
            $subtract: [
              currentYear,
              {$toInt: {$substr: ["$dateOfBirth", 0, 4]}}
            ]
          },
          // HingeX Feature: Priority Ranking
          priorityScore: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: {$ifNull: ["$subscriptions", []]},
                    as: "sub",
                    in: {
                      $and: [
                        {$eq: ["$$sub.plan", "HingeX"]},
                        {$eq: ["$$sub.status", "active"]},
                        {$gt: ["$$sub.endDate", new Date()]}
                      ]
                    }
                  }
                }
              },
              then: 2.0, // High weight for priority
              else: 0
            }
          }
        }
      },
      {
        $addFields: {
          compatibilityScore: {
            $add: [
              "$priorityScore", // Add priority score directly to base
              // 1. Gender preference match - Baseline (weight: 1.0)
              {
                $cond: {
                  if: {$in: [user.gender, "$datingPreferences"]},
                  then: 1.0,
                  else: 0
                }
              },
              // 2. Age compatibility - Most important factor (weight: 1.2)
              {
                $cond: {
                  if: {$ne: ["$targetAge", null]},
                  then: {
                    $let: {
                      vars: {
                        ageDifference: {$abs: {$subtract: [userAge, "$targetAge"]}}
                      },
                      in: {
                        $switch: {
                          branches: [
                            {case: {$lte: ["$$ageDifference", 2]}, then: 1.2},
                            {case: {$lte: ["$$ageDifference", 5]}, then: 0.9},
                            {case: {$lte: ["$$ageDifference", 8]}, then: 0.6},
                            {case: {$lte: ["$$ageDifference", 12]}, then: 0.3},
                            {case: {$lte: ["$$ageDifference", 18]}, then: 0.1}
                          ],
                          default: 0
                        }
                      }
                    }
                  },
                  else: 0
                }
              },
              // 3. Location match (weight: 0.8)
              {
                $cond: {
                  if: {$eq: [user.location, "$location"]},
                  then: 0.8,
                  else: 0
                }
              },
              // 4. Looking for compatibility (weight: 0.7)
              {
                $cond: {
                  if: {$eq: [user.lookingFor, "$lookingFor"]},
                  then: 0.7,
                  else: 0
                }
              },
              // 5. Profile completeness bonus (weight: 0.5)
              {
                $let: {
                  vars: {
                    completenessScore: {
                      $divide: [
                        {
                          $add: [
                            {$cond: [{$gt: [{$size: {$ifNull: ["$imageUrls", []]}}, 0]}, 1, 0]},
                            {$cond: [{$gt: [{$size: {$ifNull: ["$prompts", []]}}, 2]}, 1, 0]},
                            {$cond: [{$ne: ["$firstName", null]}, 1, 0]},
                            {$cond: [{$ne: ["$location", null]}, 1, 0]}
                          ]
                        },
                        4
                      ]
                    }
                  },
                  in: {$multiply: ["$$completenessScore", 0.5]}
                }
              },
              // 6. Photo count bonus (weight: 0.4)
              {
                $let: {
                  vars: {
                    photoCount: {$size: {$ifNull: ["$imageUrls", []]}}
                  },
                  in: {
                    $switch: {
                      branches: [
                        {case: {$gte: ["$$photoCount", 5]}, then: 0.4},
                        {case: {$gte: ["$$photoCount", 3]}, then: 0.25},
                        {case: {$gte: ["$$photoCount", 1]}, then: 0.1}
                      ],
                      default: 0
                    }
                  }
                }
              },
              // 7. Mutual interest bonus - If target also liked user (weight: 0.6)
              {$multiply: ["$mutualInterest", 0.6]},
              // 8. Recent activity bonus (weight: 0.3)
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
        $sort: {
          ...(sortBy === 'compatibility' && {compatibilityScore: -1}),
          ...(sortBy === 'recent' && {createdAt: -1}),
          ...(sortBy === 'active' && {updatedAt: -1}),
          compatibilityScore: -1
        }
      },
      {
        $skip: (parseInt(page) - 1) * parseInt(limit)
      },
      {
        $limit: parseInt(limit)
      }
    ]);

    // Get total count for pagination
    const totalMatches = await User.countDocuments(matchQuery);

    res.status(200).json({
      matches: potentialMatches.map(match => ({
        userId: match.userId,
        firstName: match.firstName,
        lastName: match.lastName,
        gender: match.gender,
        location: match.location,
        dateOfBirth: match.dateOfBirth,
        age: match.targetAge,
        lookingFor: match.lookingFor,
        imageUrls: match.imageUrls,
        prompts: match.prompts,
        bio: match.bio || "",
        interests: match.interests || [],
        workPlace: match.workPlace || "",
        jobTitle: match.jobTitle || "",
        hometown: match.hometown || "",
        verified: match.verified || false,
        compatibilityScore: Math.min(5, Math.round(match.compatibilityScore * 100) / 100),
        lastActive: match.updatedAt,
        profileCompleteness: calculateProfileCompleteness(match),
        hasMutualInterest: match.mutualInterest === 1
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalMatches / parseInt(limit)),
        totalMatches: totalMatches,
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

    // Increment profile views if viewed by someone else
    const viewerId = req.userId;
    if (viewerId && viewerId !== userId) {
      await User.updateOne({ userId }, { $inc: { profileViews: 1 } });
    }

    // Add profile completeness to response
    const profileCompleteness = calculateProfileCompleteness(user);

    res.status(200).json({
      user: {
        ...user.toObject(),
        profileCompleteness
      }
    });
  } catch (error) {
    console.log('Error fetching user details', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// GET profile stats endpoint
app.get('/profile-stats/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findOne({ userId });
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json({
      views: user.profileViews || 0,
      likesReceived: user.receivedLikes?.length || 0,
      matches: user.matches?.length || 0,
      lastActive: user.updatedAt
    });
  } catch (error) {
    console.log('Error fetching profile stats:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// DELETE account endpoint
app.delete('/account/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Safety check: ensure authenticated user is deleting their own account
    if (req.userId !== userId) {
      return res.status(403).json({ message: 'Unauthorized to delete this account' });
    }
    
    const result = await User.deleteOne({ userId });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Also delete messages related to this user
    await Message.deleteMany({
      $or: [{ senderId: userId }, { receiverId: userId }]
    });
    
    res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.log('Error deleting account:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get personalized recommendations based on user behavior and preferences
app.get('/recommendations/:userId', authenticateToken, async (req, res) => {
  try {
    const {userId} = req.params;
    const currentYear = new Date().getFullYear();
    
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Analyze user's behavior patterns and preferences
    const analysis = {
      preferredLocations: new Map(),
      preferredAges: [],
      preferredGenders: [],
      commonInterests: new Map(),
      activityScore: 0,
      likingPatterns: 'balanced'
    };

    // Get users who liked the current user (mutual interest indicators)
    const usersWhoLikedMe = await User.find({
      'receivedLikes.userId': userId,
      userId: {$ne: userId},
      gender: {$in: user.datingPreferences || []},
      datingPreferences: {$in: [user.gender]}
    }).select('location dateOfBirth prompts gender updatedAt');

    // Analyze who likes the user to understand attractive characteristics
    usersWhoLikedMe.forEach(likingUser => {
      // Track location frequency
      if (likingUser.location) {
        analysis.preferredLocations.set(
          likingUser.location, 
          (analysis.preferredLocations.get(likingUser.location) || 0) + 1
        );
      }
      
      // Track age preferences
      if (likingUser.dateOfBirth) {
        const age = currentYear - parseInt(likingUser.dateOfBirth.substring(0, 4));
        analysis.preferredAges.push(age);
      }

      // Track gender patterns
      if (likingUser.gender) {
        analysis.preferredGenders.push(likingUser.gender);
      }
      
      // Track common interests
      if (likingUser.prompts && user.prompts) {
        likingUser.prompts.forEach(likerPrompt => {
          user.prompts.forEach(userPrompt => {
            if (likerPrompt.answer === userPrompt.answer) {
              analysis.commonInterests.set(
                userPrompt.answer,
                (analysis.commonInterests.get(userPrompt.answer) || 0) + 1
              );
            }
          });
        });
      }
    });

    // Calculate average preferred age range
    const avgAge = analysis.preferredAges.length > 0 
      ? Math.round(analysis.preferredAges.reduce((a, b) => a + b, 0) / analysis.preferredAges.length)
      : null;
    const ageRange = analysis.preferredAges.length > 0 
      ? {min: Math.min(...analysis.preferredAges), max: Math.max(...analysis.preferredAges)}
      : null;

    // Sort locations by frequency
    const topLocations = Array.from(analysis.preferredLocations.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([loc]) => loc);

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
              // 1. Location preference (weight: 0.8) - based on who likes current user
              {
                $cond: {
                  if: {$in: ["$location", topLocations]},
                  then: 0.8,
                  else: {
                    $cond: {
                      if: {$eq: ["$location", user.location]},
                      then: 0.4,
                      else: 0
                    }
                  }
                }
              },
              // 2. Age preference (weight: 1.0) - based on mutual interest patterns
              {
                $cond: {
                  if: {$ne: ["$dateOfBirth", null]},
                  then: {
                    $let: {
                      vars: {
                        targetAge: {$subtract: [currentYear, {$toInt: {$substr: ["$dateOfBirth", 0, 4]}}]}
                      },
                      in: {
                        $cond: {
                          if: {
                            $and: [
                              {$ne: [avgAge, null]},
                              {$gte: ["$$targetAge", {$subtract: [avgAge, 5]}]},
                              {$lte: ["$$targetAge", {$add: [avgAge, 5]}]}
                            ]
                          },
                          then: 1.0,
                          else: {
                            $cond: {
                              if: {
                                $and: [
                                  {$ne: [ageRange, null]},
                                  {$gte: ["$$targetAge", ageRange.min]},
                                  {$lte: ["$$targetAge", ageRange.max]}
                                ]
                              },
                              then: 0.6,
                              else: 0.1
                            }
                          }
                        }
                      }
                    }
                  },
                  else: 0
                }
              },
              // 3. Profile quality (weight: 0.6)
              {
                $let: {
                  vars: {
                    photoCount: {$size: {$ifNull: ["$imageUrls", []]}},
                    promptCount: {$size: {$ifNull: ["$prompts", []]}}
                  },
                  in: {
                    $switch: {
                      branches: [
                        {case: {$and: [{$gte: ["$$photoCount", 3]}, {$gte: ["$$promptCount", 2]}]}, then: 0.6},
                        {case: {$and: [{$gte: ["$$photoCount", 2]}, {$gte: ["$$promptCount", 1]}]}, then: 0.3},
                        {case: {$gte: ["$$photoCount", 1]}, then: 0.15}
                      ],
                      default: 0
                    }
                  }
                }
              },
              // 4. Looking for match (weight: 0.5)
              {
                $cond: {
                  if: {$eq: ["$lookingFor", user.lookingFor]},
                  then: 0.5,
                  else: 0.1
                }
              },
              // 5. Recent activity (weight: 0.3)
              {
                $cond: {
                  if: {$gte: ["$updatedAt", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)]},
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
          recommendationScore: {$gte: 0.2}
        }
      },
      {
        $sort: {recommendationScore: -1, createdAt: -1}
      },
      {
        $limit: 20
      }
    ]);

    res.status(200).json({
      recommendations: recommendations.map(rec => ({
        userId: rec.userId,
        firstName: rec.firstName,
        lastName: rec.lastName,
        location: rec.location,
        dateOfBirth: rec.dateOfBirth,
        age: rec.dateOfBirth ? currentYear - parseInt(rec.dateOfBirth.substring(0, 4)) : null,
        imageUrls: rec.imageUrls,
        prompts: rec.prompts,
        lookingFor: rec.lookingFor,
        recommendationScore: Math.min(5, Math.round(rec.recommendationScore * 100) / 100),
        profileCompleteness: calculateProfileCompleteness(rec)
      })),
      analysis: {
        totalUsersWhoLikedYou: usersWhoLikedMe.length,
        topLocations: topLocations.slice(0, 3),
        preferredAgeRange: ageRange ? `${ageRange.min}-${ageRange.max}` : 'Not enough data',
        averagePreferredAge: avgAge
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

    const enrichedMatches = matchedUsers.map(match => {
      const matchObj = match.toObject();
      const isHingeX = match.subscriptions?.some(sub => 
        sub.plan === 'HingeX' && 
        sub.status === 'active' && 
        new Date(sub.endDate) > new Date()
      );
      
      return {
        ...matchObj,
        isHingeX: !!isHingeX
      };
    });

    res.status(200).json({matches: enrichedMatches});
  } catch (error) {
    console.log('Error getting matches', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Get user presence status endpoint
app.get('/user-presence/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Get presence from userPresenceMap (in-memory)
    const presenceData = userPresenceMap[userId];
    const presence = {
      userId,
      status: presenceData?.status || 'offline',
      isOnline: presenceData?.status === 'online',
      lastSeen: presenceData?.lastSeen,
      connectedAt: presenceData?.connectedAt
    };

    res.status(200).json(presence);
  } catch (error) {
    console.error('Error getting user presence', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get batch user presence status endpoint
app.post('/user-presence-batch', authenticateToken, async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds)) {
      return res.status(400).json({ error: 'userIds array is required' });
    }

    const presences = userIds.map(userId => ({
      userId,
      status: userPresenceMap[userId]?.status || 'offline',
      isOnline: userPresenceMap[userId]?.status === 'online',
      lastSeen: userPresenceMap[userId]?.lastSeen,
      connectedAt: userPresenceMap[userId]?.connectedAt
    }));

    res.status(200).json({ presences });
  } catch (error) {
    console.error('Error getting user presence batch', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get rate limit status endpoint
app.get('/rate-limit-status/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const status = rateLimiter.getStatus(userId);

    res.status(200).json({
      userId,
      ...status
    });
  } catch (error) {
    console.error('Error getting rate limit status', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Advanced discovery with filters and sorting options
app.get('/discover/:userId', authenticateToken, async (req, res) => {
  try {
    const {userId} = req.params;
    const {
      page = 1, 
      limit = 15, 
      sortBy = 'compatibility',
      minAge,
      maxAge,
      location,
      lookingFor,
      minPhotos = 0,
      onlineOnly = false,
      hasCommonInterests = false
    } = req.query;

    const currentYear = new Date().getFullYear();
    const user = await User.findOne({userId: userId});
    
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Use user preferences if query params are missing
    const finalMinAge = minAge || user.minAgePreference;
    const finalMaxAge = maxAge || user.maxAgePreference;
    const finalLookingFor = lookingFor || user.lookingFor;

    // Build comprehensive filter query
    let discoveryQuery = {
      userId: {$ne: userId},
      gender: {$in: user.datingPreferences || []},
      datingPreferences: {$in: [user.gender]},
      globalVisible: {$ne: false}, // Incognito mode: Hide users who opted out
      $and: [
        {$expr: {$not: {$in: ["$userId", user.likedProfiles || []]}}},
        {$expr: {$not: {$in: ["$userId", user.matches || []]}}},
        {$expr: {$not: {$in: ["$userId", user.blockedUsers || []]}}}
      ]
    };

    // Apply filters
    if (finalMinAge || finalMaxAge) {
      const ageFilters = [];
      if (finalMinAge) {
        const maxBirthYear = currentYear - parseInt(finalMinAge);
        ageFilters.push({dateOfBirth: {$lte: `${maxBirthYear}-12-31`}});
      }
      if (finalMaxAge) {
        const minBirthYear = currentYear - parseInt(finalMaxAge);
        ageFilters.push({dateOfBirth: {$gte: `${minBirthYear}-01-01`}});
      }
      if (ageFilters.length > 0) {
        discoveryQuery.$and.push({$or: ageFilters});
      }
    }

    if (location) {
      discoveryQuery.$or = [
        { location: { $regex: location, $options: 'i' } },
        { travelLocation: { $regex: location, $options: 'i' } }
      ];
    } else {
      // Use user's own location or travel location as filter base if they have one
      const userEffectiveLocation = user.travelLocation || user.location;
      if (userEffectiveLocation) {
        discoveryQuery.$or = [
          { location: { $regex: userEffectiveLocation, $options: 'i' } },
          { travelLocation: { $regex: userEffectiveLocation, $options: 'i' } }
        ];
      }
    }

    if (finalLookingFor) {
      discoveryQuery.lookingFor = finalLookingFor;
    }

    if (minPhotos > 0) {
      discoveryQuery.imageUrls = {$exists: true, $not: {$size: 0}};
    }

    if (onlineOnly === 'true') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      discoveryQuery.updatedAt = {$gte: sevenDaysAgo};
    }

    // Get results with scores
    const discoveryResults = await User.aggregate([
      {$match: discoveryQuery},
      {
        $addFields: {
          targetAge: {
            $subtract: [
              currentYear,
              {$toInt: {$substr: ["$dateOfBirth", 0, 4]}}
            ]
          },
          commonInterestCount: {
            $cond: {
              if: {$and: [{$gt: [{$size: {$ifNull: ["$prompts", []]}}, 0]}, {$gt: [{$size: {$ifNull: [user.prompts, []]}}, 0]}]},
              then: {
                $size: {
                  $setIntersection: [
                    {$map: {input: {$ifNull: ["$prompts", []]}, as: "p", in: "$$p.answer"}},
                    {$map: {input: user.prompts, as: "p", in: "$$p.answer"}}
                  ]
                }
              },
              else: 0
            }
          },
          // HingeX Feature: Top of the Stack
          priorityScore: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: {$ifNull: ["$subscriptions", []]},
                    as: "sub",
                    in: {
                      $and: [
                        {$eq: ["$$sub.type", "HingeX"]},
                        {$eq: ["$$sub.status", "active"]},
                        {$gt: ["$$sub.endDate", new Date()]}
                      ]
                    }
                  }
                }
              },
              then: 1,
              else: 0
            }
          }
        }
      }
    ]);

    // Post-processing filtering and sorting
    let results = discoveryResults;

    if (hasCommonInterests === 'true') {
      results = results.filter(r => r.commonInterestCount > 0);
    }

    if (minPhotos > 0) {
      results = results.filter(r => (r.imageUrls?.length || 0) >= minPhotos);
    }

    // Apply sorting
    const sortMap = {
      'compatibility': (a, b) => {
        // HingeX users go to top
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        return (b.compatibilityScore || 0) - (a.compatibilityScore || 0);
      },
      'newest': (a, b) => {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        return new Date(b.createdAt) - new Date(a.createdAt);
      },
      'active': (a, b) => {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      },
      'photos': (a, b) => {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        return (b.imageUrls?.length || 0) - (a.imageUrls?.length || 0);
      }
    };

    results.sort(sortMap[sortBy] || sortMap['compatibility']);

    // Apply pagination
    const startIndex = (parseInt(page) - 1) * parseInt(limit);
    const paginatedResults = results.slice(startIndex, startIndex + parseInt(limit));

    res.status(200).json({
      profiles: paginatedResults.map(profile => ({
        userId: profile.userId,
        firstName: profile.firstName,
        lastName: profile.lastName,
        gender: profile.gender,
        location: profile.location,
        age: profile.targetAge,
        lookingFor: profile.lookingFor,
        imageUrls: profile.imageUrls,
        prompts: profile.prompts,
        profileCompleteness: calculateProfileCompleteness(profile),
        commonInterests: profile.commonInterestCount || 0,
        lastActive: profile.updatedAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(results.length / parseInt(limit)),
        totalProfiles: results.length,
        filters: {
          ageRange: minAge || maxAge ? `${minAge || '18'}-${maxAge || '100'}` : 'all',
          location: location || 'all',
          lookingFor: lookingFor || 'all',
          sortBy: sortBy
        }
      }
    });
  } catch (error) {
    console.log('Error in discovery endpoint:', error);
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

    const premiumStatus = await checkPremiumStatus(userId);
    const isPremium = premiumStatus.isPremium;

    // Check daily like limit - Bypass for premium users
    if (!isPremium) {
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
          isPremium: false
        });
      }
      
      // Decrement likes for free users
      user.likes = user.likes - 1;
    }

    // Prevent double like
    if (user.likedProfiles.includes(likedUserId)) {
      return res.status(400).json({message: 'Already liked this user'});
    }

    // Add to liked profiles
    user.likedProfiles.push(likedUserId);
    user.lastLikedUserId = likedUserId;
    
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

// Undo last like endpoint (Premium HingeX feature)
app.post('/undo-like', authenticateToken, async (req, res) => {
  const { userId } = req.body;

  try {
    const user = await User.findOne({ userId });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const premiumStatus = await checkPremiumStatus(userId);
    if (!premiumStatus.isPremium || premiumStatus.planType !== 'HingeX') {
      return res.status(403).json({ 
        message: 'Undo is only available for HingeX subscribers',
        isPremium: false
      });
    }

    if (!user.lastLikedUserId) {
      return res.status(400).json({ message: 'No like to undo' });
    }

    const likedUserId = user.lastLikedUserId;
    const likedUser = await User.findOne({ userId: likedUserId });

    // Remove from likedProfiles
    user.likedProfiles = user.likedProfiles.filter(id => id !== likedUserId);
    user.lastLikedUserId = null;

    if (likedUser) {
      // Remove from receivedLikes
      likedUser.receivedLikes = likedUser.receivedLikes.filter(like => like.userId !== userId);
      
      // Remove from matches if a match was created
      user.matches = user.matches.filter(id => id !== likedUserId);
      likedUser.matches = likedUser.matches.filter(id => id !== userId);
      
      await likedUser.save();
    }

    await user.save();

    res.status(200).json({ message: 'Like undone successfully' });
  } catch (error) {
    console.log('Error undoing like', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Travel Mode endpoint (Premium feature)
app.post('/travel-mode', authenticateToken, async (req, res) => {
  const { userId, travelLocation } = req.body;

  try {
    const user = await User.findOne({ userId });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const premiumStatus = await checkPremiumStatus(userId);
    if (!premiumStatus.isPremium) {
      return res.status(403).json({ 
        message: 'Travel Mode is a premium feature',
        isPremium: false
      });
    }

    user.travelLocation = travelLocation; // Can be null to disable
    await user.save();

    res.status(200).json({ 
      message: travelLocation ? `Travel Mode activated for ${travelLocation}` : 'Travel Mode disabled',
      travelLocation: user.travelLocation
    });
  } catch (error) {
    console.log('Error in travel mode', error);
    res.status(500).json({ message: 'Internal server error' });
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

    const premiumStatus = await checkPremiumStatus(userId);
    const isPremium = premiumStatus.isPremium;

    // Enrich received likes with user data
    const enrichedLikes = await Promise.all(
      user.receivedLikes.map(async (like) => {
        const likedUser = await User.findOne({userId: like.userId});
        const likedUserPremium = likedUser ? await checkPremiumStatus(like.userId) : { isPremium: false, planType: 'none' };
        const isHingeX = likedUserPremium.isPremium && likedUserPremium.planType === 'HingeX';
        
        if (!isPremium) {
          // Blur/Mask data for non-premium users
          return {
            ...like.toObject(),
            userId: 'hidden',
            isPriority: isHingeX,
            user: {
              userId: 'hidden',
              firstName: 'Premium User',
              lastName: '',
              imageUrls: ['https://via.placeholder.com/400x400.png?text=Upgrade+to+See'],
              isBlurred: true
            }
          };
        }

        return {
          ...like.toObject(),
          isPriority: isHingeX,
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

    // Sort likes: HingeX (isPriority) users first
    enrichedLikes.sort((a, b) => {
      if (a.isPriority && !b.isPriority) return -1;
      if (!a.isPriority && b.isPriority) return 1;
      return 0;
    });

    res.status(200).json({
      receivedLikes: enrichedLikes,
      isPremium: isPremium
    });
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

  try {
    const user = await User.findOne({userId: userId});
    const likedUser = await User.findOne({userId: likedUserId});

    if (!user || !likedUser) {
      return res.status(404).json({message: 'User not found'});
    }

    if (user.roses <= 0) {
      return res.status(403).json({message: 'No roses remaining'});
    }

    user.roses -= 1;
    user.likedProfiles.push(likedUserId);
    
    likedUser.receivedLikes.push({
      userId,
      type: 'rose',
      image,
      comment,
      prompt
    });

    await user.save();
    await likedUser.save();

    res.status(200).json({message: 'Rose sent successfully!'});
  } catch (error) {
    res.status(500).json({message: 'Internal server error'});
  }
});

// Dislike profile endpoint
app.post('/dislike-profile', authenticateToken, async (req, res) => {
  const {userId, dislikedUserId} = req.body;

  if (!userId || !dislikedUserId) {
    return res.status(400).json({message: 'Missing required parameters'});
  }

  try {
    const user = await User.findOne({userId});
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    // Add to blockedUsers to hide from future matches
    if (!user.blockedUsers.includes(dislikedUserId)) {
      user.blockedUsers.push(dislikedUserId);
      await user.save();
    }

    res.status(200).json({message: 'Profile disliked successfully'});
  } catch (error) {
    console.log('Error disliking profile:', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Update discovery settings endpoint
app.post('/update-discovery-settings', authenticateToken, async (req, res) => {
  const {userId, distancePreference, ageRange, showMe, globalVisible, verifiedOnly} = req.body;

  if (!userId) {
    return res.status(400).json({message: 'userId is required'});
  }

  try {
    const user = await User.findOne({userId});
    if (!user) {
      return res.status(404).json({message: 'User not found'});
    }

    const premiumStatus = await checkPremiumStatus(userId);

    const updateData = {};
    if (showMe) updateData.datingPreferences = [showMe];
    if (distancePreference) updateData.distancePreference = distancePreference;
    if (ageRange && Array.isArray(ageRange)) {
      updateData.minAgePreference = ageRange[0];
      updateData.maxAgePreference = ageRange[1];
    }
    if (typeof globalVisible === 'boolean') updateData.globalVisible = globalVisible;
    if (typeof verifiedOnly === 'boolean') {
      // Only premium users can use verifiedOnly filter
      updateData.verifiedOnly = premiumStatus.isPremium ? verifiedOnly : false;
    }
    
    if (Object.keys(updateData).length > 0) {
      await User.updateOne({userId}, {$set: updateData});
    }

    res.status(200).json({message: 'Discovery settings updated successfully'});
  } catch (error) {
    console.log('Error updating discovery settings:', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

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
      globalVisible: {$ne: false}, // Filter out incognito users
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

// DUPLICATE REMOVED: Preventing redeclaration error
// Original declaration at lines ~155-172

// Push notification helper function
const sendPushNotification = async (pushToken, notification) => {
  try {
    const expoUrl = 'https://exp.host/--/api/v2/push/send';
    
    const response = await fetch(expoUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: pushToken,
        sound: 'default',
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        ttl: 24 * 60 * 60
      })
    });

    if (!response.ok) {
      console.warn(`[Push Notifications] Failed to send notification: ${response.status}`);
      return false;
    }

    console.log(`[Push Notifications] Notification sent successfully to ${pushToken.substring(0, 20)}...`);
    return true;
  } catch (error) {
    console.error('[Push Notifications] Error sending push notification:', error);
    return false;
  }
};

const userSocketMap = {};
const userTypingMap = {};
const userPresenceMap = {}; // Track user online status
const userPushTokenMap = {}; // Track user push notification tokens

io.on('connection', async socket => {
  const userId = socket.userId;

  if (userId) {
    userSocketMap[userId] = socket.id;
    
    // Fetch user preference for online status
    const user = await User.findOne({ userId }).select('showOnlineStatus');
    const isVisible = user ? user.showOnlineStatus : true;

    userPresenceMap[userId] = {
      status: isVisible ? 'online' : 'hidden',
      connectedAt: new Date(),
      socketId: socket.id
    };

    console.log(`[Socket.io] User ${userId} connected with socket ${socket.id} (Visible: ${isVisible})`);

    // Only broadcast if user wants to be seen online
    if (isVisible) {
      io.emit('userOnline', { 
        userId,
        status: 'online',
        timestamp: new Date().toISOString()
      });
    }
  } else {
    console.warn('[Socket.io] Connection without authenticated userId - disconnecting');
    socket.disconnect(true);
    return;
  }

  socket.on('disconnect', (reason) => {
    console.log(`[Socket.io] User ${userId} disconnected (reason: ${reason})`);
    
    const wasVisible = userPresenceMap[userId]?.status === 'online';
    
    delete userSocketMap[userId];
    userPresenceMap[userId] = {
      status: 'offline',
      disconnectedAt: new Date(),
      lastSeen: new Date().toISOString()
    };

    // Only broadcast offline status if user was visible while online
    if (wasVisible) {
      io.emit('userOffline', {
        userId,
        status: 'offline',
        lastSeen: new Date().toISOString(),
        timestamp: new Date().toISOString()
      });
    }
    // Remove user from typing map
    Object.keys(userTypingMap).forEach(chatId => {
      if (userTypingMap[chatId] && userTypingMap[chatId][userId]) {
        delete userTypingMap[chatId][userId];
        // Notify others in chat that user stopped typing
        io.to(chatId).emit('userStoppedTyping', { userId });
      }
    });
  });

  socket.on('error', (error) => {
    console.error(`[Socket.io] Socket error for user ${userId}:`, error);
  });

  // Handle message sending
  socket.on('sendMessage', async ({ senderId, receiverId, message, messageType = 'text', mediaUrl = null, replyTo = null }) => {
    try {
      // Validate that senderId matches authenticated user
      if (senderId !== socket.userId) {
        console.warn(`[Socket.io] Security violation: User ${socket.userId} trying to send as ${senderId}`);
        socket.emit('messageError', { error: 'Unauthorized: senderId mismatch' });
        return;
      }

      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(senderId, 'sendMessage');
      if (!rateLimitCheck.allowed) {
        console.warn(`[Socket.io] Rate limit exceeded for user ${senderId}. Spam level: ${rateLimitCheck.spamLevel}`);
        socket.emit('rateLimitError', {
          error: 'Too many messages. Please slow down.',
          remainingSeconds: rateLimitCheck.remainingSeconds,
          spamLevel: rateLimitCheck.spamLevel
        });
        return;
      }

      // Validate required fields
      if (!receiverId || !message) {
        socket.emit('messageError', { error: 'Missing required fields: receiverId, message' });
        return;
      }

      // Validate message content
      if (typeof message !== 'string' || message.trim().length === 0) {
        socket.emit('messageError', { error: 'Message cannot be empty' });
        return;
      }

      if (message.length > 5000) {
        socket.emit('messageError', { error: 'Message exceeds maximum length of 5000 characters' });
        return;
      }

      // Validate IDs format and prevent self-messaging
      if (senderId === receiverId) {
        socket.emit('messageError', { error: 'Cannot send message to yourself' });
        return;
      }

      // Sanitize message content
      const sanitizedMessage = message.trim();

      const messageId = crypto.randomUUID();
      
      const newMessage = new Message({
        messageId,
        senderId,
        receiverId,
        message: sanitizedMessage,
        messageType,
        mediaUrl,
        replyTo,
        status: 'sent'
      });

      await newMessage.save();
      console.log(`[Socket.io] Message saved: ${messageId}`);
      
      const receiverSocketId = userSocketMap[receiverId];
      if (receiverSocketId) {
        console.log(`[Socket.io] Delivering message to ${receiverId}`);
        io.to(receiverSocketId).emit('receiveMessage', {
          messageId,
          senderId,
          receiverId,
          message: sanitizedMessage,
          messageType,
          mediaUrl,
          replyTo,
          timestamp: new Date().toISOString(),
          status: 'delivered'
        });
        
        // Update message status to delivered
        await Message.findOneAndUpdate({ messageId }, { status: 'delivered' });
      } else {
        console.log(`[Socket.io] Receiver ${receiverId} offline, message will be retrieved later`);
        
        // Send push notification if receiver has registered a push token
        const pushToken = userPushTokenMap[receiverId];
        if (pushToken) {
          await sendPushNotification(pushToken, {
            title: 'New Message',
            body: sanitizedMessage.substring(0, 100),
            data: {
              senderId,
              receiverId,
              messageId,
              conversationId: `${senderId}-${receiverId}`
            }
          });
        }
      }
      
      // Emit back to sender
      socket.emit('messageSent', {
        messageId,
        status: 'sent'
      });
      
    } catch (error) {
      console.error('[Socket.io] Error sending message:', error);
      socket.emit('messageError', { error: 'Failed to send message' });
    }
  });

  // Handle message read status
  socket.on('markAsRead', async ({ messageId, userId }) => {
    try {
      // Validate userId
      if (userId !== socket.userId) {
        console.warn(`[Socket.io] Read status - userId mismatch`);
        return;
      }

      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(userId, 'markAsRead');
      if (!rateLimitCheck.allowed) {
        return;
      }

      const message = await Message.findOne({ messageId });
      if (message && message.receiverId === userId) {
        message.isRead = true;
        message.readAt = new Date();
        message.status = 'seen';
        await message.save();
        
        console.log(`[Socket.io] Message marked as read: ${messageId}`);
        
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
      console.error('[Socket.io] Error marking message as read:', error);
    }
  });

  // Handle typing indicators
  socket.on('typingStart', ({ chatId, userId }) => {
    try {
      if (userId !== socket.userId) {
        console.warn(`[Socket.io] Typing event - userId mismatch`);
        return;
      }

      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(userId, 'typingStart');
      if (!rateLimitCheck.allowed) {
        return;
      }

      if (!userTypingMap[chatId]) {
        userTypingMap[chatId] = {};
      }
      userTypingMap[chatId][userId] = true;
      socket.to(chatId).emit('userTyping', { userId });
    } catch (error) {
      console.error('[Socket.io] Error in typingStart:', error);
    }
  });

  socket.on('typingStop', ({ chatId, userId }) => {
    try {
      if (userId !== socket.userId) {
        console.warn(`[Socket.io] Typing stop event - userId mismatch`);
        return;
      }

      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(userId, 'typingStop');
      if (!rateLimitCheck.allowed) {
        return;
      }

      if (userTypingMap[chatId]) {
        delete userTypingMap[chatId][userId];
        socket.to(chatId).emit('userStoppedTyping', { userId });
      }
    } catch (error) {
      console.error('[Socket.io] Error in typingStop:', error);
    }
  });

  // Handle message reactions
  socket.on('addReaction', async ({ messageId, userId, emoji }) => {
    try {
      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(userId, 'addReaction');
      if (!rateLimitCheck.allowed) {
        socket.emit('rateLimitError', {
          error: 'Too many reactions. Please slow down.',
          remainingSeconds: rateLimitCheck.remainingSeconds
        });
        return;
      }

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
      // Rate limiting check
      const rateLimitCheck = rateLimiter.isAllowed(userId, 'deleteMessage');
      if (!rateLimitCheck.allowed) {
        socket.emit('rateLimitError', {
          error: 'Too many deletions. Please slow down.',
          remainingSeconds: rateLimitCheck.remainingSeconds
        });
        return;
      }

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

  // Handle presence check/update
  socket.on('checkPresence', ({ targetUserId }, callback) => {
    try {
      const presence = userPresenceMap[targetUserId] || { status: 'offline', lastSeen: null };
      console.log(`[Socket.io] Presence check for ${targetUserId}:`, presence);
      
      if (callback) {
        callback({
          userId: targetUserId,
          status: presence.status,
          lastSeen: presence.lastSeen,
          isOnline: presence.status === 'online'
        });
      }
    } catch (error) {
      console.error('[Socket.io] Error checking presence:', error);
      if (callback) {
        callback({ error: 'Failed to check presence' });
      }
    }
  });

  // Handle batch presence check (for multiple users)
  socket.on('checkPresenceBatch', ({ userIds }, callback) => {
    try {
      const presences = userIds.map(userId => ({
        userId,
        status: userPresenceMap[userId]?.status || 'offline',
        lastSeen: userPresenceMap[userId]?.lastSeen,
        isOnline: userPresenceMap[userId]?.status === 'online'
      }));
      
      console.log(`[Socket.io] Batch presence check for ${userIds.length} users`);
      
      if (callback) {
        callback({ presences });
      }
    } catch (error) {
      console.error('[Socket.io] Error checking batch presence:', error);
      if (callback) {
        callback({ error: 'Failed to check presence batch' });
      }
    }
  });

  // Join chat room
  socket.on('joinChat', ({ chatId }) => {
    try {
      if (!chatId) {
        socket.emit('messageError', { error: 'chatId is required' });
        return;
      }
      socket.join(chatId);
      console.log(`[Socket.io] User ${socket.userId} joined chat ${chatId}`);
      
      // Notify others that user joined
      socket.to(chatId).emit('userJoined', { userId: socket.userId });
    } catch (error) {
      console.error('[Socket.io] Error in joinChat:', error);
      socket.emit('messageError', { error: 'Failed to join chat' });
    }
  });

  // Leave chat room
  socket.on('leaveChat', ({ chatId }) => {
    try {
      if (!chatId) {
        return;
      }
      socket.leave(chatId);
      console.log(`[Socket.io] User ${socket.userId} left chat ${chatId}`);
      
      // Notify others that user left
      socket.to(chatId).emit('userLeft', { userId: socket.userId });
    } catch (error) {
      console.error('[Socket.io] Error in leaveChat:', error);
    }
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
      io.to(receiverSocketId).emit('receiveMessage', {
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
    const {senderId, receiverId, limit = 50, offset = 0, before = null} = req.query;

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

    const parsedLimit = Math.min(parseInt(limit) || 50, 100);
    const parsedOffset = parseInt(offset) || 0;

    const messages = await Message.find(query)
      .sort({timestamp: -1})
      .skip(parsedOffset)
      .limit(parsedLimit)
      .exec();

    // Reverse to show in ascending order for display
    messages.reverse();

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
    const {limit = 20, offset = 0} = req.query;

    // Get all messages where user is sender or receiver
    // We get more messages to ensure we can build a decent conversation list
    const messages = await Message.find({
      $or: [
        {senderId: userId},
        {receiverId: userId}
      ],
      isDeleted: false,
      deletedFor: { $not: { $elemMatch: { userId: userId } } }
    })
    .sort({timestamp: -1})
    .limit(2000); // Increased to get more potential conversations

    // Group by conversation partner
    const conversationsMap = {};
    
    messages.forEach(msg => {
      const otherUserId = msg.senderId === userId ? msg.receiverId : msg.senderId;
      
      if (!conversationsMap[otherUserId]) {
        conversationsMap[otherUserId] = {
          userId: otherUserId,
          lastMessage: msg,
          unreadCount: 0,
          lastActive: msg.timestamp
        };
      }
      
      // Count unread messages
      if (msg.receiverId === userId && !msg.isRead) {
        conversationsMap[otherUserId].unreadCount++;
      }
      
      // Update last active if needed (should already be latest due to sort)
      if (msg.timestamp > conversationsMap[otherUserId].lastActive) {
        conversationsMap[otherUserId].lastActive = msg.timestamp;
        conversationsMap[otherUserId].lastMessage = msg;
      }
    });

    // Convert to array and sort by last active
    const fullConversationList = Object.values(conversationsMap)
      .sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive));

    // Apply pagination
    const parsedLimit = parseInt(limit);
    const parsedOffset = parseInt(offset);
    const conversationList = fullConversationList.slice(parsedOffset, parsedOffset + parsedLimit);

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

    res.status(200).json({
      success: true,
      data: enrichedConversations,
      total: fullConversationList.length,
      hasMore: parsedOffset + parsedLimit < fullConversationList.length
    });
  } catch (error) {
    console.log('Error fetching conversations', error);
    res.status(500).json({message: 'Internal server error'});
  }
});

// Search messages endpoint
app.get('/search-messages', authenticateToken, async (req, res) => {
  try {
    const { userId, query, conversationId, limit = 20, offset = 0 } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    if (!query || query.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    let searchQuery = {
      $or: [
        { senderId: userId },
        { receiverId: userId }
      ],
      isDeleted: false,
      deletedFor: { $not: { $elemMatch: { userId: userId } } },
      message: { $regex: query.trim(), $options: 'i' }
    };

    if (conversationId) {
      const [userId1, userId2] = conversationId.split('_');
      searchQuery = {
        ...searchQuery,
        $and: [
          {
            $or: [
              { $and: [{ senderId: userId1 }, { receiverId: userId2 }] },
              { $and: [{ senderId: userId2 }, { receiverId: userId1 }] }
            ]
          }
        ]
      };
    }

    const messages = await Message.find(searchQuery)
      .sort({ timestamp: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit));

    const totalCount = await Message.countDocuments(searchQuery);

    res.status(200).json({
      messages,
      totalCount,
      offset: parseInt(offset),
      limit: parseInt(limit),
      hasMore: (parseInt(offset) + parseInt(limit)) < totalCount
    });
  } catch (error) {
    console.error('Error searching messages:', error);
    res.status(500).json({ message: 'Internal server error' });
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
      console.warn('[Upload] No file provided in request');
      return res.status(400).json({ error: 'No file uploaded' });
    }

    console.log(`[Upload] Processing file: ${req.file.originalname}, size: ${req.file.size} bytes`);

    // Check if Cloudinary is configured
    const isCloudinaryConfigured = 
      process.env.CLOUDINARY_CLOUD_NAME && 
      process.env.CLOUDINARY_CLOUD_NAME !== 'your_cloud_name' &&
      process.env.CLOUDINARY_CLOUD_NAME !== '';

    if (!isCloudinaryConfigured) {
      console.warn('[Upload] Cloudinary not configured. Using placeholder URL.');
      // Use a more reliable placeholder service (ui-avatars or picsum)
      const timestamp = Date.now();
      const seed = Math.floor(Math.random() * 1000000);
      return res.status(200).json({
        message: 'Upload simulated (Cloudinary not configured)',
        url: `https://picsum.photos/seed/${seed}/400/400`,
        public_id: `placeholder_${timestamp}`
      });
    }

    if (!cloudinary || !cloudinary.uploader) {
      throw new Error('Cloudinary library not properly initialized');
    }

    // Upload to Cloudinary
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: 'zuri_app' },
        (error, result) => {
          if (error) {
            console.error('[Cloudinary] Stream upload error:', error);
            reject(error);
          } else {
            resolve(result);
          }
        }
      );
      
      if (!uploadStream) {
        return reject(new Error('Failed to create upload stream'));
      }

      uploadStream.end(req.file.buffer);
    });

    console.log('[Upload] Cloudinary upload successful:', result.public_id);

    res.status(200).json({
      message: 'File uploaded successfully',
      url: result.secure_url,
      public_id: result.public_id
    });
  } catch (error) {
    console.error('[Upload] Critical error:', error);
    res.status(500).json({ 
      error: 'Upload failed',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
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

    // Premium Feature: Verified Badge
    if (allowedUpdates.verified === true) {
      const premiumStatus = await checkPremiumStatus(userId);
      if (!premiumStatus.isPremium) {
        delete allowedUpdates.verified; // Only premium users can be verified
      }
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

export default app;