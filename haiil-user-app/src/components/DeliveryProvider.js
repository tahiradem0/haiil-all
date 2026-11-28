import { fetchWithFailover } from '../utils/apiFailover';
import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, Pressable, Modal, Dimensions, Platform } from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HaiilButton } from './UIComponents';
import { useSwipeToDismiss, SheetDragHandle } from './SwipeToDismiss';
import { useTranslation } from 'react-i18next';

const DeliveryContext = createContext();
const { width, height } = Dimensions.get('window');

export const DeliveryProvider = ({ children }) => {
  const { t } = useTranslation();
  const [activeDelivery, setActiveDelivery] = useState(null);
  const [progress, setProgress] = useState(0); // 0 to 100
  const [modalVisible, setModalVisible] = useState(false);
  const [dismissedOrderId, setDismissedOrderId] = useState(null);
  
  // We use standard React Native Dimensions for fallback, but safe area isn't strictly required to be destructured here 
  // because this might mount outside the main navigator. We'll use absolute bottom positioning.

  const fabY = useRef(new Animated.Value(200)).current;
  const sheetDrag = useSwipeToDismiss(() => setModalVisible(false), modalVisible);

  useEffect(() => {
    if (activeDelivery) {
      Animated.spring(fabY, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }).start();
    } else {
      Animated.spring(fabY, { toValue: 200, tension: 60, friction: 10, useNativeDriver: true }).start();
    }
  }, [activeDelivery]);

  const fetchActiveDelivery = async () => {
    try {
      const storage = await import('@react-native-async-storage/async-storage');
      const contact = await storage.default.getItem('@haiil_user_contact');
      if (!contact) return;

      const res = await fetchWithFailover(`/nutrition/orders/active/${encodeURIComponent(contact)}`);
      if (!res.ok) {
        // Endpoint might not exist yet or no orders — silently ignore
        return;
      }
      const order = await res.json();
      
      // If we have an order but it was dismissed by the user, ignore it.
      if (order && dismissedOrderId === order.id) {
          return;
      }

      if (order) {
        setActiveDelivery(order);
        // Map status to progress
        if (order.status === 'pending') setProgress(10);
        else if (order.status === 'preparing') setProgress(40);
        else if (order.status === 'delivering') setProgress(80);
        else if (order.status === 'delivered') {
          setProgress(100);
          setDismissedOrderId(order.id); // Set it here so it doesn't loop
          setTimeout(() => {
            setActiveDelivery(null);
            setModalVisible(false);
          }, 4000);
        }
      } else {
        setActiveDelivery(null);
      }
    } catch (err) {
      // suppress polling errors
    }
  };

  useEffect(() => {
    // Initial fetch and then poll every 30 seconds
    fetchActiveDelivery();
    const interval = setInterval(fetchActiveDelivery, 30000);
    return () => clearInterval(interval);
  }, [dismissedOrderId]); // Re-bind if dismissedOrderId changes

  const startDelivery = () => {
    setModalVisible(true);
    fetchActiveDelivery();
  };

  const cancelDelivery = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.preventDefault) e.preventDefault();
    if (activeDelivery) {
      setDismissedOrderId(activeDelivery.id);
    }
    setActiveDelivery(null);
    setModalVisible(false);
  };

  const getStatusText = () => {
    if (!activeDelivery) return t('delivery.noActiveDelivery');
    if (activeDelivery.status === 'pending') return t('delivery.confirmingOrder');
    if (activeDelivery.status === 'preparing') return t('delivery.preparingKitchen');
    if (activeDelivery.status === 'delivering') return t('delivery.outForDelivery');
    if (activeDelivery.status === 'delivered') return t('delivery.delivered');
    return t('delivery.processing');
  };

  return (
    <DeliveryContext.Provider value={{ startDelivery }}>
      {children}

      {/* Floating Delivery Icon */}
      {activeDelivery && (
        <Animated.View style={[styles.fabContainer, { transform: [{ translateY: fabY }] }]}>
          <Pressable style={styles.fab} onPress={() => setModalVisible(true)}>
            <View style={styles.fabIconWrap}>
              <FontAwesome5 name={progress >= 80 ? "home" : (progress >= 40 ? "truck" : "utensils")} size={12} color={Colors.white} />
            </View>
            <View style={styles.fabTextWrap}>
              <Text style={styles.fabTitle}>{t('delivery.etaMin', { min: Math.max(0, Math.round(30 - (progress / 100) * 30)) })}</Text>
            </View>
            <Pressable onPress={cancelDelivery} style={styles.fabClose}>
              <Ionicons name="close" size={14} color={Colors.white} />
            </Pressable>
            <View style={styles.progressRing}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </Pressable>
        </Animated.View>
      )}

      {/* Delivery Tracking Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBg}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <Animated.View style={[styles.sheet, { paddingTop: 0, transform: [{ translateY: sheetDrag.dragY }] }]}>
            <View
              {...sheetDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={sheetDrag.handlePanHandlers} barColor={Colors.border} />
              <View style={styles.header}>
                <Text style={styles.title}>{t('delivery.liveTracking')}</Text>
                <Pressable onPress={() => setModalVisible(false)}>
                  <Ionicons name="close-circle" size={28} color={Colors.border} />
                </Pressable>
              </View>
            </View>

            {/* Simulated Map */}
            <View style={styles.mapBox}>
              <View style={styles.mapGrid}>
                {Array.from({length: 30}).map((_, i) => <View key={i} style={styles.mapLine} />)}
              </View>
              <View style={styles.routeLine} />
              {/* Kitchen Pin */}
              <View style={[styles.mapPin, { left: '15%', top: '25%' }]}>
                <FontAwesome5 name="store" size={12} color={Colors.white} />
              </View>
              {/* Destination Pin */}
              <View style={[styles.mapPin, { right: '20%', bottom: '25%', backgroundColor: Colors.success }]}>
                <Ionicons name="location" size={14} color={Colors.white} />
              </View>
              {/* Moving Truck */}
              <View style={[styles.truckPin, { 
                left: `${15 + (progress / 100) * 65}%`, 
                top: `${25 + (progress / 100) * 50}%` 
              }]}>
                <FontAwesome5 name="car-side" size={20} color={Colors.black} />
              </View>
            </View>

            <Text style={styles.statusLabel}>{getStatusText()}</Text>

            <View style={styles.steps}>
              {[
                { key: 'kitchen', label: t('delivery.kitchenStep') },
                { key: 'way', label: t('delivery.onTheWayStep') },
                { key: 'done', label: t('delivery.deliveredStep') },
              ].map((step, idx) => {
                const isActive = (idx === 0 && progress >= 0) || (idx === 1 && progress >= 40) || (idx === 2 && progress >= 100);
                return (
                  <View key={step.key} style={styles.stepBox}>
                    <View style={[styles.stepDot, isActive && styles.stepDotActive]} />
                    <Text style={[styles.stepText, isActive && styles.stepTextActive]}>{step.label}</Text>
                  </View>
                );
              })}
            </View>

            <HaiilButton title={t('delivery.hideMap')} variant="secondary" onPress={() => setModalVisible(false)} />
          </Animated.View>
        </View>
      </Modal>

    </DeliveryContext.Provider>
  );
};

