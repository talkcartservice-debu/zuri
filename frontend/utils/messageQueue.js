import AsyncStorage from '@react-native-async-storage/async-storage';

let NetInfo = null;
try {
  NetInfo = require('@react-native-community/netinfo');
} catch (e) {
  console.warn('[MessageQueue] NetInfo not available, using fallback');
  NetInfo = {
    addEventListener: (callback) => {
      return () => {};
    }
  };
}

const QUEUE_KEY = 'messageQueue';
const MAX_QUEUE_SIZE = 100;
const RETRY_DELAY = 2000;
const MAX_RETRIES = 5;

class MessageQueue {
  constructor() {
    this.isProcessing = false;
    this.listeners = [];
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  notifyListeners(messages) {
    this.listeners.forEach(listener => listener(messages));
  }

  async addMessage(messageData) {
    try {
      const queue = await this.getQueue();
      
      if (queue.length >= MAX_QUEUE_SIZE) {
        console.warn('[MessageQueue] Queue is full, removing oldest message');
        queue.shift();
      }

      const queuedMessage = {
        ...messageData,
        id: `${Date.now()}-${Math.random()}`,
        timestamp: new Date().toISOString(),
        retryCount: 0,
        status: 'pending'
      };

      queue.push(queuedMessage);
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
      
      console.log('[MessageQueue] Message added to queue:', queuedMessage.id);
      this.notifyListeners(queue);
      
      return queuedMessage;
    } catch (error) {
      console.error('[MessageQueue] Error adding message:', error);
      throw error;
    }
  }

  async getQueue() {
    try {
      const data = await AsyncStorage.getItem(QUEUE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('[MessageQueue] Error getting queue:', error);
      return [];
    }
  }

  async removeMessage(messageId) {
    try {
      const queue = await this.getQueue();
      const filtered = queue.filter(msg => msg.id !== messageId);
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(filtered));
      this.notifyListeners(filtered);
    } catch (error) {
      console.error('[MessageQueue] Error removing message:', error);
    }
  }

  async updateMessageStatus(messageId, status, serverMessageId = null) {
    try {
      const queue = await this.getQueue();
      const message = queue.find(msg => msg.id === messageId);
      
      if (message) {
        message.status = status;
        if (serverMessageId) {
          message.serverMessageId = serverMessageId;
        }
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        this.notifyListeners(queue);
      }
    } catch (error) {
      console.error('[MessageQueue] Error updating message status:', error);
    }
  }

  async incrementRetryCount(messageId) {
    try {
      const queue = await this.getQueue();
      const message = queue.find(msg => msg.id === messageId);
      
      if (message) {
        message.retryCount = (message.retryCount || 0) + 1;
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        this.notifyListeners(queue);
      }
    } catch (error) {
      console.error('[MessageQueue] Error incrementing retry count:', error);
    }
  }

  async clearQueue() {
    try {
      await AsyncStorage.removeItem(QUEUE_KEY);
      this.notifyListeners([]);
    } catch (error) {
      console.error('[MessageQueue] Error clearing queue:', error);
    }
  }

  async processQueue(sendMessageFn) {
    if (this.isProcessing) {
      console.log('[MessageQueue] Already processing queue');
      return;
    }

    this.isProcessing = true;

    try {
      const queue = await this.getQueue();
      
      if (queue.length === 0) {
        console.log('[MessageQueue] Queue is empty');
        return;
      }

      const pendingMessages = queue.filter(msg => msg.status === 'pending');
      
      for (const message of pendingMessages) {
        if (message.retryCount >= MAX_RETRIES) {
          console.warn('[MessageQueue] Max retries exceeded for message:', message.id);
          await this.updateMessageStatus(message.id, 'failed');
          continue;
        }

        try {
          console.log('[MessageQueue] Sending queued message:', message.id);
          const result = await sendMessageFn(message);
          
          if (result && result.messageId) {
            await this.updateMessageStatus(message.id, 'sent', result.messageId);
            console.log('[MessageQueue] Message sent successfully:', message.id);
          }
        } catch (error) {
          console.error('[MessageQueue] Error sending message:', message.id, error);
          await this.incrementRetryCount(message.id);
          
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        }
      }
    } catch (error) {
      console.error('[MessageQueue] Error processing queue:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  async setupConnectivityListener(sendMessageFn) {
    const unsubscribe = NetInfo.addEventListener(state => {
      console.log('[MessageQueue] Connectivity state:', state);
      
      if (state.isConnected && state.isInternetReachable) {
        console.log('[MessageQueue] Connection restored, processing queue');
        this.processQueue(sendMessageFn);
      }
    });

    return unsubscribe;
  }
}

export default new MessageQueue();
