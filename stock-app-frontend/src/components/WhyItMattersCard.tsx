import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import HelpIconButton from './HelpIconButton';
import { UI } from '../styles/uiTokens';

export type WhyItMattersBlock = {
  headline: string;
  whyItMatters: string;
  whyNow: string;
  whatToWatch: string;
  riskNote: string;
};

type WhyItMattersCardProps = {
  block?: WhyItMattersBlock | null;
  titleOverride?: string;
  previewTextOverride?: string;
  compactInCard?: boolean;
  sectionLabelsOverride?: Partial<{
    whyItMatters: string;
    whyNow: string;
    whatToWatch: string;
    riskNote: string;
    close: string;
  }>;
  theme: {
    card: string;
    border: string;
    text: string;
    subtext: string;
    background: string;
  };
  accentColorHex: string;
  isTraditionalChinese: boolean;
  onPressHelp?: () => void;
};

function firstNonEmptyText(...values: Array<string | null | undefined>) {
  for (const value of values) {
    const clean = value?.trim();
    if (clean) {
      return clean;
    }
  }

  return '';
}

export default function WhyItMattersCard({
  block,
  titleOverride,
  previewTextOverride,
  compactInCard = false,
  sectionLabelsOverride,
  theme,
  accentColorHex,
  isTraditionalChinese,
  onPressHelp,
}: WhyItMattersCardProps) {
  const [isVisible, setIsVisible] = useState(false);

  if (!block) {
    return null;
  }

  const accentSoft = `${accentColorHex}14`;
  const accentBorder = `${accentColorHex}2E`;
  const modalScrim = `${theme.background}CC`;
  const previewText = firstNonEmptyText(
    previewTextOverride,
    block.headline,
    block.whyItMatters
  );
  const triggerTitle =
    titleOverride || (isTraditionalChinese ? '為何這很重要' : 'Why this matters');

  const sections = useMemo(
    () =>
      [
        {
          label:
            sectionLabelsOverride?.whyItMatters ||
            (isTraditionalChinese ? '為何值得留意' : 'Why it matters'),
          value: block.whyItMatters,
        },
        {
          label:
            sectionLabelsOverride?.whyNow ||
            (isTraditionalChinese ? '為何是現在' : 'Why now'),
          value: block.whyNow,
        },
        {
          label:
            sectionLabelsOverride?.whatToWatch ||
            (isTraditionalChinese ? '可以觀察什麼' : 'What to watch'),
          value: block.whatToWatch,
        },
        {
          label:
            sectionLabelsOverride?.riskNote ||
            (isTraditionalChinese ? '主要風險' : 'Main risk'),
          value: block.riskNote,
        },
      ].filter((section) => section.value?.trim()),
    [block, isTraditionalChinese, sectionLabelsOverride]
  );

  return (
    <>
      <Pressable
        style={[
          styles.triggerCard,
          compactInCard
            ? styles.compactTriggerCard
            : null,
          {
            backgroundColor: compactInCard ? theme.background : theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={(event: any) => {
          event?.stopPropagation?.();
          setIsVisible(true);
        }}
      >
        <View
          style={[
            styles.iconWrap,
            compactInCard ? styles.compactIconWrap : null,
            { backgroundColor: accentSoft, borderColor: accentBorder },
          ]}
        >
          <Text style={styles.iconText}>💡</Text>
        </View>

        <View style={styles.triggerBody}>
          <View style={styles.triggerTitleRow}>
            <Text
              style={[
                styles.triggerTitle,
                compactInCard ? styles.compactTriggerTitle : null,
                { color: theme.text },
              ]}
            >
              {triggerTitle}
            </Text>
            {onPressHelp ? <HelpIconButton onPress={onPressHelp} /> : null}
          </View>
          <Text
            style={[
              styles.triggerPreview,
              compactInCard ? styles.compactTriggerPreview : null,
              { color: theme.subtext },
            ]}
            numberOfLines={1}
          >
            {previewText}
          </Text>
        </View>

        <Text style={[styles.chevron, { color: accentColorHex }]}>›</Text>
      </Pressable>

      <Modal
        animationType="fade"
        transparent
        visible={isVisible}
        onRequestClose={() => setIsVisible(false)}
      >
        <View style={[styles.modalRoot, { backgroundColor: modalScrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsVisible(false)} />

          <View style={styles.modalShell}>
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <View style={styles.modalHeader}>
                <View
                  style={[
                    styles.modalEyebrow,
                    { backgroundColor: accentSoft, borderColor: accentBorder },
                  ]}
                >
                  <Text style={[styles.modalEyebrowText, { color: accentColorHex }]}>
                    {triggerTitle}
                  </Text>
                </View>

                <Pressable
                  style={[
                    styles.closeButton,
                    { backgroundColor: accentSoft, borderColor: accentBorder },
                  ]}
                  onPress={() => setIsVisible(false)}
                >
                  <Text style={[styles.closeButtonText, { color: accentColorHex }]}>
                    {sectionLabelsOverride?.close || (isTraditionalChinese ? '關閉' : 'Close')}
                  </Text>
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.modalContent}
              >
                <Text style={[styles.headline, { color: theme.text }]}>
                  {firstNonEmptyText(block.headline, previewText)}
                </Text>

                {sections.map((section, index) => (
                  <View key={`${section.label}-${index}`} style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: theme.subtext }]}>
                      {section.label}
                    </Text>
                    <Text style={[styles.sectionBody, { color: theme.text }]}>
                      {section.value}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerCard: {
    borderRadius: UI.cardRadiusMd,
    paddingHorizontal: UI.cardPaddingSm,
    paddingVertical: 14,
    marginBottom: UI.sectionGap,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactTriggerCard: {
    marginTop: 12,
    marginBottom: 0,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: UI.cardRadiusSm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  iconText: {
    fontSize: 17,
  },
  triggerBody: {
    flex: 1,
    marginLeft: 12,
  },
  triggerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  triggerTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
    flexShrink: 1,
  },
  compactTriggerTitle: {
    fontSize: 14,
  },
  triggerPreview: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  compactTriggerPreview: {
    fontSize: 12,
    lineHeight: 17,
  },
  chevron: {
    fontSize: 24,
    fontWeight: '700',
    marginLeft: 8,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: UI.screenPadding,
    paddingVertical: 28,
  },
  modalShell: {
    justifyContent: 'center',
  },
  modalCard: {
    maxHeight: '84%',
    borderRadius: UI.modalRadius,
    borderWidth: 1,
    paddingHorizontal: UI.modalPadding,
    paddingTop: 18,
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalEyebrow: {
    alignSelf: 'flex-start',
    borderRadius: UI.chipRadius,
    borderWidth: 1,
    paddingHorizontal: UI.chipPaddingX,
    paddingVertical: UI.chipPaddingY,
    flexShrink: 1,
    marginRight: 12,
  },
  modalEyebrowText: {
    fontSize: UI.chipTextSize,
    fontWeight: '700',
  },
  closeButton: {
    borderRadius: UI.chipRadius,
    borderWidth: 1,
    paddingHorizontal: UI.smallButtonPaddingX,
    paddingVertical: UI.smallButtonPaddingY,
  },
  closeButtonText: {
    fontSize: UI.smallButtonTextSize,
    fontWeight: UI.smallButtonTextWeight,
  },
  modalContent: {
    paddingBottom: 4,
  },
  headline: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '800',
    marginBottom: 12,
  },
  section: {
    marginTop: 12,
  },
  sectionLabel: {
    fontSize: UI.chipTextSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sectionBody: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
});
