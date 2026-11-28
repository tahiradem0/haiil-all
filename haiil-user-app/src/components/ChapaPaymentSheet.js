import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, ActivityIndicator, Image, Platform } from 'react-native';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { Colors, Typography, Radius, Shadow, Spacing } from '../theme';
import { HaiilButton } from './UIComponents';
import { useSwipeToDismiss, SheetDragHandle } from './SwipeToDismiss';
import { chapaService } from '../services/chapaService';
import { useTranslation } from 'react-i18next';

export const ChapaPaymentSheet = ({ 
  visible, 
  amount, 
  description, 
  details = [], 
  onInitialize, 
  onVerified, 
  onClose,
  type = 'bill' // 'bill', 'nutrition', 'market'
}) => {
  const { t } = useTranslation();
  const [step, setStep] = useState('review'); // review, processing, redirected, verifying, success, error
  const [errorMsg, setErrorMsg] = useState('');
  const [txRef, setTxRef] = useState(null);
  
  const slideY = useRef(new Animated.Value(500)).current;

  useEffect(() => {
    if (visible) {
      setStep('review');
      setErrorMsg('');
      Animated.spring(slideY, { toValue: 0, tension: 65, friction: 10, useNativeDriver: true }).start();
    } else {
      Animated.timing(slideY, { toValue: 500, duration: 250, useNativeDriver: true }).start();
    }
  }, [visible]);

  const handlePay = async () => {
    try {
      setStep('processing');
      
      const { checkout_url, tx_ref } = await onInitialize();
      setTxRef(tx_ref);
      
      // Save pending payment for app resume
      await chapaService.storePendingPayment(tx_ref, type, 'temp-id');

      // Open Chapa
      chapaService.openCheckout(checkout_url);
      setStep('redirected');

      // Start polling
      chapaService.pollVerification(tx_ref, type, 
        (result) => {
          chapaService.clearPendingPayment();
          setStep('success');
          setTimeout(() => {
            onVerified(result);
          }, 2000);
        },
        (err) => {
          setErrorMsg(t('payments.timedOut'));
          setStep('error');
        }
      );
    } catch (err) {
      console.error(err);
      setErrorMsg(t('payments.initFailed'));
      setStep('error');
    }
  };

  const renderContent = () => {
    switch (step) {
      case 'review':
        return (
          <>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.amountLabel}>{t('payments.totalAmount')}</Text>
                <Text style={styles.amountValue}>{amount?.toLocaleString()} <Text style={styles.currency}>{t('common.etb')}</Text></Text>
              </View>
              <View style={styles.chapaBadge}>
                <Ionicons name="lock-closed" size={12} color={Colors.white} style={{marginRight: 4}} />
                <Text style={styles.chapaBadgeText}>{t('payments.securedByChapa')}</Text>
              </View>
            </View>

            <Text style={styles.description}>{description}</Text>

            <View style={styles.divider} />

            <View style={styles.detailsBox}>
              {details.map((item, index) => (
                <View key={index} style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{item.label}</Text>
                  <Text style={styles.detailValue}>{item.value}</Text>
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
            <Text style={styles.stateTitle}>{t('payments.connectingChapa')}</Text>
            <Text style={styles.stateSub}>{t('payments.securingSession')}</Text>
          </View>
        );

      case 'redirected':
        return (
          <View style={styles.centerState}>
            <View style={styles.browserIconBox}>
              <Ionicons name="browsers-outline" size={40} color="#7C3AED" />
            </View>
            <Text style={styles.stateTitle}>{t('payments.completeInBrowser')}</Text>
            <Text style={styles.stateSub}>{t('payments.chapaBrowserNote')}</Text>
            
            <View style={styles.verifyingBox}>
              <ActivityIndicator size="small" color="#7C3AED" />
              <Text style={styles.verifyingText}>{t('payments.waitingConfirmation')}</Text>
            </View>
          </View>
        );

      case 'success':
        return (
          <View style={styles.centerState}>
            <View style={styles.successIconBox}>
              <Ionicons name="checkmark" size={50} color={Colors.white} />
            </View>
            <Text style={styles.stateTitle}>{t('payments.paymentSuccessful')}</Text>
            <Text style={styles.stateSub}>{t('payments.transactionVerified')}</Text>
          </View>
        );

      case 'error':
        return (
          <View style={styles.centerState}>
            <View style={styles.errorIconBox}>
              <Ionicons name="close" size={50} color={Colors.white} />
            </View>
            <Text style={styles.stateTitle}>{t('payments.paymentFailed')}</Text>
            <Text style={styles.stateSub}>{errorMsg}</Text>
            <HaiilButton title={t('payments.tryAgain')} onPress={() => setStep('review')} style={{marginTop: 24, width: '100%'}} />
          </View>
        );
    }
  };

  const drag = useSwipeToDismiss(() => {
    if (step === 'review' || step === 'error') onClose?.();
  }, visible);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={step === 'review' || step === 'error' ? onClose : null} />
        
        <Animated.View style={[styles.sheet, { transform: [{ translateY: slideY }, { translateY: drag.dragY }] }]}>
          <View
            {...(step === 'review' || step === 'error' ? drag.headerPanHandlers : {})}
            style={Platform.OS === 'web' ? { touchAction: 'pan-x', userSelect: 'none' } : undefined}
          >
            <SheetDragHandle panHandlers={step === 'review' || step === 'error' ? drag.handlePanHandlers : undefined} barColor={Colors.border} />
            <View style={styles.topBar}>
              <Text style={styles.sheetTitle}>{t('payments.checkout')}</Text>
              {(step === 'review' || step === 'error') && (
                <Pressable onPress={onClose} style={styles.closeBtn}>
                  <Ionicons name="close" size={24} color={Colors.text} />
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
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl, paddingBottom: 40, ...Shadow.xl },
  handle: { width: 40, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 },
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
  
  description: { fontSize: Typography.md, color: Colors.text, marginTop: 16, fontWeight: Typography.semiBold },
  
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 24 },
  
  detailsBox: { backgroundColor: Colors.bgSecondary, borderRadius: Radius.lg, padding: 16, marginBottom: 24 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  detailLabel: { fontSize: Typography.sm, color: Colors.textMuted },
  detailValue: { fontSize: Typography.sm, color: Colors.black, fontWeight: Typography.semiBold },
  
  payBtn: { backgroundColor: '#7C3AED' },
  payBtnText: { color: Colors.white, fontSize: Typography.md, fontWeight: Typography.bold },
  
  centerState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  stateTitle: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.black, marginTop: 24, marginBottom: 8 },
  stateSub: { fontSize: Typography.sm, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 20 },
  
  browserIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(124, 58, 237, 0.1)', alignItems: 'center', justifyContent: 'center' },
  successIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.success, alignItems: 'center', justifyContent: 'center', ...Shadow.md },
  errorIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.error, alignItems: 'center', justifyContent: 'center', ...Shadow.md },
  
  verifyingBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(124, 58, 237, 0.05)', paddingHorizontal: 16, paddingVertical: 12, borderRadius: Radius.full, marginTop: 32 },
  verifyingText: { color: '#7C3AED', fontWeight: Typography.semiBold, marginLeft: 8, fontSize: Typography.sm }
});
