import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';

type QuickAction = {
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
};

const PRIVACY_POLICY_URL =
  'https://www.notion.so/APInvest-Privacy-Policy-34d35c11d33e8089a02fe4bbaba8d901?source=copy_link';
const ACCOUNT_DELETION_EMAIL = 'apinvest1230@gmail.com';
const ACCOUNT_DELETION_MAILTO_URL = `mailto:${ACCOUNT_DELETION_EMAIL}?subject=APInvest%20Account%20Deletion%20Request&body=Please%20delete%20my%20APInvest%20account%20and%20all%20associated%20data.`;

const openPrivacyPolicy = () => {
  void Linking.openURL(PRIVACY_POLICY_URL).catch(() => {
    console.warn('Unable to open privacy policy link');
  });
};

const requestAccountDeletion = () => {
  void Linking.openURL(ACCOUNT_DELETION_MAILTO_URL).catch(() => {
    console.warn('Unable to open account deletion email');
  });
};

function formatCreatedDate(value?: string | null) {
  if (!value) {
    return 'Unknown';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }

  return date.toLocaleDateString([], {
    month: 'short',
    year: 'numeric',
  });
}

function formatUserId(value?: string | null) {
  if (!value) {
    return 'Unavailable';
  }

  if (value.length <= 16) {
    return value;
  }

  return `${value.slice(0, 8)}...${value.slice(-6)}`;
}

function SectionCard({
  theme,
  title,
  subtitle,
  children,
}: {
  theme: { card: string; border: string; text: string; subtext: string };
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.sectionCard,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>{subtitle}</Text>
      ) : null}
      {children}
    </View>
  );
}