export const useDelivery = () => useContext(DeliveryContext);

const styles = StyleSheet.create({
  fabContainer: { position: 'absolute', right: Spacing.lg, bottom: 100, zIndex: 9999 },
  fab: { backgroundColor: Colors.black, borderRadius: Radius.full, flexDirection: 'row', alignItems: 'center', padding: 6, paddingRight: 8, ...Shadow.lg, width: 110 },
  fabIconWrap: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#333', alignItems: 'center', justifyContent: 'center' },
  fabTextWrap: { marginLeft: 8, flex: 1 },
  fabTitle: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.white },
  fabClose: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#333', alignItems: 'center', justifyContent: 'center' },
  progressRing: { position: 'absolute', bottom: -2, left: 16, right: 16, height: 3, backgroundColor: '#333', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: Colors.success, borderRadius: 2 },

  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, padding: Spacing.xl, paddingBottom: 40, ...Shadow.xl },
  handle: { width: 40, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  title: { fontSize: Typography.xl, fontWeight: Typography.black_w, color: Colors.black },

  mapBox: { width: '100%', height: 220, backgroundColor: Colors.bgSecondary, borderRadius: Radius.xl, overflow: 'hidden', position: 'relative', borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.xl },
  mapGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', opacity: 0.1 },
  mapLine: { width: '20%', height: 30, borderBottomWidth: 1, borderRightWidth: 1, borderColor: Colors.black },
  routeLine: { position: 'absolute', left: '15%', top: '25%', right: '20%', bottom: '25%', borderBottomWidth: 4, borderRightWidth: 4, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 20 },
  mapPin: { position: 'absolute', width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.black, alignItems: 'center', justifyContent: 'center', ...Shadow.md, transform: [{ translateX: -16 }, { translateY: -16 }] },
  truckPin: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', ...Shadow.lg, transform: [{ translateX: -22 }, { translateY: -22 }] },

  statusLabel: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.black, textAlign: 'center', marginBottom: Spacing.xl },
  steps: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.xl, paddingHorizontal: Spacing.md },
  stepBox: { alignItems: 'center', flex: 1 },
  stepDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.border, marginBottom: 8 },
  stepDotActive: { backgroundColor: Colors.black },
  stepText: { fontSize: Typography.xs, color: Colors.textMuted, fontWeight: Typography.semiBold },
  stepTextActive: { color: Colors.black },
});
