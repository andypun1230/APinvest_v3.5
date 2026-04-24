import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useAppSettings } from '../context/SettingsContext';

type HelpIconButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
};

export default function HelpIconButton({
  onPress,
  accessibilityLabel,
}: HelpIconButtonProps) {
  const { theme, accentColorHex, settings, isTraditionalChinese } = useAppSettings();
  const backgroundColor = settings.darkMode ? theme.background : `${accentColorHex}10`;
  const borderColor = settings.darkMode ? theme.border : `${accentColorHex}28`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel || (isTraditionalChinese ? '查看說明' : 'Open help')
      }
      hitSlop={8}
      onPress={(event: any) => {
        event?.stopPropagation?.();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          borderColor,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text style={[styles.text, { color: accentColorHex }]}>?</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
});
