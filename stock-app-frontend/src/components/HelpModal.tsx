import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAppSettings } from '../context/SettingsContext';
import { UI } from '../styles/uiTokens';

type HelpModalProps = {
  title: string;
  description: string | string[];
  visible: boolean;
  onClose: () => void;
};

export default function HelpModal({
  title,
  description,
  visible,
  onClose,
}: HelpModalProps) {
  const { theme, accentColorHex, settings, isTraditionalChinese } = useAppSettings();
  const lines = Array.isArray(description) ? description : [description];
  const scrim = settings.darkMode ? `${theme.background}D9` : 'rgba(15, 23, 42, 0.45)';
  const accentSoft = `${accentColorHex}14`;
  const accentBorder = `${accentColorHex}2E`;

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={[styles.modalRoot, { backgroundColor: scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.modalShell}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.eyebrowPill,
                  { backgroundColor: accentSoft, borderColor: accentBorder },
                ]}
              >
                <Text style={[styles.eyebrowText, { color: accentColorHex }]}>
                  {isTraditionalChinese ? '說明' : 'Help'}
                </Text>
              </View>

              <Pressable
                style={[
                  styles.closeButton,
                  { backgroundColor: accentSoft, borderColor: accentBorder },
                ]}
                onPress={onClose}
              >
                <Text style={[styles.closeButtonText, { color: accentColorHex }]}>
                  {isTraditionalChinese ? '關閉' : 'Close'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
              {lines.filter(Boolean).map((line, index) => (
                <Text
                  key={`${title}-${index}`}
                  style={[styles.line, { color: theme.subtext }]}
                >
                  {line}
                </Text>
              ))}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  modalShell: {
    justifyContent: 'center',
  },
  modalCard: {
    borderRadius: UI.modalRadius,
    borderWidth: 1,
    padding: UI.modalPadding,
    maxHeight: '72%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrowPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: UI.chipRadius,
    borderWidth: 1,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '800',
  },
  closeButton: {
    paddingHorizontal: UI.smallButtonPaddingX,
    paddingVertical: UI.smallButtonPaddingY,
    borderRadius: UI.smallButtonRadius,
    borderWidth: 1,
  },
  closeButtonText: {
    fontSize: UI.smallButtonTextSize,
    fontWeight: UI.smallButtonTextWeight,
  },
  content: {
    paddingTop: 16,
    paddingBottom: 4,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  line: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
  },
});
