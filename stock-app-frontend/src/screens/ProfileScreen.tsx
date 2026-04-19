import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { theme, accentColorHex } = useAppSettings();

  const createdDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString()
    : 'N/A';

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.title, { color: theme.text }]}>Profile</Text>

        {/* Logged in as */}
        <Text style={[styles.sectionLabel, { color: theme.subtext }]}>
          Logged in as
        </Text>
        <Text style={[styles.email, { color: theme.text }]}>
          {user?.email || 'No email'}
        </Text>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        {/* User ID */}
        <Text style={[styles.sectionLabel, { color: theme.subtext }]}>
          User ID
        </Text>
        <Text style={[styles.infoText, { color: theme.text }]}>
          {user?.id || 'N/A'}
        </Text>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        {/* Account created */}
        <Text style={[styles.sectionLabel, { color: theme.subtext }]}>
          Account created
        </Text>
        <Text style={[styles.infoText, { color: theme.text }]}>
          {createdDate}
        </Text>

        {/* Logout */}
        <Pressable
          style={[styles.logoutButton, { backgroundColor: accentColorHex }]}
          onPress={signOut}
        >
          <Text style={styles.logoutButtonText}>Logout</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 18,
  },
  card: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  email: {
    fontSize: 18,
    fontWeight: '700',
  },
  infoText: {
    fontSize: 14,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  logoutButton: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});