import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import Body from 'react-native-body-highlighter';

const MUSCLE_DICTIONARY = {
  'chest': ['chest'],
  'upper chest': ['chest'],
  'back': ['upper-back', 'lower-back', 'trapezius'],
  'shoulders': ['deltoids'],
  'biceps': ['biceps'],
  'triceps': ['triceps'],
  'arms': ['biceps', 'triceps', 'forearm'],
  'abs': ['abs', 'obliques'],
  'core': ['abs', 'obliques'],
  'legs': ['quadriceps', 'hamstring', 'calves', 'gluteal'],
  'quads': ['quadriceps'],
  'hamstrings': ['hamstring'],
  'calves': ['calves'],
  'glutes': ['gluteal'],
  'forearms': ['forearm'],
  'cardio': ['quadriceps', 'calves', 'abs'],
  'full body': ['chest', 'upper-back', 'quadriceps', 'abs', 'deltoids'],
  'boxing & combat': ['deltoids', 'chest', 'abs', 'upper-back'],
  'yoga & mobility': ['upper-back', 'lower-back', 'hamstring', 'abs'],
  'mobility': ['upper-back', 'lower-back', 'hamstring'],
  'recovery': ['abs', 'upper-back']
};

export const MuscleMap = ({ size = 160, muscles = [], side = 'front', gender = 'male' }) => {
  // Map generic muscle names to specific slugs
  const seen = new Set();
  const data = [];
  muscles.forEach(m => {
    const key = String(m || '').toLowerCase();
    const slugs = MUSCLE_DICTIONARY[key] || [key];
    slugs.forEach(slug => {
      if (!seen.has(slug)) {
        seen.add(slug);
        data.push({ slug, intensity: 1 });
      }
    });
  });

  // Adjust scale factor based on visual feedback. The react-native-body-highlighter handles scale differently on web.
  const scale = Platform.OS === 'web' ? size / 230 : size / 230;
  return (
    <View style={[styles.container, { width: size, height: size * 1.4 }]}>
      <Body
        data={data}
        gender={String(gender).toLowerCase().startsWith('f') ? 'female' : 'male'}
        side={side}
        scale={scale}
        colors={['#ff4b4b']}
        border="#e0e0e0"
        defaultFill="#f0f0f0"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' }
});

export default MuscleMap;
