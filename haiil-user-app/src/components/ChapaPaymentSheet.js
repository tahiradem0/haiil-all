import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';
import { HaiilButton } from './UIComponents';
import { useSwipeToDismiss, SheetDragHandle } from './SwipeToDismiss';
import { chapaService } from '../services/chapaService';
import { useTranslation } from 'react-i18next';

export const ChapaPaymentSheet = ({ 
  visible, 
  amount, 
  description, 
  details = [], 
  itemId = null,
  onInitialize, 
  onVerified, 
  onClose,
  type = 'bill' // 'bill', 'nutrition', 'market'
}) => {
  const { colors } = useGlobalContext();
  const { t } = useTranslation();
  const [step, setStep] = useState('review'); // review, processing, redirected, verifying, success, error
  const [errorMsg, setErrorMsg] = useState('');
  const [txRef, setTxRef] = useState(null);
  const [checkoutUrl, setCheckoutUrl] = useState(null);
  const [activeItemId, setActiveItemId] = useState(itemId);
  const [manualChecking, setManualChecking] = useState(false);
  const [chapaMode, setChapaMode] = useState('test');

  const slideY = useRef(new Animated.Value(500)).current;
  const pollStopRef = useRef(null);

  const stopPolling = () => {
    if (pollStopRef.current) {
      pollStopRef.current();
      pollStopRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      stopPolling();
      setStep('review');
      setErrorMsg('');
      setTxRef(null);
      setCheckoutUrl(null);
      setActiveItemId(itemId);
      setManualChecking(false);
      chapaService.getPaymentMode().then((cfg) => setChapaMode(cfg.mode)).catch(() => {});
      Animated.spring(slideY, { toValue: 0, tension: 65, friction: 10, useNativeDriver: true }).start();
    } else {
      stopPolling();
      Animated.timing(slideY, { toValue: 500, duration: 250, useNativeDriver: true }).start();
    }
    return () => stopPolling();
  }, [visible, itemId]);

  const startPollingForRef = (ref, resolvedId) => {
    stopPolling();
    pollStopRef.current = chapaService.pollVerification(
      ref,
      type,
      (result) => {
        pollStopRef.current = null;
        chapaService.clearPendingPayment();
        setStep('success');
        setTimeout(() => {
          onVerified?.(result);
        }, 1600);
      },
      () => {
        pollStopRef.current = null;
        setErrorMsg(t('payments.timedOut'));
        setStep('error');
      },
      resolvedId
    );
  };

  const handlePay = async () => {
    // Open popup window synchronously on Web before await so browser popup blockers don't block Chapa checkout
    let preWin = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.open === 'function') {
      try {
        preWin = window.open('', '_blank');
        if (preWin && preWin.document) {
          preWin.document.write('<html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#111318;">Opening Chapa Checkout...</body></html>');
        }
      } catch (e) {
        preWin = null;
      }
    }

    try {
      setStep('processing');
      const initResult = await onInitialize();
      const url = initResult?.checkout_url;
      const ref = initResult?.tx_ref;
      const resolvedId = initResult?.item_id || itemId || 'temp-id';

      if (!url || !ref) {
        throw new Error(initResult?.error || 'Payment checkout URL was not returned');
      }

      setTxRef(ref);
      setCheckoutUrl(url);
      setActiveItemId(resolvedId);

      // Save pending payment for app resume
      await chapaService.storePendingPayment(ref, type, resolvedId);

      // Open Chapa checkout
      if (preWin && !preWin.closed) {
        preWin.location.href = url;
      } else {
        chapaService.openCheckout(url);
      }

      setStep('redirected');
      startPollingForRef(ref, resolvedId);
    } catch (err) {
      if (preWin && !preWin.closed) {
        try { preWin.close(); } catch (e) { }
      }
      console.error('Chapa handlePay error:', err);
      setErrorMsg(
        err?.isOffline
          ? t('common.offlineAlertDefault')
          : (err?.message || t('payments.initFailed')),
      );
      setStep('error');
    }
  };

  const handleManualVerify = async () => {
    if (!txRef || manualChecking) return;
    setManualChecking(true);
    try {
      const result = await chapaService.verifyPayment(txRef, type, activeItemId || itemId);
      if (result?.status === 'success' || result?.success === true || (result?.orderId && result?.status !== 'pending')) {
        stopPolling();
        await chapaService.clearPendingPayment();
        setStep('success');
        setTimeout(() => {
          onVerified?.(result);
        }, 1200);
      }
    } catch (e) {
      // Keep polling while awaiting user completion in Chapa tab
    } finally {
      setManualChecking(false);
    }
  };

  const renderContent = () => {
    switch (step) {
      case 'review':
        return (
          <>
            <View style={styles.headerRow}>
              <View>
                <Text style={[styles.amountLabel, { color: colors.textMuted }]}>{t('payments.totalAmount')}</Text>
                <Text style={[styles.amountValue, { color: colors.black }]}>
                  {Number(amount || 0).toLocaleString()} <Text style={[styles.currency, { color: colors.textMuted }]}>{t('common.etb')}</Text>
                </Text>
              </View>
              <View style={[styles.chapaBadge, chapaMode === 'test' && { backgroundColor: '#F59E0B' }]}>
                <Ionicons name="lock-closed" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.chapaBadgeText}>
                  {chapaMode === 'test' ? t('payments.testModeBadge') : t('payments.liveModeBadge')}
                </Text>
              </View>
            </View>

            <Text style={[styles.description, { color: colors.textPrimary }]}>{description}</Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={[styles.detailsBox, { backgroundColor: colors.bgSecondary }]}>
              {details.map((item, index) => (
                <View key={index} style={[styles.detailRow, index === details.length - 1 && { marginBottom: 0 }]}>
                  <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{item.label}</Text>
                  <Text style={[styles.detailValue, { color: colors.black }]}>{item.value}</Text>
                </View>
              ))}
            </View>

            <HaiilButton
              title={t('payments.payWithChapa')}
              onPress={handlePay}
              style={styles.payBtn}
              textStyle={styles.payBtnText}
            />
          </>
        );

      case 'processing':
        return (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#7C3AED" />
            <Text style={[styles.stateTitle, { color: colors.black }]}>{t('payments.connectingChapa')}</Text>
            <Text style={[styles.stateSub, { color: colors.textMuted }]}>{t('payments.securingSession')}</Text>
          </View>
        );

      case 'redirected':
        return (
          <View style={styles.centerState}>
            <View style={styles.browserIconBox}>
              <Ionicons name="browsers-outline" size={40} color="#7C3AED" />
            </View>
            <Text style={[styles.stateTitle, { color: colors.black }]}>{t('payments.completeInBrowser')}</Text>
            <Text style={[styles.stateSub, { color: colors.textMuted }]}>{t('payments.chapaBrowserNote')}</Text>

            <View style={styles.verifyingBox}>
              <ActivityIndicator size="small" color="#7C3AED" />
              <Text style={styles.verifyingText}>{t('payments.waitingConfirmation')}</Text>
            </View>

            <HaiilButton
              title={t('payments.verifyNow')}
              onPress={handleManualVerify}
              loading={manualChecking}
              style={[styles.payBtn, { marginTop: 20, width: '100%' }]}
              textStyle={styles.payBtnText}
            />
            {!!checkoutUrl && (
              <Pressable onPress={() => chapaService.openCheckout(checkoutUrl)} style={{ marginTop: 14, padding: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#7C3AED' }}>{t('payments.reopenCheckout')}</Text>
              </Pressable>
            )}
          </View>
        );

      case 'success':
        return (
          <View style={styles.centerState}>
            <View style={[styles.successIconBox, { backgroundColor: colors.success }]}>
              <Ionicons name="checkmark" size={50} color="#FFFFFF" />
            </View>
            <Text style={[styles.stateTitle, { color: colors.black }]}>{t('payments.paymentSuccessful')}</Text>
            <Text style={[styles.stateSub, { color: colors.textMuted }]}>{t('payments.transactionVerified')}</Text>
          </View>
        );

      case 'error':
        return (
          <View style={styles.centerState}>
            <View style={[styles.errorIconBox, { backgroundColor: colors.danger }]}>
              <Ionicons name="close" size={50} color="#FFFFFF" />
            </View>
            <Text style={[styles.stateTitle, { color: colors.black }]}>{t('payments.paymentFailed')}</Text>
            <Text style={[styles.stateSub, { color: colors.textMuted }]}>{errorMsg}</Text>
            <HaiilButton
              title={t('payments.tryAgain')}
              onPress={() => setStep('review')}
              style={[styles.payBtn, { marginTop: 24, width: '100%' }]}
              textStyle={styles.payBtnText}
            />
          </View>
        );
    }
  };

  const canDismiss = step === 'review' || step === 'error' || step === 'redirected';

  const drag = useSwipeToDismiss(() => {
    if (canDismiss) {
      stopPolling();
      onClose?.();
    }
  }, visible);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (canDismiss) { stopPolling(); onClose?.(); } }}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={canDismiss ? () => { stopPolling(); onClose?.(); } : null} />

        <Animated.View style={[styles.sheet, { backgroundColor: colors.white, transform: [{ translateY: slideY }, { translateY: drag.dragY }] }]}>
          <View
            {...(canDismiss ? drag.headerPanHandlers : {})}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={canDismiss ? drag.handlePanHandlers : undefined} barColor={colors.border} />
            <View style={styles.topBar}>
              <Text style={[styles.sheetTitle, { color: colors.black }]}>{t('payments.checkout')}</Text>
              {canDismiss && (
                <Pressable onPress={() => { stopPolling(); onClose?.(); }} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={colors.textPrimary} />
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.content}>
            {renderContent()}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, paddingBottom: 36, ...Shadow.xl },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.md },
  sheetTitle: { fontSize: Typography.lg, fontWeight: Typography.black_w, color: Colors.black },
  closeBtn: { padding: 4 },

  content: { paddingHorizontal: Spacing.xl },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 8 },
  amountLabel: { fontSize: Typography.sm, color: Colors.textMuted, fontWeight: Typography.semiBold, marginBottom: 4 },
  amountValue: { fontSize: 36, fontWeight: Typography.black_w, color: Colors.black },
  currency: { fontSize: 18, color: Colors.textMuted },

  chapaBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#7C3AED', paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.full },
  chapaBadgeText: { color: Colors.white, fontSize: 10, fontWeight: Typography.bold },

  description: { fontSize: Typography.md, color: Colors.textPrimary, marginTop: 16, fontWeight: Typography.semiBold },

  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 20 },

  detailsBox: { backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, padding: 16, marginBottom: 24 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  detailLabel: { fontSize: Typography.sm, color: Colors.textMuted },
  detailValue: { fontSize: Typography.sm, color: Colors.black, fontWeight: Typography.semiBold },

  payBtn: { backgroundColor: '#7C3AED', borderRadius: Radius.full, ...Shadow.md },
  payBtnText: { color: '#FFFFFF', fontSize: Typography.md, fontWeight: Typography.bold },

  centerState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32 },
  stateTitle: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.black, marginTop: 20, marginBottom: 8 },
  stateSub: { fontSize: Typography.sm, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 20 },

  browserIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(124, 58, 237, 0.1)', alignItems: 'center', justifyContent: 'center' },
  successIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.success, alignItems: 'center', justifyContent: 'center', ...Shadow.md },
  errorIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center', ...Shadow.md },

  verifyingBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(124, 58, 237, 0.08)', paddingHorizontal: 16, paddingVertical: 12, borderRadius: Radius.full, marginTop: 24 },
  verifyingText: { color: '#7C3AED', fontWeight: Typography.semiBold, marginLeft: 8, fontSize: Typography.sm }
});
