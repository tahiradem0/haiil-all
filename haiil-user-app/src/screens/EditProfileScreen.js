import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome5, Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Typography, Radius, Spacing } from '../theme';
import { useGlobalContext } from '../context/GlobalContext';

const GOALS = ['Build Muscle', 'Lose Weight', 'Improve Endurance', 'Stay Active', 'Flexibility'];

export const EditProfileScreen = ({ navigation, route }) => {
  const { colors, isAmharic } = useGlobalContext();
  const initialUser = route?.params?.user || {};

  const [name, setName] = useState(initialUser.name || 'Tahir Selam');
  const [weight, setWeight] = useState(String(initialUser.stats?.weight || 78));
  const [height, setHeight] = useState(String(initialUser.stats?.height || 180));
  const [goal, setGoal] = useState(initialUser.stats?.goal || 'Build Muscle');
  const [profileImage, setProfileImage] = useState(null);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Sorry, we need camera roll permissions to change your profile picture.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setProfileImage(result.assets[0].uri);
    }
  };

  const handleSave = () => {
    // In a real app, this would send an API request to update the user
    Alert.alert('Success', 'Profile updated successfully!', [
      { text: 'OK', onPress: () => navigation.goBack() }
    ]);
  };

  return (
    <SafeAreaView style={[st.screen, { backgroundColor: colors.bgSecondary }]}>
      {/* Header */}
      <View style={st.header}>
        <Pressable onPress={() => navigation.goBack()} style={[st.backBtn, { backgroundColor: colors.white, borderColor: colors.border }]}>
          <FontAwesome5 name="arrow-left" size={16} color={colors.black} />
        </Pressable>
        <Text style={[st.headerTitle, { color: colors.black }]}>{isAmharic ? 'ፕሮፋይል አስተካክል' : 'Edit Profile'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={st.content} showsVerticalScrollIndicator={false}>
        {/* Profile Picture */}
        <View style={st.imageSection}>
          <Pressable onPress={pickImage} style={[st.imageContainer, { borderColor: colors.borderStrong }]}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={st.image} />
            ) : (
              <View style={[st.imagePlaceholder, { backgroundColor: colors.bgTertiary }]}>
                <Text style={{ fontSize: 40 }}>{name.charAt(0)}</Text>
              </View>
            )}
            <View style={[st.editIcon, { backgroundColor: colors.black }]}>
              <Feather name="camera" size={14} color={colors.white} />
            </View>
          </Pressable>
        </View>

        {/* Input Fields */}
        <View style={st.formGroup}>
          <Text style={[st.label, { color: colors.textSecondary }]}>Full Name</Text>
          <TextInput
            style={[st.input, { backgroundColor: colors.white, color: colors.black, borderColor: colors.border }]}
            value={name}
            onChangeText={setName}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={st.row}>
          <View style={[st.formGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={[st.label, { color: colors.textSecondary }]}>Weight (kg)</Text>
            <TextInput
              style={[st.input, { backgroundColor: colors.white, color: colors.black, borderColor: colors.border }]}
              value={weight}
              onChangeText={setWeight}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={[st.formGroup, { flex: 1, marginLeft: Spacing.sm }]}>
            <Text style={[st.label, { color: colors.textSecondary }]}>Height (cm)</Text>
            <TextInput
              style={[st.input, { backgroundColor: colors.white, color: colors.black, borderColor: colors.border }]}
              value={height}
              onChangeText={setHeight}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={st.formGroup}>
          <Text style={[st.label, { color: colors.textSecondary }]}>Fitness Goal</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.goalsScroll}>
            {GOALS.map((g) => {
              const isSelected = goal === g;
              return (
                <Pressable
                  key={g}
                  onPress={() => setGoal(g)}
                  style={[
                    st.goalChip,
                    { 
                      backgroundColor: isSelected ? colors.black : colors.white,
                      borderColor: isSelected ? colors.black : colors.border
                    }
                  ]}
                >
                  <Text style={[
                    st.goalText, 
                    { color: isSelected ? colors.white : colors.textPrimary }
                  ]}>
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Pressable onPress={handleSave} style={[st.saveBtn, { backgroundColor: colors.black }]}>
          <Text style={[st.saveBtnText, { color: colors.white }]}>Save Changes</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

const st = StyleSheet.create({
  screen: { flex: 1 },
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', 
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md 
  },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  headerTitle: { fontSize: Typography.md, fontWeight: Typography.bold },
  
  content: { padding: Spacing.xl },
  
  imageSection: { alignItems: 'center', marginBottom: Spacing.xxl },
  imageContainer: { width: 120, height: 120, borderRadius: 60, borderWidth: 2, position: 'relative' },
  imagePlaceholder: { flex: 1, borderRadius: 60, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%', borderRadius: 60 },
  editIcon: { 
    position: 'absolute', bottom: 0, right: 0, 
    width: 32, height: 32, borderRadius: 16, 
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFF'
  },

  formGroup: { marginBottom: Spacing.lg },
  label: { fontSize: Typography.sm, fontWeight: Typography.semiBold, marginBottom: Spacing.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { 
    height: 56, borderRadius: Radius.lg, borderWidth: 1, 
    paddingHorizontal: Spacing.md, fontSize: Typography.base, fontWeight: Typography.medium 
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },

  goalsScroll: { flexDirection: 'row', paddingVertical: 4 },
  goalChip: { 
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, 
    borderRadius: Radius.full, borderWidth: 1, marginRight: Spacing.sm 
  },
  goalText: { fontSize: Typography.sm, fontWeight: Typography.semiBold },

  saveBtn: { 
    height: 60, borderRadius: Radius.full, 
    alignItems: 'center', justifyContent: 'center', 
    marginTop: Spacing.xl, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5 
  },
  saveBtnText: { fontSize: Typography.md, fontWeight: Typography.bold },
});
