import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';

/**
 * Shared pull-down gesture controller for bottom-sheet popups & modals.
 * Works consistently across touch devices, iOS/Android, and Web (touch + mouse).
 */
export function useSwipeToDismiss(onDismiss, visible = true, options = {}) {
  const threshold = options.threshold ?? 75;
  const dragY = useRef(new Animated.Value(0)).current;
  const onDismissRef = useRef(onDismiss);
  const dismissingRef = useRef(false);

  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (visible) {
      dismissingRef.current = false;
      dragY.setValue(0);
    }
  }, [visible, dragY]);

  const handleMove = (_, g) => {
    if (dismissingRef.current) return;
    const clamped = g.dy < 0 ? Math.max(-20, g.dy * 0.16) : g.dy;
    dragY.setValue(clamped);
  };

  const handleRelease = (_, g) => {
    if (dismissingRef.current) return;
    const shouldClose = g.dy >= threshold || (g.vy > 0.5 && g.dy > 20);
    if (shouldClose) {
      dismissingRef.current = true;
      Animated.timing(dragY, {
        toValue: 680,
        duration: 185,
        useNativeDriver: true,
      }).start(() => {
        onDismissRef.current?.();
      });
    } else {
      Animated.spring(dragY, {
        toValue: 0,
        tension: 160,
        friction: 18,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleReset = () => {
    if (dismissingRef.current) return;
    Animated.spring(dragY, {
      toValue: 0,
      tension: 160,
      friction: 18,
      useNativeDriver: true,
    }).start();
  };

  // Dedicated top pill handle zone: captures immediately on touch/press down
  const handleResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 2,
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 2,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderMove: handleMove,
        onPanResponderRelease: handleRelease,
        onPanResponderTerminate: handleReset,
      }),
    []
  );

  // Header wrapper zone: lets taps pass to close buttons, captures downward drags
  const headerResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.15,
        onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderMove: handleMove,
        onPanResponderRelease: handleRelease,
        onPanResponderTerminate: handleReset,
      }),
    []
  );

  return {
    dragY,
    handlePanHandlers: handleResponder.panHandlers,
    headerPanHandlers: headerResponder.panHandlers,
  };
}

/**
 * Generous pull-down grabber zone pinned at the top of bottom sheets.
 */
export function SheetDragHandle({
  panHandlers,
  barColor = '#CBD5E1',
  barWidth = 40,
  barHeight = 4.5,
  style,
}) {
  return (
    <View
      {...panHandlers}
      style={[
        {
          width: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 12,
          paddingBottom: 14,
          ...(Platform.OS === 'web'
            ? { touchAction: 'none', userSelect: 'none', cursor: 'grab' }
            : {}),
        },
        style,
      ]}
    >
      <View
        style={{
          width: barWidth,
          height: barHeight,
          borderRadius: barHeight,
          backgroundColor: barColor,
        }}
      />
    </View>
  );
}
