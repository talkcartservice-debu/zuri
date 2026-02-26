import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import api from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class NotificationHandler {
  async requestPermissions() {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('[NotificationHandler] Permission not granted for notifications');
        return { granted: false, error: 'Notification permission denied' };
      }

      return { granted: true };
    } catch (error) {
      console.error('[NotificationHandler] Permission request error:', error);
      return { granted: false, error: error.message };
    }
  }

  async getNotificationToken() {
    try {
      const permission = await this.requestPermissions();
      if (!permission.granted) {
        return { success: false, error: permission.error };
      }

      const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.projectId;
      
      if (!projectId) {
        console.warn('[NotificationHandler] No project ID found for push notifications');
        return { success: false, error: 'No project ID configured' };
      }

      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      console.log('[NotificationHandler] Got push token:', token.data);

      return {
        success: true,
        token: token.data,
        projectId
      };
    } catch (error) {
      console.error('[NotificationHandler] Failed to get push token:', error);
      return { success: false, error: error.message };
    }
  }

  async registerPushToken(userId, token) {
    try {
      const response = await api.post('/register-push-token', {
        userId,
        pushToken: token
      });

      console.log('[NotificationHandler] Push token registered:', response.data);
      return { success: true };
    } catch (error) {
      console.error('[NotificationHandler] Failed to register push token:', error);
      return { success: false, error: error.message };
    }
  }

  async setupNotifications(userId) {
    try {
      console.log('[NotificationHandler] Setting up notifications for user:', userId);
      
      const tokenResult = await this.getNotificationToken();
      if (!tokenResult.success) {
        console.warn('[NotificationHandler] Failed to get notification token:', tokenResult.error);
        return { success: false, error: tokenResult.error };
      }

      const registerResult = await this.registerPushToken(userId, tokenResult.token);
      if (!registerResult.success) {
        console.warn('[NotificationHandler] Failed to register push token');
        return registerResult;
      }

      this.setupNotificationListeners();

      return { success: true, token: tokenResult.token };
    } catch (error) {
      console.error('[NotificationHandler] Notification setup error:', error);
      return { success: false, error: error.message };
    }
  }

  setupNotificationListeners(navigation) {
    this.notificationListener = Notifications.addNotificationReceivedListener(notification => {
      console.log('[NotificationHandler] Notification received:', notification);
      const data = notification.request.content.data;
      if (data?.conversationId) {
        console.log('[NotificationHandler] Message notification received for conversation:', data.conversationId);
      }
    });

    this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('[NotificationHandler] Notification response:', response);
      const data = response.notification.request.content.data;
      if (data?.conversationId && navigation) {
        console.log('[NotificationHandler] Opening chat:', data.conversationId);
        navigation.navigate('Chat', { 
          conversationId: data.conversationId,
          senderId: data.senderId,
          receiverId: data.receiverId
        });
      }
    });
  }

  removeNotificationListeners() {
    if (this.notificationListener) {
      this.notificationListener.remove();
    }
    if (this.responseListener) {
      this.responseListener.remove();
    }
  }

  async scheduleLocalNotification(title, message, delay = 2000, data = {}) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body: message,
          data,
          sound: true,
          badge: 1,
        },
        trigger: { seconds: delay / 1000 },
      });

      console.log('[NotificationHandler] Local notification scheduled');
    } catch (error) {
      console.error('[NotificationHandler] Failed to schedule notification:', error);
    }
  }

  async sendPushNotification(tokens, title, message, data = {}) {
    try {
      if (!Array.isArray(tokens)) {
        tokens = [tokens];
      }

      const messages = tokens.map(token => ({
        to: token,
        sound: 'default',
        title,
        body: message,
        data,
        badge: 1,
      }));

      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });

      const result = await response.json();
      console.log('[NotificationHandler] Push notification sent:', result);

      return { success: true, result };
    } catch (error) {
      console.error('[NotificationHandler] Failed to send push notification:', error);
      return { success: false, error: error.message };
    }
  }

  buildNotificationData(type, userId, chatId, messageId) {
    return {
      type,
      userId,
      chatId,
      messageId,
      timestamp: new Date().toISOString()
    };
  }
}

const notificationHandler = new NotificationHandler();
export default notificationHandler;
