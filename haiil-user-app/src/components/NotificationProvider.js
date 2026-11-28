import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Modal, Pressable, Platform, AppState } from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { flushOfflineQueue } from '../utils/offlineSync';
import i18n from '../i18n';
import { useTranslation } from 'react-i18next';

const NotificationContext = createContext();

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
  const { t } = useTranslation();
  const [notification, setNotification] = useState(null); // { title, message, type: 'success'|'info' }
  const [offlineAlert, setOfflineAlert] = useState(null); // { title, message, actionLabel, cancelLabel, onRetry }
  const slideY = useRef(new Animated.Value(-150)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const modalScale = useRef(new Animated.Value(0.94)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (notification) {
      Animated.parallel([
        Animated.spring(slideY, { toValue: 50, tension: 120, friction: 14, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true })
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.spring(slideY, { toValue: -150, tension: 120, friction: 14, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true })
        ]).start(() => setNotification(null));
      }, 3500);

      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    if (offlineAlert) {
      modalScale.setValue(0.94);
      modalOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(modalScale, { toValue: 1, tension: 140, friction: 15, useNativeDriver: true }),
        Animated.timing(modalOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [offlineAlert]);

  const showNotification = useCallback((title, message, type = 'success') => {
    setNotification({ title, message, type });
  }, []);

  const showOfflineAlert = useCallback((opts = {}) => {
    setOfflineAlert({
      title: opts.title || i18n.t('common.internetRequired'),
      message: opts.message || i18n.t('common.offlineAlertDefault'),
      actionLabel: opts.actionLabel || i18n.t('common.tryAgain'),
      cancelLabel: opts.cancelLabel || (opts.onRetry ? i18n.t('common.workOffline') : i18n.t('common.ok')),
      onRetry: typeof opts.onRetry === 'function' ? opts.onRetry : null,
    });
  }, []);

  useEffect(() => {
    const syncPending = async () => {
      try {
        const res = await flushOfflineQueue();
        if (res?.synced > 0) {
          showNotification(
            i18n.t('common.syncedBackOnline'),
            res.synced === 1
              ? i18n.t('common.offlineUpdateSaved')
              : i18n.t('common.offlineUpdatesSaved', { count: res.synced }),
            'success'
          );
        }
      } catch { }
    };

    syncPending();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', syncPending);
      const timer = setInterval(syncPending, 30000);
      return () => {
        window.removeEventListener('online', syncPending);
        clearInterval(timer);
      };
    }
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncPending();
    });
    const timer = setInterval(syncPending, 30000);
    return () => {
      sub?.remove?.();
      clearInterval(timer);
    };
  }, [showNotification]);

  return (
    <NotificationContext.Provider value={{ showNotification, showOfflineAlert }}>
      {children}
      {notification && (
        <Animated.View style={[styles.toastContainer, { transform: [{ translateY: slideY }], opacity }]}>
          <View style={styles.toastInner}>
            <View style={[styles.iconWrap, { backgroundColor: notification.type === 'success' ? Colors.success + '20' : Colors.info + '20' }]}>
              <FontAwesome5
                name={notification.type === 'success' ? 'check-circle' : 'info-circle'}
                size={20}
                color={notification.type === 'success' ? Colors.success : Colors.info}
              />
            </View>
            <View style={styles.textWrap}>
              <Text style={styles.title}>{notification.title}</Text>
              {notification.message ? <Text style={styles.message}>{notification.message}</Text> : null}
            </View>
          </View>
        </Animated.View>
      )}

      {/* Apple-Style Connectivity Alert Dialog */}
      <Modal
        transparent
        visible={Boolean(offlineAlert)}
        animationType="none"
        onRequestClose={() => setOfflineAlert(null)}
      >
        <View style={styles.iosOverlay}>
          <Animated.View
            style={[
              styles.iosAlertCard,
              {
                opacity: modalOpacity,
                transform: [{ scale: modalScale }],
                ...(Platform.OS === 'web' ? { backdropFilter: 'blur(24px)' } : {}),
              },
            ]}
          >
            <View style={styles.iosAlertBody}>
              <View style={styles.iosWifiBadge}>
                <Ionicons name="cloud-offline-outline" size={20} color="#007AFF" />
              </View>
              <Text style={styles.iosAlertTitle}>{offlineAlert?.title}</Text>
              <Text style={styles.iosAlertMsg}>{offlineAlert?.message}</Text>
            </View>

            <View style={styles.iosDividerH} />

            <View style={styles.iosActionsRow}>
              <Pressable
                onPress={() => setOfflineAlert(null)}
                style={({ pressed }) => [styles.iosActionBtn, pressed && { backgroundColor: 'rgba(0,0,0,0.05)' }]}
              >
                <Text style={[styles.iosActionText, !offlineAlert?.onRetry && { fontWeight: '700' }]}>
                  {offlineAlert?.cancelLabel || t('common.ok')}
                </Text>
              </Pressable>

              {offlineAlert?.onRetry && (
                <>
                  <View style={styles.iosDividerV} />
                  <Pressable
                    onPress={() => {
                      const cb = offlineAlert.onRetry;
                      setOfflineAlert(null);
                      flushOfflineQueue().catch(() => { });
                      cb?.();
                    }}
                    style={({ pressed }) => [styles.iosActionBtn, pressed && { backgroundColor: 'rgba(0,122,255,0.08)' }]}
                  >
                    <Text style={[styles.iosActionText, { fontWeight: '700' }]}>
                      {offlineAlert?.actionLabel || t('common.tryAgain')}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          </Animated.View>
        </View>
      </Modal>
    </NotificationContext.Provider>
  );
};

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 0,
    left: Spacing.xl,
    right: Spacing.xl,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(25, 25, 25, 0.95)',
    padding: Spacing.md,
    borderRadius: Radius.full,
    width: '100%',
    ...Shadow.lg,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  textWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.white,
  },
  message: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  iosOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.36)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  iosAlertCard: {
    width: '100%',
    maxWidth: 286,
    borderRadius: 16,
    backgroundColor: 'rgba(250,250,252,0.96)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  iosAlertBody: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 18,
    alignItems: 'center',
  },
  iosWifiBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,122,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iosAlertTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111318',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 5,
  },
  iosAlertMsg: {
    fontSize: 13,
    fontWeight: '400',
    color: '#3C3C43',
    textAlign: 'center',
    lineHeight: 18,
  },
  iosDividerH: {
    height: 1,
    backgroundColor: 'rgba(60,60,67,0.16)',
  },
  iosDividerV: {
    width: 1,
    backgroundColor: 'rgba(60,60,67,0.16)',
  },
  iosActionsRow: {
    flexDirection: 'row',
    height: 46,
  },
  iosActionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosActionText: {
    fontSize: 16,
    fontWeight: '400',
    color: '#007AFF',
    letterSpacing: -0.2,
  },
});
