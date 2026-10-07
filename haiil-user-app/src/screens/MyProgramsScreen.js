import React from 'react';
import { View, Text, StyleSheet, Pressable, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';

export const MyProgramsScreen = ({ navigation }) => {
  const { colors } = useGlobalContext();
  const st = getStyles(colors);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgSecondary }}>
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={st.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.black} />
        </Pressable>
        <Text style={st.headerTitle}>My Schedule</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl }}>
        <Ionicons name="calendar-outline" size={64} color={colors.textMuted} style={{ marginBottom: Spacing.md }} />
        <Text style={{ fontSize: 18, fontWeight: Typography.bold, color: colors.black, marginBottom: Spacing.sm }}>No Scheduled Classes</Text>
        <Text style={{ textAlign: 'center', color: colors.textMuted }}>You haven't enrolled in any classes yet. Go to Explore to find programs.</Text>
        
        <Pressable 
          style={{ marginTop: Spacing.xl, backgroundColor: colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: 100 }}
          onPress={() => navigation.navigate('GroupPrograms')}
        >
          <Text style={{ color: colors.white, fontWeight: Typography.bold }}>Explore Programs</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (colors) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, backgroundColor: colors.white },
  headerTitle: { fontSize: 18, fontWeight: Typography.bold, color: colors.black },
  backBtn: { padding: 4 },
});
