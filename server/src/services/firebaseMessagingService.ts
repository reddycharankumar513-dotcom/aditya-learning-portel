import { getFirebaseMessaging } from '../config/firebase.js';

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
}

export class FirebaseMessagingService {
  /**
   * Sends a push notification to a specific device registration token
   */
  static async sendToDevice(token: string, payload: NotificationPayload): Promise<boolean> {
    const messaging = getFirebaseMessaging();
    if (!messaging) {
      console.log(`[FCM Mock] Would send to token ${token.substring(0, 10)}...: ${payload.title} - ${payload.body}`);
      return true;
    }

    try {
      await messaging.send({
        token,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data,
      });
      return true;
    } catch (err: any) {
      console.warn(`[FCM Warning] Failed to send notification: ${err.message}`);
      return false;
    }
  }

  /**
   * Broadcasts a notification to a topic (e.g. "students", "announcements")
   */
  static async sendToTopic(topic: string, payload: NotificationPayload): Promise<boolean> {
    const messaging = getFirebaseMessaging();
    if (!messaging) {
      console.log(`[FCM Mock] Broadcast to topic "${topic}": ${payload.title} - ${payload.body}`);
      return true;
    }

    try {
      await messaging.send({
        topic,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data,
      });
      return true;
    } catch (err: any) {
      console.warn(`[FCM Warning] Failed to send to topic "${topic}": ${err.message}`);
      return false;
    }
  }
}
