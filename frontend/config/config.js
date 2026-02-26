// Centralized configuration file for Zuri frontend
import { Platform } from 'react-native';

const getBackendURL = () => {
  if (Platform.OS === 'android') {
    return 'http://192.168.1.2:9000';
  }
  // For web production on Vercel
  if (Platform.OS === 'web' && !__DEV__) {
    return window.location.origin;
  }
  return process.env.BASE_URL || 'http://localhost:9000';
};

const config = {
  // API Configuration
  API: {
    BASE_URL: getBackendURL(),
    TIMEOUT: 10000,
  },
  
  // WebSocket Configuration
  WEBSOCKET: {
    BASE_URL: getBackendURL(),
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