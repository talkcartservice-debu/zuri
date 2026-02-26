import { v2 as cloudinary } from 'cloudinary';
import mongoose from 'mongoose';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
});

// Configure MongoDB connection
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/zuri');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1);
  }
};

// User Schema
const userSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true
  },
  firstName: String,
  lastName: String,
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: String,
  gender: String,
  dateOfBirth: String,
  type: String,
  location: String,
  travelLocation: String, // Premium: For Travel Mode
  hometown: String,
  workPlace: String,
  jobTitle: String,
  datingPreferences: [String],
  distancePreference: {
    type: Number,
    default: 50
  },
  minAgePreference: {
    type: Number,
    default: 18
  },
  maxAgePreference: {
    type: Number,
    default: 100
  },
  globalVisible: {
    type: Boolean,
    default: true
  },
  verifiedOnly: {
    type: Boolean,
    default: false
  },
  lookingFor: String,
  imageUrls: [String],
  prompts: [{
    question: String,
    answer: String
  }],
  bio: String,
  interests: [String],
  socialLinks: {
    instagram: String,
    tiktok: String,
    spotify: String
  },
  likes: {
    type: Number,
    default: 2
  },
  roses: {
    type: Number,
    default: 1
  },
  likedProfiles: [String],
  receivedLikes: [{
    userId: { type: String, required: true },
    type: { type: String, default: 'profile' },
    image: String,
    comment: String,
    prompt: {
      question: String,
      answer: String
    }
  }],
  matches: [String],
  lastLikedUserId: String, // Premium: For Undo feature
  blockedUsers: [String],
  profileViews: {
    type: Number,
    default: 0
  },
  showOnlineStatus: {
    type: Boolean,
    default: true
  },
  verified: {
    type: Boolean,
    default: false
  },
  likesLastUpdated: Date,
  subscriptions: [{
    subscriptionId: String,
    plan: String,
    planName: String,
    price: String,
    startDate: Date,
    endDate: Date,
    status: String
  }]
}, {
  timestamps: true
});

// Message Schema
const messageSchema = new mongoose.Schema({
  messageId: {
    type: String,
    required: true,
    unique: true
  },
  senderId: String,
  receiverId: String,
  message: String,
  messageType: {
    type: String,
    enum: ['text', 'image', 'file', 'system'],
    default: 'text'
  },
  mediaUrl: String,
  fileName: String,
  fileSize: Number,
  reactions: [{
    userId: String,
    emoji: String,
    timestamp: { type: Date, default: Date.now }
  }],
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: Date,
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedFor: [{
    userId: String,
    deletedAt: { type: Date, default: Date.now }
  }],
  replyTo: {
    messageId: String,
    senderId: String,
    messagePreview: String
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'seen'],
    default: 'sent'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

// Payment Schema
const paymentSchema = new mongoose.Schema({
  paymentId: {
    type: String,
    required: true,
    unique: true
  },
  userId: String,
  rosesPurchased: Number,
  timestamp: {
    type: Date,
    default: Date.now
  }
});

// Create models
const User = mongoose.model('User', userSchema);
const Message = mongoose.model('Message', messageSchema);
const Payment = mongoose.model('Payment', paymentSchema);

export { 
  cloudinary, 
  connectDB, 
  User, 
  Message, 
  Payment 
};