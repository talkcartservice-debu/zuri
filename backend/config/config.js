// Centralized configuration for Zuri backend
const config = {
  // Server Configuration
  SERVER: {
    PORT: process.env.PORT || 9000,
    WS_PORT: process.env.WS_PORT || 4000,
  },
  
  // Cloudinary Configuration
  CLOUDINARY: {
    CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
    API_KEY: process.env.CLOUDINARY_API_KEY || '',
    API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  },
  
  // Database Configuration
  DATABASE: {
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/zuri',
  },
  
  // Security
  JWT_SECRET: process.env.JWT_SECRET || 'zuri_default_secret_key_2024',
  
  // Environment
  ENVIRONMENT: process.env.NODE_ENV || 'development',
};

export default config;