export default function ProfileScreen({ navigation }: any) {
  const { user, signOut } = useAuth();
  const { theme, accentColorHex, isTraditionalChinese } = useAppSettings();
  const insets = useSafeAreaInsets();
  const tabBarClearance = Math.max(insets.bottom, 10) + 64 + 18;

  const createdDate = formatCreatedDate(user?.created_at);
  const displayName = user?.email || user?.user_metadata?.full_name || 'Logged-in user';

  const quickActions: QuickAction[] = [
    {
      label: isTraditionalChinese ? '自選股' : 'Watchlist',
      subtitle: isTraditionalChinese ? '查看你已儲存的股票想法' : 'See your saved stock ideas',
      icon: 'bookmark-outline',
      onPress: () => navigation.getParent()?.navigate('Watchlist'),
    },
    {
      label: isTraditionalChinese ? '搜尋' : 'Search',
      subtitle: isTraditionalChinese ? '查找股票、板塊和主題' : 'Look up stocks, sectors, and themes',
      icon: 'search-outline',
      onPress: () => navigation.getParent()?.navigate('Search'),
    },
    {
      label: isTraditionalChinese ? '發掘' : 'Discover',
      subtitle: isTraditionalChinese ? '探索主題和板塊' : 'Explore themes and sectors',
      icon: 'sparkles-outline',
      onPress: () => navigation.getParent()?.navigate('Discover'),
    },
    {
      label: isTraditionalChinese ? '聊天' : 'Chat',
      subtitle: isTraditionalChinese ? '提出適合新手的投資問題' : 'Ask beginner-friendly investing questions',
      icon: 'chatbubble-ellipses-outline',
      onPress: () => navigation.getParent()?.navigate('Chat'),
    },
  ];

  const privacyActions: QuickAction[] = [
    {
      label: isTraditionalChinese ? '私隱政策' : 'Privacy Policy',
      subtitle: isTraditionalChinese
        ? '查看 APinvest 如何處理你的資料。'
        : 'View how APinvest handles your data.',
      icon: 'document-text-outline',
      onPress: openPrivacyPolicy,
    },
    {
      label: isTraditionalChinese ? '要求刪除帳戶' : 'Request Account Deletion',
      subtitle: isTraditionalChinese
        ? '要求刪除你的帳戶和已儲存資料。'
        : 'Request deletion of your account and saved data.',
      icon: 'mail-outline',
      onPress: requestAccountDeletion,
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: tabBarClearance + 24,
        },
      ]}
      scrollIndicatorInsets={{ bottom: tabBarClearance }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <Text style={[styles.eyebrow, { color: accentColorHex }]}>APinvest</Text>
        <Text style={[styles.screenTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '個人資料' : 'Profile'}
        </Text>
        <Text style={[styles.screenSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '在同一頁查看帳戶資料、快速連結和應用資訊。'
            : 'Your account details, quick links, and app info in one place.'}
        </Text>
      </View>

      <SectionCard
        theme={theme}
        title={isTraditionalChinese ? '帳戶' : 'Account'}
        subtitle={
          isTraditionalChinese
            ? '快速查看你的 APinvest 帳戶資料。'
            : 'Your APinvest account at a glance.'
        }
      >
        <View style={styles.accountBlock}>
          <Text style={[styles.accountName, { color: theme.text }]}>{displayName}</Text>
          <Text style={[styles.accountMeta, { color: theme.subtext }]}>
            {isTraditionalChinese ? `會員自 ${createdDate}` : `Member since ${createdDate}`}
          </Text>
        </View>

        <View style={[styles.infoRow, { borderTopColor: theme.border }]}>
          <Text style={[styles.infoLabel, { color: theme.subtext }]}>
            {isTraditionalChinese ? '用戶 ID' : 'User ID'}
          </Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>{formatUserId(user?.id)}</Text>
        </View>

        <View style={[styles.infoRow, { borderTopColor: theme.border }]}>
          <Text style={[styles.infoLabel, { color: theme.subtext }]}>
            {isTraditionalChinese ? '建立日期' : 'Created'}
          </Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>{createdDate}</Text>
        </View>
      </SectionCard>

      <SectionCard
        theme={theme}
        title={isTraditionalChinese ? '快速操作' : 'Quick Actions'}
        subtitle={
          isTraditionalChinese
            ? '快速前往你最常用的 APinvest 功能。'
            : 'Jump to the parts of APinvest you use most.'
        }
      >
        {quickActions.map((item, index) => (
          <Pressable
            key={`${item.label}-${index}`}
            style={[
              styles.actionRow,
              {
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: theme.border,
              },
            ]}
            onPress={item.onPress}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: `${accentColorHex}18` }]}>
              <Ionicons name={item.icon} size={18} color={accentColorHex} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={[styles.actionLabel, { color: theme.text }]}>{item.label}</Text>
              <Text style={[styles.actionSubtitle, { color: theme.subtext }]}>
                {item.subtitle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
          </Pressable>
        ))}
      </SectionCard>

      <SectionCard theme={theme} title={isTraditionalChinese ? '設定' : 'Settings'}>
        <Pressable
          style={[styles.actionRow, styles.singleActionRow]}
          onPress={() => navigation.navigate('Settings')}
        >
          <View style={[styles.actionIconWrap, { backgroundColor: `${accentColorHex}18` }]}>
            <Ionicons name="settings-outline" size={18} color={accentColorHex} />
          </View>
          <View style={styles.actionCopy}>
              <Text style={[styles.actionLabel, { color: theme.text }]}>
                {isTraditionalChinese ? '應用設定' : 'App settings'}
              </Text>
              <Text style={[styles.actionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese
                  ? '調整主題、偏好設定和顯示選項。'
                  : 'Adjust theme, preferences, and display options.'}
              </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
        </Pressable>
      </SectionCard>

      <SectionCard theme={theme} title={isTraditionalChinese ? '私隱與帳戶' : 'Privacy & Account'}>
        {privacyActions.map((item, index) => (
          <Pressable
            key={`${item.label}-${index}`}
            style={[
              styles.actionRow,
              {
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: theme.border,
              },
            ]}
            onPress={item.onPress}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: `${accentColorHex}18` }]}>
              <Ionicons name={item.icon} size={18} color={accentColorHex} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={[styles.actionLabel, { color: theme.text }]}>{item.label}</Text>
              <Text style={[styles.actionSubtitle, { color: theme.subtext }]}>
                {item.subtitle}
              </Text>
            </View>
            <Ionicons name="open-outline" size={18} color={theme.subtext} />
          </Pressable>
        ))}
      </SectionCard>

      <SectionCard theme={theme} title={isTraditionalChinese ? '關於' : 'About'}>
        <Text style={[styles.aboutText, { color: theme.text }]}>
          {isTraditionalChinese
            ? 'APinvest 是一個為初學者而設的股票探索應用程式，幫助你更清楚理解股票、主題、板塊和市場走勢。'
            : 'APinvest is a beginner-friendly stock discovery app designed to help you understand stocks, themes, sectors, and market moves more clearly.'}
        </Text>
        <Text style={[styles.aboutNote, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '僅供教學用途。本應用程式不提供財務建議。'
            : 'Educational only. This app does not provide financial advice.'}
        </Text>
        <View style={[styles.infoRow, styles.aboutVersionRow, { borderTopColor: theme.border }]}>
          <Text style={[styles.infoLabel, { color: theme.subtext }]}>
            {isTraditionalChinese ? '版本' : 'Version'}
          </Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>version 3.6.2</Text>
        </View>
      </SectionCard>

      <View
        style={[
          styles.logoutSection,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.logoutTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '登出' : 'Logout'}
        </Text>
        <Text style={[styles.logoutSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '在這部裝置上登出你的 APinvest 帳戶。'
            : 'Sign out of your APinvest account on this device.'}
        </Text>
        <Pressable
          style={[styles.logoutButton, { backgroundColor: accentColorHex }]}
          onPress={signOut}
        >
          <Text style={styles.logoutButtonText}>{isTraditionalChinese ? '登出' : 'Logout'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 18,
  },
  headerBlock: {
    marginBottom: 18,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  screenTitle: {
    marginTop: 8,
    fontSize: 30,
    fontWeight: '800',
  },
  screenSubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
  },
  sectionCard: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  sectionSubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  accountBlock: {
    marginTop: 16,
  },
  accountName: {
    fontSize: 19,
    fontWeight: '800',
  },
  accountMeta: {
    marginTop: 6,
    fontSize: 14,
  },
  infoRow: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  singleActionRow: {
    paddingBottom: 2,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCopy: {
    flex: 1,
    minWidth: 0,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  actionSubtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  aboutText: {
    marginTop: 14,
    fontSize: 14,
    lineHeight: 21,
  },
  aboutNote: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 19,
  },
  aboutVersionRow: {
    marginTop: 14,
  },
  logoutSection: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    marginBottom: 8,
  },
  logoutTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  logoutSubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  logoutButton: {
    marginTop: 16,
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
