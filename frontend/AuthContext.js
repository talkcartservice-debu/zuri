import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './utils/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    console.warn('useAuth called outside AuthProvider');
    return { token: null, login: () => {}, logout: () => {}, isLoading: true };
  }
  return context;
};

export { AuthContext };

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isPremium, setIsPremium] = useState(false);
  const [subscriptionType, setSubscriptionType] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshUserStatus = async (uid) => {
    try {
      const response = await api.get(`/user-status?userId=${uid || userId}`);
      setIsPremium(response.data.isPremium);
      setSubscriptionType(response.data.subscriptionType);
    } catch (error) {
      console.log('[AuthContext] Error fetching user status:', error);
    }
  };

  const decodeUserId = (token) => {
    try {
      if (!token) return null;
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = parts[1];
      
      // Robust base64 decoding for React Native
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const pad = base64.length % 4;
      const paddedBase64 = pad ? base64 + '='.repeat(4 - pad) : base64;
      
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
      let str = '';
      for (let i = 0; i < paddedBase64.length; i += 4) {
        const a = chars.indexOf(paddedBase64[i]);
        const b = chars.indexOf(paddedBase64[i + 1]);
        const c = chars.indexOf(paddedBase64[i + 2]);
        const d = chars.indexOf(paddedBase64[i + 3]);
        
        str += String.fromCharCode((a << 2) | (b >> 4));
        if (c !== 64) str += String.fromCharCode(((b & 15) << 4) | (c >> 2));
        if (d !== 64) str += String.fromCharCode(((c & 3) << 6) | d);
      }
      
      const jsonPayload = decodeURIComponent(str.split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      
      const decoded = JSON.parse(jsonPayload);
      return decoded.userId || decoded.sub || decoded.id;
    } catch (error) {
      console.error('[AuthContext] Error decoding token:', error);
      return null;
    }
  };

  useEffect(() => {
    console.log('[AuthContext] Initializing...');
    loadStoredToken();
  }, []);

  const loadStoredToken = async () => {
    try {
      console.log('[AuthContext] Loading token from storage...');
      const storedToken = await AsyncStorage.getItem('token');
      if (storedToken) {
        console.log('[AuthContext] Token found, setting token');
        const uid = decodeUserId(storedToken);
        setToken(storedToken);
        setUserId(uid);
        if (uid) refreshUserStatus(uid);
      } else {
        console.log('[AuthContext] No token found, user is not logged in');
      }
      setError(null);
    } catch (error) {
      console.error('[AuthContext] Error loading token:', error);
      setError(error.message);
    } finally {
      setIsLoading(false);
      console.log('[AuthContext] Initialization complete');
    }
  };

  const login = async (userToken) => {
    try {
      console.log('[AuthContext] Logging in user...');
      await AsyncStorage.setItem('token', userToken);
      const uid = decodeUserId(userToken);
      setToken(userToken);
      setUserId(uid);
      if (uid) refreshUserStatus(uid);
      setError(null);
      console.log('[AuthContext] User logged in successfully');
    } catch (error) {
      console.error('[AuthContext] Error storing token:', error);
      setError(error.message);
    }
  };

  const logout = async () => {
    try {
      console.log('[AuthContext] Logging out user...');
      await AsyncStorage.removeItem('token');
      setToken(null);
      setUserId(null);
      setIsPremium(false);
      setSubscriptionType(null);
      setError(null);
      console.log('[AuthContext] User logged out successfully');
    } catch (error) {
      console.error('[AuthContext] Error removing token:', error);
      setError(error.message);
    }
  };

  const value = {
    token,
    userId,
    isPremium,
    subscriptionType,
    refreshUserStatus,
    login,
    logout,
    isLoading,
    error
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;