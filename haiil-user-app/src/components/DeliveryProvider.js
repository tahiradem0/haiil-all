import { fetchWithFailover } from '../utils/apiFailover';
import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  Modal,
  Platform,
  ScrollView,
  TextInput,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton } from './UIComponents';
import { useSwipeToDismiss, SheetDragHandle } from './SwipeToDismiss';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DeliveryContext = createContext();

function getStatusMeta(status, t) {
  const s = String(status || 'pending').toLowerCase();
  if (s === 'delivered') {
    return {
      key: 'delivered',
      shortLabel: t('delivery.statusDelivered'),
      headline: t('delivery.delivered'),
      stepIdx: 3,
      progress: 100,
      icon: 'check-circle',
      color: '#10B981',
    };
  }
  if (s === 'delivering' || s === 'on_the_way') {
    return {
      key: 'delivering',
      shortLabel: t('delivery.statusDelivering'),
      headline: t('delivery.outForDelivery'),
      stepIdx: 2,
      progress: 80,
      icon: 'motorcycle',
      color: '#2563EB',
    };
  }
  if (s === 'preparing') {
    return {
      key: 'preparing',
      shortLabel: t('delivery.statusPreparing'),
      headline: t('delivery.preparingKitchen'),
      stepIdx: 1,
      progress: 52,
      icon: 'utensils',
      color: '#F59E0B',
    };
  }
  if (s === 'paid') {
    return {
      key: 'paid',
      shortLabel: t('delivery.statusPaid'),
      headline: t('delivery.paidOrder'),
      stepIdx: 0,
      progress: 26,
      icon: 'check',
      color: '#10B981',
    };
  }
  if (s === 'cancelled') {
    return {
      key: 'cancelled',
      shortLabel: t('delivery.statusCancelled'),
      headline: t('delivery.cancelledOrder'),
      stepIdx: -1,
      progress: 0,
      icon: 'times-circle',
      color: '#EF4444',
    };
  }
  return {
    key: 'pending',
    shortLabel: t('delivery.statusPending'),
    headline: t('delivery.confirmingOrder'),
    stepIdx: 0,
    progress: 15,
    icon: 'clock',
    color: '#6B7280',
  };
}

