/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { getFirebaseMessagingModule } from './src/services/notificationsService';

try {
  const messagingFactory = getFirebaseMessagingModule();
  const messaging =
    typeof messagingFactory === 'function' ? messagingFactory() : null;
  if (messaging && typeof messaging.setBackgroundMessageHandler === 'function') {
    messaging.setBackgroundMessageHandler(async () => {});
  }
} catch {
  // Non-fatal guard when native Firebase app is not yet configured
}

AppRegistry.registerComponent(appName, () => App);
