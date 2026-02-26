import React, { useState, useEffect, useRef, useContext } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Modal,
  Pressable,
  Image,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { useSocket } from '../SocketContext';
import api from '../utils/api';
import messageQueue from '../utils/messageQueue';
import messageValidator from '../utils/messageValidator';
import mediaHandler from '../utils/mediaHandler';
import messageSearch from '../utils/messageSearch';
import typingDebounce from '../utils/typingDebounce';
import notificationHandler from '../utils/notificationHandler';
import retryHandler from '../utils/retryHandler';
import { AuthContext } from '../AuthContext';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

const ChatScreen = ({ navigation, route }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [showReactions, setShowReactions] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [showOptions, setShowOptions] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [currentChat, setCurrentChat] = useState(route.params?.receiverId || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [queuedMessages, setQueuedMessages] = useState([]);
  const [isOnline, setIsOnline] = useState(true);
  const [userPresence, setUserPresence] = useState({});
  const [chatUserOnline, setChatUserOnline] = useState(false);
  const [rateLimitStatus, setRateLimitStatus] = useState(null);
  const [rateLimitWarning, setRateLimitWarning] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [showMediaOptions, setShowMediaOptions] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchOffset, setSearchOffset] = useState(0);
  const searchTimeoutRef = useRef(null);
  const [paginationOffset, setPaginationOffset] = useState(0);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [conversationsOffset, setConversationsOffset] = useState(0);
  const [hasMoreConversations, setHasMoreConversations] = useState(true);
  const [loadingMoreConversations, setLoadingMoreConversations] = useState(false);
  
  const flatListRef = useRef(null);
  const { socket, connectionError, reconnect } = useSocket();
  const { token, userId: senderId, isPremium } = useContext(AuthContext);
  const unsubscribeQueue = useRef(null);
  const unsubscribeConnectivity = useRef(null);
  
  // Available reactions
  const reactions = ['👍', '❤️', '😂', '😮', '😢', '😡'];

  const receiverId = currentChat;
  const chatId = senderId && receiverId 
    ? `${Math.min(senderId, receiverId)}_${Math.max(senderId, receiverId)}`
    : null;

  useEffect(() => {
    // Setup push notifications
    const setupPushNotifications = async () => {
      if (senderId) {
        const result = await notificationHandler.setupNotifications(senderId);
        if (result.success) {
          console.log('[ChatScreen] Push notifications set up successfully');
          notificationHandler.setupNotificationListeners(navigation);
        } else {
          console.warn('[ChatScreen] Failed to set up push notifications:', result.error);
        }
      }
    };

    // Fetch conversations list
    const loadConversations = async () => {
      try {
        await fetchConversations();
      } catch (error) {
        console.error('Failed to load conversations:', error);
      } finally {
        setLoading(false);
      }
    };
    
    setupPushNotifications();
    loadConversations();
    
    // If we have a current chat, fetch messages
    if (currentChat) {
      setMessagesLoading(true);
      fetchMessages();
    }
    
    // Listen for new messages from socket
    if (socket && socket.connected) {
      console.log('[ChatScreen] Socket is connected, setting up listeners');
      
      // Join current chat room
      if (currentChat && chatId) {
        console.log('[ChatScreen] Joining chat:', currentChat);
        socket.emit('joinChat', { chatId });
      }

      socket.on('receiveMessage', (data) => {
        console.log('[ChatScreen] Received message:', data);
        
        // Only add to current messages if it's from the current chat partner
        // OR if it's a confirmation of a message we sent
        if (data.senderId === currentChat || data.senderId === senderId) {
          setMessages(prev => [...prev, {
            messageId: data.messageId || Math.random().toString(),
            senderId: data.senderId,
            receiverId: data.receiverId,
            message: data.message,
            messageType: data.messageType || 'text',
            mediaUrl: data.mediaUrl,
            timestamp: data.timestamp || new Date().toISOString(),
            status: data.status || 'received',
            reactions: []
          }]);
        }
      });

      socket.on('messageSent', (data) => {
        console.log('[ChatScreen] Message sent:', data.messageId);
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, status: data.status }
              : msg
          )
        );
      });

      socket.on('messageRead', (data) => {
        console.log('[ChatScreen] Message read:', data.messageId);
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, isRead: true, readAt: data.readAt }
              : msg
          )
        );
      });

      socket.on('reactionAdded', (data) => {
        console.log('[ChatScreen] Reaction added:', data);
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, reactions: data.reactions }
              : msg
          )
        );
      });

      socket.on('messageDeleted', (data) => {
        console.log('[ChatScreen] Message deleted:', data.messageId);
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, deletedFor: [...(msg.deletedFor || []), data.deletedBy] }
              : msg
          )
        );
      });

      socket.on('userTyping', (data) => {
        console.log('[ChatScreen] User typing:', data.userId);
        setTypingUsers(prev => [...new Set([...prev, data.userId])]);
      });

      socket.on('userStoppedTyping', (data) => {
        console.log('[ChatScreen] User stopped typing:', data.userId);
        setTypingUsers(prev => prev.filter(userId => userId !== data.userId));
      });

      socket.on('messageError', (data) => {
        console.error('[ChatScreen] Message error:', data.error);
        Alert.alert('Error', data.error);
      });

      socket.on('rateLimitError', (data) => {
        console.warn('[ChatScreen] Rate limit error:', data);
        setRateLimitWarning(data);
        Alert.alert(
          'Message Limit',
          `${data.error} (Wait ${data.remainingSeconds || 0} seconds)`,
          [{ text: 'OK', onPress: () => setRateLimitWarning(null) }]
        );
      });

      socket.on('userOnline', (data) => {
        console.log('[ChatScreen] User online:', data.userId);
        setUserPresence(prev => ({
          ...prev,
          [data.userId]: { status: 'online', isOnline: true }
        }));

        if (data.userId === currentChat) {
          setChatUserOnline(true);
        }
      });

      socket.on('userOffline', (data) => {
        console.log('[ChatScreen] User offline:', data.userId);
        setUserPresence(prev => ({
          ...prev,
          [data.userId]: { status: 'offline', isOnline: false, lastSeen: data.lastSeen }
        }));

        if (data.userId === currentChat) {
          setChatUserOnline(false);
        }
      });
    } else {
      console.warn('[ChatScreen] Socket not available or not connected');
    }

    return () => {
      if (socket && currentChat && chatId) {
        console.log('[ChatScreen] Leaving chat:', currentChat);
        socket.emit('leaveChat', { chatId });
        socket.off('receiveMessage');
        socket.off('messageSent');
        socket.off('messageRead');
        socket.off('reactionAdded');
        socket.off('messageDeleted');
        socket.off('userTyping');
        socket.off('userStoppedTyping');
        socket.off('messageError');
        socket.off('rateLimitError');
        socket.off('userOnline');
        socket.off('userOffline');
      }
      if (chatId) {
        typingDebounce.cleanup(chatId);
      }
      notificationHandler.removeNotificationListeners();
    };
  }, [socket, currentChat]);

  useEffect(() => {
    if (currentChat) {
      checkUserPresence(currentChat);
    }
  }, [currentChat]);

  useEffect(() => {
    if (connectionError) {
      console.warn('[ChatScreen] Connection error:', connectionError);
    }
  }, [connectionError]);

  useEffect(() => {
    const initializeQueue = async () => {
      try {
        const queue = await messageQueue.getQueue();
        setQueuedMessages(queue);
        
        unsubscribeQueue.current = messageQueue.subscribe((updatedQueue) => {
          setQueuedMessages(updatedQueue);
        });

        const sendQueuedMessage = async (messageData) => {
          if (socket && socket.connected) {
            return new Promise((resolve, reject) => {
              const messageId = `${Date.now()}-${Math.random()}`;
              
              socket.once('messageSent', (data) => {
                resolve(data);
              });

              socket.emit('sendMessage', {
                senderId: messageData.senderId,
                receiverId: messageData.receiverId,
                message: messageData.message,
                messageType: messageData.messageType || 'text'
              });

              setTimeout(reject, 5000);
            });
          } else {
            return api.post('/sendMessage', messageData);
          }
        };

        unsubscribeConnectivity.current = await messageQueue.setupConnectivityListener(sendQueuedMessage);
      } catch (error) {
        console.error('[ChatScreen] Error initializing queue:', error);
      }
    };

    initializeQueue();

    return () => {
      if (unsubscribeQueue.current) unsubscribeQueue.current();
      if (unsubscribeConnectivity.current) unsubscribeConnectivity.current();
    };
  }, [socket]);

  const fetchMessages = async () => {
    try {
      if (!senderId || senderId === 'demo-sender-id' || !receiverId) {
        console.warn('[ChatScreen] Invalid senderId or receiverId, cannot fetch messages');
        setMessagesLoading(false);
        return;
      }
      
      setMessagesLoading(true);
      setPaginationOffset(0);
      setHasMoreMessages(true);

      const result = await retryHandler.retry(
        () => api.get(
          `/messages?senderId=${senderId}&receiverId=${receiverId}&limit=50&offset=0`
        ),
        'Fetch messages'
      );

      if (result.success) {
        setMessages(result.data.data || []);
      } else {
        const errorMsg = retryHandler.getErrorMessage(new Error(result.error));
        Alert.alert('Failed to Load Messages', errorMsg, [
          { text: 'Retry', onPress: () => fetchMessages() },
          { text: 'Cancel', onPress: () => {} }
        ]);
      }

      setMessagesLoading(false);
    } catch (error) {
      console.error('Error in fetchMessages:', error);
      setMessagesLoading(false);
      Alert.alert('Error', 'Failed to load messages. Please try again.');
    }
  };

  const onRefreshConversations = async () => {
    setRefreshing(true);
    await fetchConversations();
    setRefreshing(false);
  };

  const onRefreshMessages = async () => {
    setRefreshing(true);
    await fetchMessages();
    setRefreshing(false);
  };

  const navigateToProfile = (userId) => {
    if (!userId) return;
    navigation.navigate('ProfileDetail', { userId });
  };

  const fetchMoreMessages = async () => {
    if (!senderId || senderId === 'demo-sender-id' || !receiverId || !hasMoreMessages || loadingMore) {
      return;
    }

    try {
      setLoadingMore(true);
      const newOffset = paginationOffset + 50;
      
      const result = await retryHandler.retry(
        () => api.get(
          `/messages?senderId=${senderId}&receiverId=${receiverId}&limit=50&offset=${newOffset}`
        ),
        'Load more messages'
      );

      if (result.success) {
        const newMessages = result.data.data || [];
        if (newMessages.length === 0) {
          setHasMoreMessages(false);
        } else {
          setMessages(prev => [...newMessages, ...prev]);
          setPaginationOffset(newOffset);
        }
      } else {
        console.warn('[ChatScreen] Failed to load more messages:', result.error);
      }

      setLoadingMore(false);
    } catch (error) {
      console.error('[ChatScreen] Error fetching more messages:', error);
      setLoadingMore(false);
    }
  };

  const fetchConversations = async () => {
    try {
      setLoading(true);
      setConversationsOffset(0);
      setHasMoreConversations(true);
      
      const result = await retryHandler.retry(
        () => api.get(`/conversations/${senderId}?limit=20`),
        'Fetch conversations'
      );

      if (result.success) {
        const conversations = result.data.data || [];
        setConversations(conversations);
        if (conversations.length < 20) {
          setHasMoreConversations(false);
        }

        if (conversations.length > 0) {
          const userIds = conversations.map(conv => conv.userId);
          await checkUserPresenceBatch(userIds);
        }
      } else {
        console.warn('[ChatScreen] Failed to fetch conversations:', result.error);
      }
    } catch (error) {
      console.error('[ChatScreen] Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMoreConversations = async () => {
    if (!hasMoreConversations || loadingMoreConversations) return;

    try {
      setLoadingMoreConversations(true);
      const newOffset = conversationsOffset + 20;
      
      const result = await retryHandler.retry(
        () => api.get(`/conversations/${senderId}?limit=20&offset=${newOffset}`),
        'Load more conversations'
      );

      if (result.success) {
        const newConversations = result.data.data || [];
        if (newConversations.length === 0) {
          setHasMoreConversations(false);
        } else {
          setConversations(prev => [...prev, ...newConversations]);
          setConversationsOffset(newOffset);
          
          if (newConversations.length < 20) {
            setHasMoreConversations(false);
          }

          const userIds = newConversations.map(conv => conv.userId);
          await checkUserPresenceBatch(userIds);
        }
      }
    } catch (error) {
      console.error('[ChatScreen] Error fetching more conversations:', error);
    } finally {
      setLoadingMoreConversations(false);
    }
  };

  const checkUserPresenceBatch = async (userIds) => {
    try {
      const response = await api.post('/user-presence-batch', { userIds });
      if (response.data && response.data.presences) {
        const presenceMap = {};
        response.data.presences.forEach(p => {
          presenceMap[p.userId] = {
            status: p.status,
            isOnline: p.isOnline,
            lastSeen: p.lastSeen
          };
        });
        setUserPresence(presenceMap);
      }
    } catch (error) {
      console.error('Error checking user presence batch:', error);
    }
  };

  const checkUserPresence = async (userId) => {
    try {
      const response = await api.get(`/user-presence/${userId}`);
      if (response.data) {
        setUserPresence(prev => ({
          ...prev,
          [userId]: {
            status: response.data.status,
            isOnline: response.data.isOnline,
            lastSeen: response.data.lastSeen
          }
        }));

        if (userId === currentChat) {
          setChatUserOnline(response.data.isOnline);
        }
      }
    } catch (error) {
      console.error('Error checking user presence:', error);
    }
  };

  const checkRateLimitStatus = async (userId) => {
    try {
      const response = await api.get(`/rate-limit-status/${userId}`);
      if (response.data) {
        setRateLimitStatus(response.data);
        console.log('[ChatScreen] Rate limit status:', response.data);
      }
    } catch (error) {
      console.error('Error checking rate limit status:', error);
    }
  };

  useEffect(() => {
    if (senderId) {
      checkRateLimitStatus(senderId);
      const interval = setInterval(() => {
        checkRateLimitStatus(senderId);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [senderId]);

  const handleTyping = (text) => {
    setInputText(text);
    
    if (socket && currentChat && chatId) {
      if (text && text.trim()) {
        typingDebounce.startTyping(chatId, senderId, () => {
          socket.emit('typingStart', { chatId, userId: senderId });
          setIsTyping(true);
        });
      } else if (!text || !text.trim()) {
        typingDebounce.stopTyping(chatId, senderId, () => {
          socket.emit('typingStop', { chatId, userId: senderId });
          setIsTyping(false);
        });
      }
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !currentChat) return;

    // Validate message data
    const validation = messageValidator.validateMessageData(senderId, receiverId, inputText);
    if (!validation.isValid) {
      Alert.alert('Validation Error', validation.error);
      return;
    }

    const messageContent = validation.data.message;
    
    const newMessage = {
      messageId: Math.random().toString(),
      senderId,
      receiverId,
      message: messageContent,
      messageType: 'text',
      timestamp: new Date().toISOString(),
      status: isOnline ? 'sending' : 'pending',
      reactions: []
    };

    setMessages(prev => [...prev, newMessage]);
    setInputText('');
    
    if (isTyping) {
      typingDebounce.resetTyping(chatId);
      setIsTyping(false);
      if (socket && chatId) {
        socket.emit('typingStop', { chatId, userId: senderId });
      }
    }

    try {
      if (isOnline && socket && socket.connected) {
        console.log('[ChatScreen] Sending message via socket:', { senderId, receiverId, message: messageContent });
        socket.emit('sendMessage', {
          senderId,
          receiverId,
          message: messageContent,
          messageType: 'text'
        });
      } else {
        console.log('[ChatScreen] Offline or socket disconnected, adding to queue');
        await messageQueue.addMessage({
          senderId,
          receiverId,
          message: messageContent,
          messageType: 'text'
        });
        
        setMessages(prev =>
          prev.map(msg =>
            msg.messageId === newMessage.messageId
              ? { ...msg, status: 'pending', queued: true }
              : msg
          )
        );

        const statusText = isOnline ? 'Waiting for connection...' : 'Message will be sent when you\'re back online';
        console.log('[ChatScreen]', statusText);
      }
    } catch (error) {
      console.error('[ChatScreen] Error sending message:', error);
      const errorMsg = retryHandler.getErrorMessage(error);
      
      setMessages(prev => 
        prev.map(msg => 
          msg.messageId === newMessage.messageId 
            ? { ...msg, status: 'failed' }
            : msg
        )
      );
      
      Alert.alert('Failed to Send Message', errorMsg, [
        {
          text: 'Retry',
          onPress: () => {
            setMessages(prev => 
              prev.filter(msg => msg.messageId !== newMessage.messageId)
            );
            setInputText(messageContent);
          }
        },
        { text: 'Dismiss', onPress: () => {} }
      ]);
    }
  };

  const markMessageAsRead = (messageId) => {
    if (socket) {
      socket.emit('markAsRead', { messageId, userId: senderId });
    }
  };

  const addReaction = (messageId, emoji) => {
    if (socket) {
      socket.emit('addReaction', { messageId, userId: senderId, emoji });
    }
    setShowReactions(false);
  };

  const deleteMessage = (messageId) => {
    Alert.alert(
      'Delete Message',
      'Are you sure you want to delete this message?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (socket) {
              socket.emit('deleteMessage', { messageId, userId: senderId });
            }
          }
        }
      ]
    );
  };

  const handlePickImage = async () => {
    try {
      setShowMediaOptions(false);
      const result = await mediaHandler.pickImage();
      
      if (!result.success) {
        Alert.alert('Error', result.error);
        return;
      }

      setSelectedMedia(result.image);
    } catch (error) {
      console.error('[ChatScreen] Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleSendMedia = async () => {
    if (!selectedMedia || !currentChat) {
      Alert.alert('Error', 'No media selected or no chat selected');
      return;
    }

    setMediaUploading(true);
    try {
      const uploadResult = await mediaHandler.uploadMedia(selectedMedia.uri);
      
      if (!uploadResult.success) {
        Alert.alert('Upload Error', uploadResult.error);
        setMediaUploading(false);
        return;
      }

      const mediaMessage = {
        messageId: Math.random().toString(),
        senderId,
        receiverId: currentChat,
        message: `[Image: ${selectedMedia.name}]`,
        messageType: 'image',
        mediaUrl: uploadResult.mediaUrl,
        timestamp: new Date().toISOString(),
        status: isOnline ? 'sending' : 'pending',
        reactions: []
      };

      setMessages(prev => [...prev, mediaMessage]);
      setSelectedMedia(null);

      if (isOnline && socket && socket.connected) {
        console.log('[ChatScreen] Sending media message via socket');
        socket.emit('sendMessage', {
          senderId,
          receiverId: currentChat,
          message: `[Image: ${selectedMedia.name}]`,
          messageType: 'image',
          mediaUrl: uploadResult.mediaUrl
        });
      } else {
        console.log('[ChatScreen] Offline, adding media message to queue');
        await messageQueue.addMessage({
          senderId,
          receiverId: currentChat,
          message: `[Image: ${selectedMedia.name}]`,
          messageType: 'image',
          mediaUrl: uploadResult.mediaUrl
        });
      }
    } catch (error) {
      console.error('[ChatScreen] Error sending media:', error);
      Alert.alert('Error', 'Failed to send media');
    } finally {
      setMediaUploading(false);
    }
  };

  const handleSearchMessages = async (query) => {
    setSearchQuery(query);

    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        setSearching(true);
        const result = await messageSearch.searchMessages(
          senderId,
          query,
          currentChat,
          20,
          0
        );

        if (result.success) {
          setSearchResults(result.messages);
          setSearchOffset(0);
          console.log('[ChatScreen] Search results:', result.messages.length);
        } else {
          Alert.alert('Search Error', result.error);
        }
      } catch (error) {
        console.error('[ChatScreen] Search error:', error);
        Alert.alert('Error', 'Failed to search messages');
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const handleLoadMoreSearchResults = async () => {
    if (!searchQuery.trim()) return;

    try {
      setSearching(true);
      const result = await messageSearch.searchMessages(
        senderId,
        searchQuery,
        currentChat,
        20,
        searchOffset + 20
      );

      if (result.success) {
        setSearchResults(prev => [...prev, ...result.messages]);
        setSearchOffset(prev => prev + 20);
      }
    } catch (error) {
      console.error('[ChatScreen] Load more search error:', error);
    } finally {
      setSearching(false);
    }
  };

  const openReactions = (message) => {
    setSelectedMessage(message);
    setShowReactions(true);
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return 'schedule';
      case 'sending': return 'schedule';
      case 'sent': return 'done';
      case 'delivered': return 'done-all';
      case 'seen': return isPremium ? 'done-all' : 'done'; // Read receipt only for premium
      case 'failed': return 'error';
      default: return 'done';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#FF9800';
      case 'sending': return '#999';
      case 'sent': return '#999';
      case 'delivered': return '#666';
      case 'seen': return isPremium ? '#4CAF50' : '#999'; // Green only for premium
      case 'failed': return '#f44336';
      default: return '#999';
    }
  };
  const renderMessage = ({ item }) => {
    const isOwnMessage = item.senderId === senderId;
    const isDeleted = item.deletedFor?.some(d => d.userId === senderId || d === senderId);
    
    // Mark as read when receiver views the message
    if (!isOwnMessage && !item.isRead) {
      markMessageAsRead(item.messageId);
    }
    
    if (isDeleted) {
      return (
        <View style={[styles.messageContainer, styles.deletedMessage]}>
          <Text style={styles.deletedMessageText}>Message deleted</Text>
        </View>
      );
    }
    
    return (
      <View style={[styles.messageWrapper, isOwnMessage && styles.ownMessageWrapper]}>
        {/* Reply preview */}
        {item.replyTo && (
          <View style={styles.replyPreview}>
            <Text style={styles.replyPreviewText} numberOfLines={1}>
              {item.replyTo.messagePreview}
            </Text>
          </View>
        )}
        
        <View style={[
          styles.messageContainer,
          isOwnMessage ? styles.ownMessage : styles.otherMessage
        ]}>
          {/* Media content */}
          {item.mediaUrl && item.messageType === 'image' && (
            <Image 
              source={{ uri: item.mediaUrl }} 
              style={styles.messageImage}
              resizeMode="cover"
            />
          )}
          
          {/* Text message */}
          {item.message && (
            <Text style={[
              styles.messageText,
              isOwnMessage ? styles.ownMessageText : styles.otherMessageText
            ]}>
              {item.message}
            </Text>
          )}
          
          {/* Message footer */}
          <View style={styles.messageFooter}>
            <Text style={styles.timestamp}>
              {formatTime(item.timestamp)}
            </Text>
            
            {isOwnMessage && (
              <Icon 
                name={getStatusIcon(item.status)} 
                size={12} 
                color={getStatusColor(item.status)} 
                style={styles.statusIcon}
              />
            )}
          </View>
          
          {/* Reactions */}
          {item.reactions && item.reactions.length > 0 && (
            <View style={styles.reactionsContainer}>
              {item.reactions.map((reaction, index) => (
                <View key={index} style={styles.reactionBubble}>
                  <Text style={styles.reactionEmoji}>{reaction.emoji}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
        
        {/* Message options */}
        <TouchableOpacity 
          style={styles.messageOptionsButton}
          onPress={() => {
            setSelectedMessage(item);
            setShowOptions(true);
          }}
        >
          <Icon name="more-vert" size={16} color="#999" />
        </TouchableOpacity>
      </View>
    );
  };

  const renderConversation = ({ item }) => {
    const lastMessage = item.lastMessage;
    const unreadCount = item.unreadCount || 0;
    
    return (
      <TouchableOpacity 
        style={styles.conversationItem}
        onPress={() => {
          setCurrentChat(item.userId);
          setShowOptions(false);
        }}
      >
        <TouchableOpacity 
          style={styles.conversationAvatar}
          onPress={() => navigateToProfile(item.userId)}
        >
          {item.user?.imageUrls?.[0] ? (
            <Image 
              source={{ uri: item.user.imageUrls[0] }} 
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {item.user?.firstName?.[0] || 'U'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        
        <View style={styles.conversationContent}>
          <View style={styles.conversationHeader}>
            <Text style={styles.conversationName}>
              {item.user?.firstName} {item.user?.lastName}
            </Text>
            <Text style={styles.conversationTime}>
              {formatTime(lastMessage?.timestamp)}
            </Text>
          </View>
          
          <View style={styles.conversationFooter}>
            <Text style={styles.lastMessage} numberOfLines={1}>
              {lastMessage?.message || 'No messages yet'}
            </Text>
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadCount}>{unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            onPress={() => currentChat && navigateToProfile(currentChat)}
            style={styles.headerTitleContainer}
            disabled={!currentChat}
          >
            <Text style={styles.headerTitle}>
              {currentChat ? (conversations.find(c => c.userId === currentChat)?.user?.firstName || route.params?.receiverName || 'Chat') : 'Messages'}
            </Text>
          </TouchableOpacity>
          <View style={styles.headerActions}>
            {currentChat && (
              <TouchableOpacity onPress={() => setShowSearch(!showSearch)} style={styles.headerButton}>
                <Icon name="search" size={24} color="white" />
              </TouchableOpacity>
            )}
            {currentChat && (
              <TouchableOpacity onPress={() => setCurrentChat(null)} style={styles.headerButton}>
                <Icon name="arrow-back" size={24} color="white" />
              </TouchableOpacity>
            )}
          </View>
        </View>
        
        {currentChat && (
          <View style={styles.onlineStatusContainer}>
            <View style={[
              styles.onlineIndicator, 
              chatUserOnline && styles.onlineIndicatorActive
            ]} />
            <Text style={styles.headerSubtitle}>
              {chatUserOnline ? 'Online' : userPresence[currentChat]?.lastSeen 
                ? `Last seen ${new Date(userPresence[currentChat].lastSeen).toLocaleTimeString()}`
                : 'Offline'
              }
            </Text>
          </View>
        )}

        {/* Search Bar */}
        {currentChat && showSearch && (
          <View style={styles.messageSearchContainer}>
            <View style={styles.messageSearchInput}>
              <Icon name="search" size={18} color="#999" />
              <TextInput
                style={styles.searchInputField}
                placeholder="Search messages..."
                value={searchQuery}
                onChangeText={handleSearchMessages}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}>
                  <Icon name="close" size={18} color="#999" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Connection Error Banner */}
      {connectionError && (
        <View style={styles.connectionErrorBanner}>
          <View style={styles.connectionErrorContent}>
            <Icon name="warning" size={18} color="#fff" />
            <Text style={styles.connectionErrorText}>{connectionError}</Text>
            {connectionError.includes('Unable to establish') && (
              <TouchableOpacity onPress={reconnect} style={styles.reconnectButton}>
                <Text style={styles.reconnectButtonText}>Retry</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Search Results Modal */}
      {currentChat && showSearch && searchResults.length > 0 && (
        <Modal
          animationType="slide"
          transparent={false}
          visible={showSearch && searchResults.length > 0}
          onRequestClose={() => setShowSearch(false)}
        >
          <View style={styles.searchResultsContainer}>
            <View style={styles.searchResultsHeader}>
              <Text style={styles.searchResultsTitle}>
                Search Results ({searchResults.length})
              </Text>
              <TouchableOpacity onPress={() => {
                setShowSearch(false);
                setSearchQuery('');
                setSearchResults([]);
              }}>
                <Icon name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={searchResults}
              renderItem={({ item }) => (
                <View style={styles.searchResultItem}>
                  <View style={styles.searchResultContent}>
                    <Text style={styles.searchResultTime}>
                      {new Date(item.timestamp).toLocaleString()}
                    </Text>
                    <Text style={styles.searchResultMessage} numberOfLines={3}>
                      {item.message}
                    </Text>
                  </View>
                </View>
              )}
              keyExtractor={(item) => item._id || item.messageId}
              onEndReached={handleLoadMoreSearchResults}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                searching && <ActivityIndicator size="small" color="#ff6b9d" style={{marginVertical: 10}} />
              }
            />
          </View>
        </Modal>
      )}

      {/* Conversations List */}
      {!currentChat && (
        <View style={styles.conversationsContainer}>
          <View style={styles.searchContainer}>
            <Icon name="search" size={20} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search conversations..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#ff6b9d" />
              <Text style={styles.loadingText}>Loading conversations...</Text>
            </View>
          ) : conversations.length > 0 ? (
            <FlatList
              data={conversations.filter(conv => 
                conv.user?.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                conv.user?.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                conv.lastMessage?.message?.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              renderItem={renderConversation}
              keyExtractor={(item) => item.userId}
              style={styles.conversationsList}
              onEndReached={fetchMoreConversations}
              onEndReachedThreshold={0.5}
              ListFooterComponent={
                loadingMoreConversations && (
                  <View style={styles.loadingMoreContainer}>
                    <ActivityIndicator size="small" color="#ff6b9d" />
                  </View>
                )
              }
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefreshConversations}
                  colors={['#ff6b9d']}
                  tintColor="#ff6b9d"
                />
              }
            />
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No conversations yet</Text>
              <Text style={styles.emptySubtext}>Start matching and chat with people!</Text>
            </View>
          )}
        </View>
      )}

      {/* Chat View */}
      {currentChat && (
        <>
          <TouchableOpacity 
            style={styles.subscriptionButton} 
            onPress={() => navigation.navigate('Subscription')}
          >
            <Text style={styles.subscriptionButtonText}>Upgrade to Premium</Text>
          </TouchableOpacity>
          
          {messagesLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#ff6b9d" />
              <Text style={styles.loadingText}>Loading messages...</Text>
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={(item) => item.messageId}
              style={styles.messagesList}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
              inverted={false}
              onStartReached={() => {
                if (hasMoreMessages && !loadingMore) {
                  console.log('[ChatScreen] Loading more messages');
                  fetchMoreMessages();
                }
              }}
              onStartReachedThreshold={0.5}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefreshMessages}
                  colors={['#ff6b9d']}
                  tintColor="#ff6b9d"
                />
              }
              ListHeaderComponent={
                loadingMore ? (
                  <View style={styles.loadingMoreContainer}>
                    <ActivityIndicator size="small" color="#ff6b9d" />
                    <Text style={styles.loadingMoreText}>Loading older messages...</Text>
                  </View>
                ) : !hasMoreMessages && messages.length > 0 ? (
                  <View style={styles.noMoreMessages}>
                    <Text style={styles.noMoreMessagesText}>No older messages</Text>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No messages yet</Text>
                  <Text style={styles.emptySubtext}>Start a conversation!</Text>
                </View>
              }
            />
          )}
          
          {/* Typing indicator */}
          {typingUsers.length > 0 && (
            <View style={styles.typingIndicator}>
              <Text style={styles.typingText}>
                {typingUsers.length === 1 ? 'Someone is typing...' : 'Multiple people typing...'}
              </Text>
            </View>
          )}

          {/* Media Preview */}
          {selectedMedia && (
            <View style={styles.mediaPreview}>
              <Image
                source={{ uri: selectedMedia.uri }}
                style={styles.previewImage}
              />
              <View style={styles.mediaPreviewInfo}>
                <Text style={styles.previewFileName} numberOfLines={1}>
                  {selectedMedia.name}
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedMedia(null)}
                  style={styles.removeMediaButton}
                >
                  <Icon name="close" size={20} color="#FF6B6B" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={handleSendMedia}
                disabled={mediaUploading}
                style={[styles.sendMediaButton, mediaUploading && styles.sendMediaButtonDisabled]}
              >
                <Text style={styles.sendMediaButtonText}>
                  {mediaUploading ? 'Uploading...' : 'Send Image'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          
          {/* Input area */}
          <KeyboardAvoidingView 
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.inputContainer}
          >
            <TextInput
              style={styles.textInput}
              value={inputText}
              onChangeText={handleTyping}
              placeholder="Type a message..."
              onSubmitEditing={sendMessage}
              returnKeyType="send"
              multiline
              maxLength={1000}
            />
            <TouchableOpacity 
              style={styles.mediaButton}
              onPress={handlePickImage}
              disabled={mediaUploading}
            >
              <Icon name="image" size={20} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={[
                styles.sendButton, 
                (!inputText.trim() || (rateLimitStatus && rateLimitStatus.status === 'blocked')) && styles.sendButtonDisabled
              ]} 
              onPress={sendMessage}
              disabled={!inputText.trim() || (rateLimitStatus && rateLimitStatus.status === 'blocked')}
            >
              <Icon name="send" size={20} color="white" />
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </>
      )}

      {/* Reactions Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={showReactions}
        onRequestClose={() => setShowReactions(false)}
      >
        <Pressable 
          style={styles.reactionsOverlay}
          onPress={() => setShowReactions(false)}
        >
          <View style={styles.reactionsModal}>
            <Text style={styles.reactionsTitle}>Add Reaction</Text>
            <View style={styles.reactionsGrid}>
              {reactions.map((emoji, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.reactionOption}
                  onPress={() => addReaction(selectedMessage?.messageId, emoji)}
                >
                  <Text style={styles.reactionEmojiLarge}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Message Options Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showOptions}
        onRequestClose={() => setShowOptions(false)}
      >
        <Pressable 
          style={styles.optionsOverlay}
          onPress={() => setShowOptions(false)}
        >
          <View style={styles.optionsModal}>
            <View style={styles.optionsHeader}>
              <Text style={styles.optionsTitle}>Message Options</Text>
              <TouchableOpacity onPress={() => setShowOptions(false)}>
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity 
              style={styles.optionItem}
              onPress={() => {
                openReactions(selectedMessage);
                setShowOptions(false);
              }}
            >
              <Icon name="emoji-emotions" size={20} color="#666" />
              <Text style={styles.optionText}>Add Reaction</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.optionItem}
              onPress={() => {
                // TODO: Implement forward functionality
                setShowOptions(false);
              }}
            >
              <Icon name="forward" size={20} color="#666" />
              <Text style={styles.optionText}>Forward</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.optionItem, styles.dangerOption]}
              onPress={() => {
                deleteMessage(selectedMessage?.messageId);
                setShowOptions(false);
              }}
            >
              <Icon name="delete" size={20} color="#f44336" />
              <Text style={[styles.optionText, styles.dangerText]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 50,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  header: {
    backgroundColor: '#ff6b9d',
    padding: 15,
    paddingTop: 50,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#e0e0e0',
    textAlign: 'center',
    marginTop: 5,
  },
  onlineStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ccc',
    marginRight: 6,
  },
  onlineIndicatorActive: {
    backgroundColor: '#4CAF50',
  },
  
  // Conversations Styles
  conversationsContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    margin: 10,
    paddingHorizontal: 15,
    borderRadius: 25,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
  },
  conversationsList: {
    flex: 1,
  },
  conversationItem: {
    flexDirection: 'row',
    padding: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  conversationAvatar: {
    marginRight: 15,
  },
  avatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ff6b9d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  conversationName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  conversationTime: {
    fontSize: 12,
    color: '#999',
  },
  conversationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    marginRight: 10,
  },
  unreadBadge: {
    backgroundColor: '#ff6b9d',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadCount: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  
  // Messages Styles
  messagesList: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  messageWrapper: {
    flexDirection: 'row',
    marginVertical: 5,
    maxWidth: '85%',
  },
  ownMessageWrapper: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  messageContainer: {
    maxWidth: '100%',
    padding: 12,
    borderRadius: 18,
    position: 'relative',
  },
  ownMessage: {
    backgroundColor: '#ff6b9d',
    borderBottomRightRadius: 4,
  },
  otherMessage: {
    backgroundColor: '#f0f0f0',
    borderBottomLeftRadius: 4,
  },
  deletedMessage: {
    backgroundColor: '#f5f5f5',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  deletedMessageText: {
    color: '#999',
    fontStyle: 'italic',
    fontSize: 14,
  },
  messageImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
    marginBottom: 8,
  },
  mediaPreview: {
    backgroundColor: '#f9f9f9',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    padding: 12,
  },
  previewImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  mediaPreviewInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewFileName: {
    flex: 1,
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  removeMediaButton: {
    padding: 4,
  },
  sendMediaButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendMediaButtonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  sendMediaButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  ownMessageText: {
    color: 'white',
  },
  otherMessageText: {
    color: '#333',
  },
  messageFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  timestamp: {
    fontSize: 11,
    color: '#999',
  },
  statusIcon: {
    marginLeft: 5,
  },
  replyPreview: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    padding: 8,
    borderRadius: 12,
    marginBottom: 5,
    borderLeftWidth: 3,
    borderLeftColor: '#ff6b9d',
  },
  replyPreviewText: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
  },
  reactionsContainer: {
    flexDirection: 'row',
    marginTop: 8,
    flexWrap: 'wrap',
  },
  reactionBubble: {
    backgroundColor: 'white',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 5,
    marginBottom: 5,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
  },
  reactionEmoji: {
    fontSize: 14,
  },
  messageOptionsButton: {
    padding: 10,
    opacity: 0.5,
  },
  
  // Typing Indicator
  typingIndicator: {
    paddingHorizontal: 15,
    paddingVertical: 5,
    backgroundColor: '#f8f8f8',
  },
  typingText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
  },
  
  // Input Styles
  inputContainer: {
    flexDirection: 'row',
    padding: 10,
    backgroundColor: 'white',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    fontSize: 16,
    maxHeight: 100,
    minHeight: 40,
  },
  sendButton: {
    backgroundColor: '#ff6b9d',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#cccccc',
  },
  mediaButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    backgroundColor: '#f0f0f0',
  },
  
  // Subscription Button
  subscriptionButton: {
    backgroundColor: '#FF9800',
    padding: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
    margin: 10,
    paddingHorizontal: 15,
  },
  subscriptionButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  
  // Reactions Modal
  reactionsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reactionsModal: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  reactionsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 15,
    color: '#333',
  },
  reactionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  reactionOption: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 5,
    backgroundColor: '#f5f5f5',
    borderRadius: 25,
  },
  reactionEmojiLarge: {
    fontSize: 24,
  },
  
  // Options Modal
  optionsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  optionsModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  optionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  optionsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 15,
    flex: 1,
  },
  dangerOption: {
    borderBottomWidth: 0,
  },
  dangerText: {
    color: '#f44336',
  },
  headerButton: {
    padding: 8,
    marginLeft: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageSearchContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  messageSearchInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchInputField: {
    flex: 1,
    paddingHorizontal: 8,
    fontSize: 14,
    color: '#333',
  },
  searchResultsContainer: {
    flex: 1,
    backgroundColor: 'white',
    paddingTop: 50,
  },
  searchResultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  searchResultsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  searchResultItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultTime: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  searchResultMessage: {
    fontSize: 14,
    color: '#333',
    lineHeight: 18,
  },
  loadingMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  loadingMoreText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
  },
  noMoreMessages: {
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  noMoreMessagesText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  connectionErrorBanner: {
    backgroundColor: '#ff6b9d',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ff4081',
  },
  connectionErrorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  connectionErrorText: {
    flex: 1,
    fontSize: 13,
    color: 'white',
    marginLeft: 10,
  },
  reconnectButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 4,
    marginLeft: 10,
  },
  reconnectButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
});

export default ChatScreen;