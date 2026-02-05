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
  Image
} from 'react-native';
import { useSocket } from '../SocketContext';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

const ChatScreen = ({ navigation }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [showReactions, setShowReactions] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [showOptions, setShowOptions] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [currentChat, setCurrentChat] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const flatListRef = useRef(null);
  const { socket } = useSocket();
  const { token } = useContext(AuthContext);
  
  // Available reactions
  const reactions = ['👍', '❤️', '😂', '😮', '😢', '😡'];

  // Helper function to decode user ID from JWT token
  const decodeTokenUserId = (token) => {
    try {
      if (!token) return null;
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = parts[1];
      const decodedPayload = JSON.parse(atob(payload));
      return decodedPayload.userId;
    } catch (error) {
      console.error('Error decoding token:', error);
      return null;
    }
  };

  // Get sender ID from token
  const senderId = token ? decodeTokenUserId(token) : 'demo-sender-id';
  // For demo purposes, we'll use a mock receiver ID
  const receiverId = currentChat || 'demo-receiver-id';
  const chatId = `${Math.min(senderId, receiverId)}_${Math.max(senderId, receiverId)}`;

  useEffect(() => {
    // Fetch conversations list
    fetchConversations();
    
    // If we have a current chat, fetch messages
    if (currentChat) {
      fetchMessages();
    }
    
    // Listen for new messages from socket
    if (socket) {
      // Join current chat room
      if (currentChat) {
        socket.emit('joinChat', { chatId });
      }

      socket.on('receiveMessage', (data) => {
        // Add to messages list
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
      });

      socket.on('messageSent', (data) => {
        // Update message status
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, status: data.status }
              : msg
          )
        );
      });

      socket.on('messageRead', (data) => {
        // Update message read status
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, isRead: true, readAt: data.readAt }
              : msg
          )
        );
      });

      socket.on('reactionAdded', (data) => {
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, reactions: data.reactions }
              : msg
          )
        );
      });

      socket.on('messageDeleted', (data) => {
        setMessages(prev => 
          prev.map(msg => 
            msg.messageId === data.messageId 
              ? { ...msg, deletedFor: [...(msg.deletedFor || []), data.deletedBy] }
              : msg
          )
        );
      });

      socket.on('userTyping', (data) => {
        setTypingUsers(prev => [...new Set([...prev, data.userId])]);
      });

      socket.on('userStoppedTyping', (data) => {
        setTypingUsers(prev => prev.filter(userId => userId !== data.userId));
      });

      socket.on('messageError', (data) => {
        Alert.alert('Error', data.error);
      });
    }

    return () => {
      if (socket && currentChat) {
        socket.emit('leaveChat', { chatId });
        socket.off('receiveMessage');
        socket.off('messageSent');
        socket.off('messageRead');
        socket.off('reactionAdded');
        socket.off('messageDeleted');
        socket.off('userTyping');
        socket.off('userStoppedTyping');
        socket.off('messageError');
      }
    };
  }, [socket, currentChat]);

  const fetchMessages = async () => {
    try {
      const response = await api.get(
        `/messages?senderId=${senderId}&receiverId=${receiverId}`
      );
      setMessages(response.data || []);
      setLoading(false);
    } catch (error) {
      console.log('Error fetching messages:', error);
      setLoading(false);
    }
  };

  const fetchConversations = async () => {
    try {
      const response = await api.get(`/conversations/${senderId}`);
      setConversations(response.data || []);
    } catch (error) {
      console.log('Error fetching conversations:', error);
    }
  };

  const handleTyping = (text) => {
    setInputText(text);
    
    if (socket && currentChat) {
      if (text && !isTyping) {
        setIsTyping(true);
        socket.emit('typingStart', { chatId, userId: senderId });
      } else if (!text && isTyping) {
        setIsTyping(false);
        socket.emit('typingStop', { chatId, userId: senderId });
      }
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !currentChat) return;

    const newMessage = {
      messageId: Math.random().toString(),
      senderId,
      receiverId,
      message: inputText,
      messageType: 'text',
      timestamp: new Date().toISOString(),
      status: 'sending',
      reactions: []
    };

    // Add message to local state immediately
    setMessages(prev => [...prev, newMessage]);
    setInputText('');
    
    // Stop typing indicator
    if (isTyping) {
      setIsTyping(false);
      if (socket) {
        socket.emit('typingStop', { chatId, userId: senderId });
      }
    }

    try {
      if (socket) {
        // Send via socket for real-time delivery
        socket.emit('sendMessage', {
          senderId,
          receiverId,
          message: inputText,
          messageType: 'text'
        });
      } else {
        // Fallback to REST API
        await api.post('/sendMessage', {
          senderId,
          receiverId,
          message: inputText,
          messageType: 'text'
        });
      }
    } catch (error) {
      console.log('Error sending message:', error);
      // Update message status to failed
      setMessages(prev => 
        prev.map(msg => 
          msg.messageId === newMessage.messageId 
            ? { ...msg, status: 'failed' }
            : msg
        )
      );
      Alert.alert('Error', 'Failed to send message');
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
      case 'sending': return 'schedule';
      case 'sent': return 'done';
      case 'delivered': return 'done-all';
      case 'seen': return 'done-all';
      case 'failed': return 'error';
      default: return 'done';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'sending': return '#999';
      case 'sent': return '#999';
      case 'delivered': return '#666';
      case 'seen': return '#4CAF50';
      case 'failed': return '#f44336';
      default: return '#999';
    }
  };
  const renderMessage = ({ item }) => {
    const isOwnMessage = item.senderId === senderId;
    const isDeleted = item.deletedFor?.includes(senderId);
    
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
        <View style={styles.conversationAvatar}>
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
        </View>
        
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

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading messages...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>
            {currentChat ? 'Chat' : 'Messages'}
          </Text>
          {currentChat && (
            <TouchableOpacity onPress={() => setCurrentChat(null)}>
              <Icon name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
          )}
        </View>
        
        {currentChat && (
          <Text style={styles.headerSubtitle}>Online</Text>
        )}
      </View>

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
          
          <FlatList
            data={conversations.filter(conv => 
              conv.user?.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              conv.user?.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              conv.lastMessage?.message?.toLowerCase().includes(searchQuery.toLowerCase())
            )}
            renderItem={renderConversation}
            keyExtractor={(item) => item.userId}
            style={styles.conversationsList}
          />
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
          
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.messageId}
            style={styles.messagesList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          />
          
          {/* Typing indicator */}
          {typingUsers.length > 0 && (
            <View style={styles.typingIndicator}>
              <Text style={styles.typingText}>
                {typingUsers.length === 1 ? 'Someone is typing...' : 'Multiple people typing...'}
              </Text>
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
              style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]} 
              onPress={sendMessage}
              disabled={!inputText.trim()}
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
    flex: 1,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#e0e0e0',
    textAlign: 'center',
    marginTop: 5,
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
});

export default ChatScreen;