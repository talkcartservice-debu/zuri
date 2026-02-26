import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import config from './config/config';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    console.warn('useSocket called outside SocketContextProvider');
    return { socket: null, isConnected: false };
  }
  return context;
};

export const SocketContextProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const socketRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttemptsRef = useRef(10);

  useEffect(() => {
    const initializeSocket = async () => {
      try {
        console.log('[SocketContext] Initializing socket...');
        const token = await AsyncStorage.getItem('token');
        
        if (!token) {
          console.log('[SocketContext] No token found, skipping socket initialization');
          return;
        }

        if (socketRef.current?.connected) {
          console.log('[SocketContext] Socket already connected, skipping re-initialization');
          return;
        }

        const newSocket = io(config.API.BASE_URL, {
          query: { token },
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 10000,
          reconnectionAttempts: maxReconnectAttemptsRef.current,
          transports: ['websocket', 'polling'],
          secure: false,
          rejectUnauthorized: false,
          forceNew: false,
          timeout: 10000
        });

        newSocket.on('connect', () => {
          setIsConnected(true);
          setConnectionError(null);
          reconnectAttemptsRef.current = 0;
          console.log('[SocketContext] Socket connected:', newSocket.id);
        });

        newSocket.on('disconnect', (reason) => {
          setIsConnected(false);
          console.log('[SocketContext] Socket disconnected:', reason);
          
          if (reason === 'io server disconnect') {
            console.log('[SocketContext] Server forcefully disconnected');
            setConnectionError('Server connection lost. Reconnecting...');
          } else if (reason === 'io client namespace disconnect') {
            console.log('[SocketContext] Client namespace disconnected');
          }
        });

        newSocket.on('connect_error', (error) => {
          reconnectAttemptsRef.current += 1;
          console.warn(`[SocketContext] Connection error (attempt ${reconnectAttemptsRef.current}):`, error.message || error);
          
          if (reconnectAttemptsRef.current > maxReconnectAttemptsRef.current) {
            setConnectionError('Unable to establish connection. Please check your internet connection.');
          } else {
            setConnectionError(`Connecting... (attempt ${reconnectAttemptsRef.current})`);
          }
          setIsConnected(false);
        });

        newSocket.on('error', (error) => {
          console.error('[SocketContext] Socket error:', error);
          setConnectionError(String(error));
        });

        newSocket.on('reconnect_attempt', () => {
          console.log('[SocketContext] Attempting to reconnect...');
          setConnectionError('Attempting to reconnect...');
        });

        socketRef.current = newSocket;
        setSocket(newSocket);
      } catch (error) {
        console.error('[SocketContext] Error initializing socket:', error);
        setConnectionError(error.message);
      }
    };

    initializeSocket();

    return () => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.close();
      }
    };
  }, []);

  const reconnect = () => {
    if (socketRef.current) {
      reconnectAttemptsRef.current = 0;
      setConnectionError(null);
      socketRef.current.connect();
      console.log('[SocketContext] Manual reconnect triggered');
    }
  };

  const value = {
    socket,
    isConnected,
    connectionError,
    reconnect
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

export default SocketContext;