
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVERS = [
  'http://localhost:5000',                // Primary Local Server (Nutrition & Admin Core)
  'http://localhost:4000',                // Secondary Local Server (NestJS)
  'https://haiil-backend-2.onrender.com'  // Backup Cloud Server
];

export const getActiveApiBase = () => {
  const isLocalWeb = typeof window !== 'undefined' && window.location && window.location.hostname === 'localhost';
  return isLocalWeb ? SERVERS[0] : SERVERS[0];
};

export const fetchWithFailover = async (endpoint, options = {}) => {
  let activeIndex = 0;
  const isLocalWeb = typeof window !== 'undefined' && window.location && window.location.hostname === 'localhost';
  if (!isLocalWeb) {
    try {
      const saved = await AsyncStorage.getItem('activeServerIndex');
      if (saved) activeIndex = parseInt(saved, 10);
    } catch (e) {}
  }

  let last404Response = null;

  for (let i = 0; i < SERVERS.length; i++) {
    const serverIndex = (activeIndex + i) % SERVERS.length;
    const url = SERVERS[serverIndex] + endpoint;
    
    try {
      const res = await fetch(url, options);
      if (res.ok) {
        if (serverIndex !== activeIndex) {
          AsyncStorage.setItem('activeServerIndex', serverIndex.toString());
        }
        return res;
      }
      if (res.status === 404) {
        last404Response = res;
        continue; // Try next server in case route lives there
      }
      if (res.status >= 400 && res.status < 500) {
        return res;
      }
    } catch (e) {
      // Server unreachable, try next
    }
  }

  if (last404Response) {
    return last404Response;
  }
  
  const offlineErr = new Error('All backend servers are unreachable or suspended.');
  offlineErr.isOffline = true;
  throw offlineErr;
};
