import { fetchWithFailover } from '../utils/apiFailover';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
const SERVER_URL = process.env.EXPO_PUBLIC_API_URL;

const CHAPA_PENDING_KEY = '@haiil_pending_chapa';

export const chapaService = {
  /**
   * Initializes a Gym Bill payment
   */
  initBillPayment: async (billId, userId) => {
    try {
      const response = await fetch(`${SERVER_URL}/members/bills/${billId}/pay-chapa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, returnUrl: 'haiiluserapp://' })
      });
      if (!response.ok) throw new Error('Failed to init bill payment');
      const data = await response.json();
      return { checkout_url: data.checkout_url, tx_ref: data.tx_ref };
    } catch (error) {
      console.error('initBillPayment Error:', error);
      throw error;
    }
  },

  /**
   * Initializes a Nutrition Order payment
   */
  initOrderPayment: async (orderId) => {
    try {
      const response = await fetch(`${SERVER_URL}/nutrition/orders/${orderId}/pay-chapa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnUrl: 'haiiluserapp://' })
      });
      if (!response.ok) throw new Error('Failed to init order payment');
      const data = await response.json();
      return { checkout_url: data.checkout_url, tx_ref: data.tx_ref };
    } catch (error) {
      console.error('initOrderPayment Error:', error);
      throw error;
    }
  },

  /**
   * Opens Chapa checkout URL
   */
  openCheckout: (checkoutUrl) => {
    if (checkoutUrl) {
      Linking.openURL(checkoutUrl).catch(err => {
        console.error('Failed to open URL:', err);
      });
    }
  },

  /**
   * Verify Chapa payment manually 
   */
  verifyPayment: async (txRef, type) => {
    try {
      let url = '';
      if (type === 'bill') {
        url = `${SERVER_URL}/members/chapa-verify/${txRef}`;
      } else if (type === 'nutrition') {
        url = `${SERVER_URL}/nutrition/orders/chapa-verify/${txRef}`;
      } else {
        url = `${SERVER_URL}/market/chapa-verify/${txRef}`;
      }

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Verification failed');
      }
      const data = await res.json();
      return data;
    } catch (error) {
      console.error('verifyPayment Error:', error);
      throw error;
    }
  },

  /**
   * Polls for verification (max 60 seconds)
   */
  pollVerification: (txRef, type, onVerified, onError) => {
    let attempts = 0;
    const maxAttempts = 20; // 20 * 3s = 60s
    
    const interval = setInterval(async () => {
      attempts++;
      try {
        const result = await chapaService.verifyPayment(txRef, type);
        if (result.status === 'success' || (result.orderId && result.status !== 'pending')) {
          clearInterval(interval);
          if (onVerified) onVerified(result);
        }
      } catch (err) {
        // Just ignore errors and keep polling until timeout
      }

      if (attempts >= maxAttempts) {
        clearInterval(interval);
        if (onError) onError(new Error('Verification timed out'));
      }
    }, 3000);
    
    return () => clearInterval(interval);
  },

  /**
   * Store pending payment to resume on app reopen
   */
  storePendingPayment: async (txRef, type, id) => {
    try {
      await AsyncStorage.setItem(CHAPA_PENDING_KEY, JSON.stringify({ txRef, type, id, timestamp: Date.now() }));
    } catch (e) {
      console.error('Failed to store pending payment', e);
    }
  },

  getPendingPayment: async () => {
    try {
      const data = await AsyncStorage.getItem(CHAPA_PENDING_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        // Only keep if younger than 10 mins
        if (Date.now() - parsed.timestamp < 10 * 60 * 1000) {
          return parsed;
        } else {
          await chapaService.clearPendingPayment();
        }
      }
    } catch (e) {
      console.error('Failed to get pending payment', e);
    }
    return null;
  },

  clearPendingPayment: async () => {
    try {
      await AsyncStorage.removeItem(CHAPA_PENDING_KEY);
    } catch (e) {
      // ignore
    }
  }
};
