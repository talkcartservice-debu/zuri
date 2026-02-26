// API utility with interceptors
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Load environment variables
// For Android devices, use the machine IP instead of localhost
const BASE_URL = process.env.BASE_URL || 
  (Platform.OS === 'android' ? 'http://192.168.1.2:9000' : 'http://localhost:9000');

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    // Get token from AsyncStorage
    const token = await AsyncStorage.getItem('token');
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for handling errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized access
      // Clear token, redirect to login, etc.
      console.log('Unauthorized access - token may have expired');
    }
    return Promise.reject(error);
  }
);

export default api;