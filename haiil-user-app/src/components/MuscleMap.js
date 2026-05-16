import React from 'react';
import { View, StyleSheet, Image } from 'react-native';

export const MuscleMap = ({ size = 160 }) => {
  return (
    <View style={[img.container, { width: size, height: size * 1.4 }]}>
      <Image 
        source={require('../assets/muscles/upper-body.png')} 
        style={img.layer} 
        resizeMode="contain" 
      />
    </View>
  );
};

const img = StyleSheet.create({
  container: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});

export default MuscleMap;
