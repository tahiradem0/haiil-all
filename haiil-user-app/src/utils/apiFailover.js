
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVERS = [
  'http://localhost:4000',                // Primary (Local)
  'https://haiil-backend-2.onrender.com'  // Backup (Cloud)
];

export const fetchWithFailover = async (endpoint, options = {}) => {
  let activeIndex = 0;
  try {
    const saved = await AsyncStorage.getItem('activeServerIndex');
    if (saved) activeIndex = parseInt(saved, 10);
  } catch (e) {}

  for (let i = 0; i < SERVERS.length; i++) {
    const serverIndex = (activeIndex + i) % SERVERS.length;
    const url = SERVERS[serverIndex] + endpoint;
    
    try {
      const res = await fetch(url, options);
      // If network succeeds and not 5xx, return it. 404 is a valid API response.
      if (res.ok || (res.status >= 400 && res.status < 500)) {
        if (serverIndex !== activeIndex) {
          AsyncStorage.setItem('activeServerIndex', serverIndex.toString());
        }
        return res;
      }
    } catch (e) {
      console.warn('Server ' + SERVERS[serverIndex] + ' failed, trying next...');
    }
  }
  
  throw new Error('All backend servers are unreachable or suspended.');
};
