import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';

const NotificationContext = createContext();

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
  const [notification, setNotification] = useState(null); // { title, message, type: 'success'|'info' }
  const slideY = useRef(new Animated.Value(-150)).current;
  const opacity = useRef(new Animated.Value(0)).current;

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

  const showNotification = (title, message, type = 'success') => {
    setNotification({ title, message, type });
  };

  return (
    <NotificationContext.Provider value={{ showNotification }}>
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
  }
});
