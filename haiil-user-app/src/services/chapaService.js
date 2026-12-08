import { fetchWithFailover } from '../utils/apiFailover';
import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CHAPA_PENDING_KEY = '@haiil_pending_chapa';

const getDefaultReturnUrl = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'haiiluserapp://';
};

export const chapaService = {
  /**
   * Reads system-wide Chapa mode ('test' | 'live') configured in General Admin
   */
  getPaymentMode: async () => {
    try {
      const res = await fetchWithFailover('/admin/payment-mode');
      if (res.ok) {
        const data = await res.json();
        return { mode: data?.mode === 'live' ? 'live' : 'test', isLive: Boolean(data?.isLive) };
      }
    } catch { }
    return { mode: 'test', isLive: false };
  },

  /**
   * Initializes a Gym Bill payment
   */
  initBillPayment: async (billId, userId) => {
    try {
      const response = await fetchWithFailover(`/members/bills/${billId}/pay-chapa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, returnUrl: getDefaultReturnUrl() })
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || 'Failed to init bill payment');
      }
      const data = await response.json();
      return {
        checkout_url: data.checkout_url,
        tx_ref: data.tx_ref,
        item_id: data.bill_id || billId,
        mode: data.mode || 'test',
      };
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
      const response = await fetchWithFailover(`/nutrition/orders/${orderId}/pay-chapa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnUrl: getDefaultReturnUrl() })
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || 'Failed to init order payment');
      }
      const data = await response.json();
      return {
        checkout_url: data.checkout_url,
        tx_ref: data.tx_ref,
        item_id: data.order?.id || orderId,
        mode: data.mode || 'test',
      };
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
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.open === 'function') {
        const win = window.open(checkoutUrl, '_blank');
        if (win) return;
      }
      Linking.openURL(checkoutUrl).catch(err => {
        console.error('Failed to open URL:', err);
      });
    }
  },

  /**
   * Verify Chapa payment manually
   */
  verifyPayment: async (txRef, type, itemId) => {
    if (!txRef) throw new Error('Missing transaction reference');
    try {
      const encodedRef = encodeURIComponent(txRef);
      let res;
      if (type === 'bill') {
        res = await fetchWithFailover(`/members/bills/chapa-verify/${encodedRef}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(itemId && itemId !== 'temp-id' ? { billId: itemId } : {}),
        });
      } else if (type === 'nutrition') {
        res = await fetchWithFailover(`/nutrition/orders/chapa-verify/${encodedRef}`);
      } else {
        res = await fetchWithFailover(`/market/checkout/verify/${encodedRef}`);
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || 'Verification failed');
      }
      const data = await res.json();
      return data;
    } catch (error) {
      if (!String(error?.message || '').toLowerCase().includes('pending')) {
        console.error('verifyPayment Error:', error);
      }
      throw error;
    }
  },

  /**
   * Polls for verification (max 60 seconds)
   */
  pollVerification: (txRef, type, onVerified, onError, itemId) => {
    let attempts = 0;
    const maxAttempts = 20; // 20 * 3s = 60s
    let stopped = false;

    const interval = setInterval(async () => {
      if (stopped) return;
      attempts++;
      try {
        const result = await chapaService.verifyPayment(txRef, type, itemId);
        if (stopped) return;
        const isPaid =
          result?.status === 'success' ||
          result?.success === true ||
          (result?.orderId && result?.status && result.status !== 'pending' && result.status !== 'failed');
        if (isPaid) {
          stopped = true;
          clearInterval(interval);
          if (onVerified) onVerified(result);
          return;
        }
      } catch (err) {
        // Ignore transient pending/network errors while polling until timeout
      }

      if (attempts >= maxAttempts && !stopped) {
        stopped = true;
        clearInterval(interval);
        if (onError) onError(new Error('Verification timed out'));
      }
    }, 3000);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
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
