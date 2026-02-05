// Centralized configuration file for Zuri frontend
const config = {
  // API Configuration
  API: {
    BASE_URL: process.env.BASE_URL || 'http://localhost:9000',
    TIMEOUT: 10000,
  },
  
  // WebSocket Configuration
  WEBSOCKET: {
    BASE_URL: process.env.WS_URL || 'http://localhost:4000',
  },
  
  // Cloudinary Configuration
  CLOUDINARY: {
    CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
    API_KEY: process.env.CLOUDINARY_API_KEY || '',
    API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  },
  
  // Environment
  ENVIRONMENT: process.env.NODE_ENV || 'development',
  
  // App Configuration
  APP: {
    NAME: 'Zuri',
    VERSION: '1.0.0',
  }
};

export default config;