export const DeliveryProvider = ({ children }) => {
  const { t } = useTranslation();
  const { colors, userContact, isAmharic } = useGlobalContext();
  const [activeDelivery, setActiveDelivery] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dismissedOrderId, setDismissedOrderId] = useState(null);
  const [chatText, setChatText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatError, setChatError] = useState('');

  const fabY = useRef(new Animated.Value(200)).current;
  const sheetDrag = useSwipeToDismiss(() => setModalVisible(false), modalVisible);

  useEffect(() => {
    Animated.spring(fabY, {
      toValue: activeDelivery ? 0 : 200,
      tension: 60,
      friction: 10,
      useNativeDriver: true,
    }).start();
  }, [activeDelivery, fabY]);

  const fetchActiveDelivery = useCallback(async () => {
    try {
      const contact = userContact || (await AsyncStorage.getItem('@haiil_user_contact'));
      if (!contact) return null;

      const res = await fetchWithFailover(`/nutrition/orders/active/${encodeURIComponent(contact)}`);
      if (!res.ok) return null;
      const text = await res.text();
      if (!text) {
        setActiveDelivery(null);
        return null;
      }
      const order = JSON.parse(text);
      if (!order?.id) {
        setActiveDelivery(null);
        return null;
      }

      if (dismissedOrderId === order.id) {
        return order;
      }

      setActiveDelivery(order);
      setSelectedOrder((prev) => (prev && prev.id === order.id ? order : prev));
      return order;
    } catch {
      return null;
    }
  }, [userContact, dismissedOrderId]);

  // Poll active delivery every 12s when user is signed in
  useEffect(() => {
    fetchActiveDelivery();
    const interval = setInterval(fetchActiveDelivery, 12000);
    return () => clearInterval(interval);
  }, [fetchActiveDelivery]);

  // Poll open order detail (courier assignment + live chat) every 5s while sheet is open
  useEffect(() => {
    if (!modalVisible || !selectedOrder?.id) return undefined;
    const orderId = selectedOrder.id;
    let cancelled = false;

    const refreshSingleOrder = async () => {
      try {
        const res = await fetchWithFailover(`/nutrition/orders/${encodeURIComponent(orderId)}`);
        if (!res.ok || cancelled) return;
        const fresh = await res.json();
        if (fresh?.id && !cancelled) {
          setSelectedOrder(fresh);
          setActiveDelivery((prev) => (prev && prev.id === fresh.id ? fresh : prev));
        }
      } catch {
        // silent retry
      }
    };

    refreshSingleOrder();
    const poll = setInterval(refreshSingleOrder, 5000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [modalVisible, selectedOrder?.id]);

  const startDelivery = async (orderOrMeta) => {
    setDismissedOrderId(null);
    setChatError('');
    if (orderOrMeta?.id) {
      setActiveDelivery(orderOrMeta);
      setSelectedOrder(orderOrMeta);
      setModalVisible(true);
      return;
    }
    const fetched = await fetchActiveDelivery();
    if (fetched?.id) {
      setSelectedOrder(fetched);
      setModalVisible(true);
    }
  };

  const openOrderDetails = async (orderOrId) => {
    setChatError('');
    if (orderOrId && typeof orderOrId === 'object' && orderOrId.id) {
      setSelectedOrder(orderOrId);
      setModalVisible(true);
      return;
    }
    if (typeof orderOrId === 'string' && orderOrId) {
      try {
        const res = await fetchWithFailover(`/nutrition/orders/${encodeURIComponent(orderOrId)}`);
        if (res.ok) {
          const full = await res.json();
          if (full?.id) {
            setSelectedOrder(full);
            setModalVisible(true);
          }
        }
      } catch {
        // ignore network error
      }
    }
  };

  const dismissFloatingPill = (e) => {
    if (e?.stopPropagation) e.stopPropagation();
    if (e?.preventDefault) e.preventDefault();
    if (activeDelivery?.id) {
      setDismissedOrderId(activeDelivery.id);
    }
    setActiveDelivery(null);
  };

  const handleSendMessage = async () => {
    const clean = chatText.trim();
    if (!clean || !selectedOrder?.id || sendingMsg) return;
    setSendingMsg(true);
    setChatError('');
    try {
      const res = await fetchWithFailover(`/nutrition/orders/${encodeURIComponent(selectedOrder.id)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || t('delivery.messageSendFailed'));
      }
      const updated = await res.json();
      setSelectedOrder(updated);
      setActiveDelivery((prev) => (prev && prev.id === updated.id ? updated : prev));
      setChatText('');
    } catch (err) {
      setChatError(err?.message || t('delivery.messageSendFailed'));
    } finally {
      setSendingMsg(false);
    }
  };

  const callPhone = (phone) => {
    if (!phone) return;
    const sanitized = String(phone).replace(/[^+\d]/g, '');
    Linking.openURL(`tel:${sanitized}`).catch(() => {});
  };

  const activeMeta = activeDelivery ? getStatusMeta(activeDelivery.status, t) : null;
  const order = selectedOrder || activeDelivery;
  const orderMeta = order ? getStatusMeta(order.status, t) : null;
  const items = Array.isArray(order?.items) ? order.items : [];
  const itemsSubtotal = items.reduce(
    (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
    0,
  );
  const deliveryFee = Number(order?.deliveryFee || 0);
  const orderMessages = Array.isArray(order?.messages) ? order.messages : [];
  const palette = colors || Colors;

  return (
    <DeliveryContext.Provider
      value={{ startDelivery, openOrderDetails, activeDelivery, refreshDelivery: fetchActiveDelivery }}
    >
      {children}

      {/* Floating Status Pill (replaces fake ETA countdown) */}
      {activeDelivery && activeMeta && (
        <Animated.View style={[styles.fabContainer, { transform: [{ translateY: fabY }] }]}>
          <Pressable
            style={styles.fab}
            onPress={() => {
              setSelectedOrder(activeDelivery);
              setModalVisible(true);
            }}
          >
            <View style={[styles.fabIconWrap, { backgroundColor: activeMeta.color + '26' }]}>
              <FontAwesome5 name={activeMeta.icon} size={13} color={activeMeta.color} />
            </View>
            <View style={styles.fabTextWrap}>
              <Text style={styles.fabTitle} numberOfLines={1}>
                {activeMeta.shortLabel}
              </Text>
              <Text style={styles.fabSub} numberOfLines={1}>
                {activeDelivery.courierName
                  ? `${t('delivery.courierPrefix')}: ${activeDelivery.courierName}`
                  : t('delivery.tapForDetails')}
              </Text>
            </View>
            <Pressable onPress={dismissFloatingPill} style={styles.fabClose}>
              <Ionicons name="close" size={14} color="#FFFFFF" />
            </Pressable>
            <View style={styles.progressRing}>
              <View style={[styles.progressFill, { width: `${activeMeta.progress}%`, backgroundColor: activeMeta.color }]} />
            </View>
          </Pressable>
        </Animated.View>
      )}

      {/* Live Tracking, Receipt & Delivery Courier Sheet */}
      <Modal
        visible={modalVisible && Boolean(order)}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBg}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: palette.white, paddingTop: 0, transform: [{ translateY: sheetDrag.dragY }] },
            ]}
          >
            <View
              {...sheetDrag.headerPanHandlers}
              style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
            >
              <SheetDragHandle panHandlers={sheetDrag.handlePanHandlers} barColor={palette.border} />
              <View style={styles.header}>
                <View>
                  <Text style={[styles.title, { color: palette.black }]}>{t('delivery.liveTracking')}</Text>
                  {order?.id && (
                    <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
                      {t('delivery.orderNumber', { code: String(order.id).slice(0, 8).toUpperCase() })}
                      {' · '}
                      {String(order.paymentMethod || 'chapa').toUpperCase()}
                    </Text>
                  )}
                </View>
                <Pressable onPress={() => setModalVisible(false)}>
                  <Ionicons name="close-circle" size={28} color={palette.border} />
                </Pressable>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14 }}>
              {/* Real Status Banner + Stepper */}
              {orderMeta && (
                <View style={[styles.statusCard, { backgroundColor: palette.bgSecondary, borderColor: palette.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.statusIconCircle, { backgroundColor: orderMeta.color + '20' }]}>
                      <FontAwesome5 name={orderMeta.icon} size={15} color={orderMeta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.statusHeadline, { color: palette.black }]}>{orderMeta.headline}</Text>
                      <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
                        {order?.deliveryType === 'gym'
                          ? `${t('delivery.gymPickup')} · ${order?.gymName || ''}`
                          : order?.deliveryAddress || t('nutrition.customLocation')}
                      </Text>
                    </View>
                  </View>

                  {orderMeta.stepIdx >= 0 && (
                    <View style={styles.steps}>
                      {[
                        { key: 'paid', label: t('delivery.confirmedStep') },
                        { key: 'preparing', label: t('delivery.kitchenStep') },
                        { key: 'delivering', label: t('delivery.onTheWayStep') },
                        { key: 'delivered', label: t('delivery.deliveredStep') },
                      ].map((step, idx) => {
                        const isDone = orderMeta.stepIdx >= idx;
                        const isCurrent = orderMeta.stepIdx === idx;
                        return (
                          <View key={step.key} style={styles.stepBox}>
                            <View
                              style={[
                                styles.stepDot,
                                { backgroundColor: isDone ? palette.black : palette.border },
                                isCurrent && { transform: [{ scale: 1.2 }] },
                              ]}
                            />
                            <Text
                              style={[
                                styles.stepText,
                                { color: isDone ? palette.black : palette.textMuted },
                              ]}
                              numberOfLines={1}
                            >
                              {step.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {/* Delivery Man Details Card */}
              <View
                style={[
                  styles.courierCard,
                  order?.courierName || order?.courierPhone
                    ? { backgroundColor: '#111318', borderColor: 'rgba(255,255,255,0.08)' }
                    : { backgroundColor: palette.bgSecondary, borderColor: palette.border },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        backgroundColor: order?.courierName || order?.courierPhone ? 'rgba(255,255,255,0.12)' : palette.white,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <FontAwesome5
                        name="biking"
                        size={15}
                        color={order?.courierName || order?.courierPhone ? '#FFFFFF' : palette.textSecondary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '700',
                          textTransform: 'uppercase',
                          letterSpacing: 0.6,
                          color: order?.courierName || order?.courierPhone ? 'rgba(255,255,255,0.55)' : palette.textMuted,
                        }}
                      >
                        {t('delivery.courierTitle')}
                      </Text>
                      {order?.courierName || order?.courierPhone ? (
                        <>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF', marginTop: 2 }}>
                            {order.courierName || t('delivery.courierTitle')}
                          </Text>
                          {order.courierPhone && (
                            <Text style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.75)', marginTop: 1 }}>
                              {order.courierPhone}
                            </Text>
                          )}
                        </>
                      ) : (
                        <Text style={{ fontSize: 13, fontWeight: '600', color: palette.textSecondary, marginTop: 2 }}>
                          {t('delivery.unassignedCourier')}
                        </Text>
                      )}
                    </View>
                  </View>

                  {order?.courierPhone && (
                    <Pressable style={styles.callBtn} onPress={() => callPhone(order.courierPhone)}>
                      <Ionicons name="call" size={14} color="#111318" />
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#111318' }}>
                        {t('delivery.callCourier')}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {order?.courierNote ? (
                  <View style={styles.courierNoteBox}>
                    <Text style={{ fontSize: 12.5, color: order?.courierName || order?.courierPhone ? '#E5E7EB' : palette.black }}>
                      {order.courierNote}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Live Text Chat with Delivery Man */}
              <View style={[styles.sectionCard, { backgroundColor: palette.bgSecondary, borderColor: palette.border }]}>
                <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                  {t('delivery.liveChatTitle')}
                </Text>

                {orderMessages.length === 0 ? (
                  <Text style={{ fontSize: 12.5, color: palette.textMuted, marginVertical: 8 }}>
                    {t('delivery.noMessagesYet')}
                  </Text>
                ) : (
                  <View style={{ gap: 8, marginVertical: 8 }}>
                    {orderMessages.map((msg, i) => {
                      const isMe = msg.sender === 'member';
                      return (
                        <View
                          key={msg.id || i}
                          style={[
                            styles.msgBubble,
                            isMe
                              ? { alignSelf: 'flex-end', backgroundColor: palette.black }
                              : { alignSelf: 'flex-start', backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border },
                          ]}
                        >
                          <Text style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.65)' : palette.textMuted, marginBottom: 2 }}>
                            {isMe ? t('delivery.youLabel') : (msg.senderName || order?.courierName || t('delivery.courierTitle'))}
                          </Text>
                          <Text style={{ fontSize: 13, color: isMe ? '#FFFFFF' : palette.black }}>
                            {msg.text}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {chatError ? (
                  <Text style={{ fontSize: 12, color: '#EF4444', marginBottom: 6 }}>{chatError}</Text>
                ) : null}

                {order?.status !== 'cancelled' && (
                  <View style={styles.chatInputRow}>
                    <TextInput
                      style={[
                        styles.chatInput,
                        { backgroundColor: palette.white, borderColor: palette.border, color: palette.black },
                      ]}
                      value={chatText}
                      onChangeText={setChatText}
                      placeholder={t('delivery.messagePlaceholder')}
                      placeholderTextColor={palette.textMuted}
                      onSubmitEditing={handleSendMessage}
                      returnKeyType="send"
                    />
                    <Pressable
                      style={[
                        styles.sendBtn,
                        { backgroundColor: chatText.trim() ? palette.black : palette.border },
                      ]}
                      disabled={!chatText.trim() || sendingMsg}
                      onPress={handleSendMessage}
                    >
                      {sendingMsg ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }}>
                          {t('delivery.sendMsg')}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Food Items & Birr Breakdown */}
              <View style={[styles.sectionCard, { backgroundColor: palette.bgSecondary, borderColor: palette.border }]}>
                <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                  {t('delivery.itemsOrdered')} ({items.length})
                </Text>

                {items.map((it, idx) => {
                  const qty = Number(it.quantity || 1);
                  const lineTotal = Number(it.price || 0) * qty;
                  return (
                    <View
                      key={it.id || idx}
                      style={[
                        styles.itemRow,
                        { borderBottomColor: palette.border },
                        idx === items.length - 1 && { borderBottomWidth: 0 },
                      ]}
                    >
                      <Text style={[styles.itemName, { color: palette.black }]} numberOfLines={2}>
                        {qty}× {it.emoji ? `${it.emoji} ` : ''}{isAmharic ? (it.foodNameAm || it.foodName) : it.foodName}
                      </Text>
                      <Text style={[styles.itemPrice, { color: palette.black }]}>
                        {lineTotal} {t('common.etb')}
                      </Text>
                    </View>
                  );
                })}

                <View style={[styles.priceDivider, { backgroundColor: palette.border }]} />

                <View style={styles.priceRow}>
                  <Text style={{ fontSize: 12.5, color: palette.textMuted }}>{t('delivery.subtotal')}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: palette.black }}>
                    {itemsSubtotal} {t('common.etb')}
                  </Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={{ fontSize: 12.5, color: palette.textMuted }}>
                    {t('delivery.deliveryFee')}
                    {Number(order?.distanceMeters) > 0
                      ? ` (${t('delivery.distanceLabel', { meters: Math.round(order.distanceMeters) })})`
                      : ''}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: palette.black }}>
                    {deliveryFee > 0 ? `${deliveryFee} ${t('common.etb')}` : t('delivery.freeLabel')}
                  </Text>
                </View>

                <View style={[styles.priceRow, { marginTop: 4 }]}>
                  <Text style={{ fontSize: 14.5, fontWeight: '800', color: palette.black }}>{t('delivery.totalPaid')}</Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: palette.black }}>
                    {order?.totalAmount ?? itemsSubtotal + deliveryFee} {t('common.etb')}
                  </Text>
                </View>
              </View>
            </ScrollView>

            <HaiilButton title={t('delivery.hideMap')} variant="secondary" onPress={() => setModalVisible(false)} />
          </Animated.View>
        </View>
      </Modal>
    </DeliveryContext.Provider>
  );
};

export const useDelivery = () => useContext(DeliveryContext);

const styles = StyleSheet.create({
  fabContainer: { position: 'absolute', right: Spacing.lg, bottom: 96, zIndex: 9999 },
  fab: {
    backgroundColor: '#111318',
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 10,
    ...Shadow.lg,
    minWidth: 175,
    maxWidth: 250,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  fabIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  fabTextWrap: { marginLeft: 9, marginRight: 8, flex: 1 },
  fabTitle: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  fabSub: { fontSize: 10.5, color: 'rgba(255,255,255,0.65)', marginTop: 1 },
  fabClose: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  progressRing: { position: 'absolute', bottom: 0, left: 16, right: 16, height: 2.5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },

  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    paddingHorizontal: Spacing.xl,
    paddingBottom: 28,
    maxHeight: '90%',
    ...Shadow.xl,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  title: { fontSize: Typography.xl, fontWeight: Typography.black_w },

  statusCard: {
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  statusIconCircle: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statusHeadline: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },

  steps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(128,128,128,0.15)' },
  stepBox: { alignItems: 'center', flex: 1 },
  stepDot: { width: 10, height: 10, borderRadius: 5, marginBottom: 6 },
  stepText: { fontSize: 11, fontWeight: '600' },

  courierCard: {
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  courierNoteBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },

  sectionCard: {
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  msgBubble: {
    maxWidth: '82%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  chatInput: {
    flex: 1,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  sendBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  itemName: { flex: 1, fontSize: 13.5, fontWeight: '600' },
  itemPrice: { fontSize: 13.5, fontWeight: '700' },
  priceDivider: { height: 1, marginVertical: 10 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
});
