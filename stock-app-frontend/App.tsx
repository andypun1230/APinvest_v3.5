import React from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import HomeScreen from './src/screens/HomeScreen';
import SearchScreen from './src/screens/SearchScreen';
import DiscoverScreen from './src/screens/DiscoverScreen';
import ChatScreen from './src/screens/ChatScreen';
import WatchlistScreen from './src/screens/WatchlistScreen';
import StockDetailScreen from './src/screens/StockDetailScreen';
import ThemeDetailScreen from './src/screens/ThemeDetailScreen';
import SectorDetailScreen from './src/screens/SectorDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AuthScreen from './src/screens/AuthScreen';
import ProfileScreen from './src/screens/ProfileScreen';

import { SettingsProvider, useAppSettings } from './src/context/SettingsContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ChatProvider } from './src/context/ChatContext';

const Tab = createBottomTabNavigator();
const HomeStack = createStackNavigator();

function HomeStackScreen() {
  const { theme, t, isTraditionalChinese } = useAppSettings();

  return (
    <HomeStack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: theme.card,
        },
        headerTintColor: theme.text,
        headerTitleStyle: {
          color: theme.text,
          fontWeight: '700',
        },
        headerShadowVisible: false,
      }}
    >
      <HomeStack.Screen
        name="HomeMain"
        component={HomeScreen}
        options={{
          title: t ? t('home') : 'Home',
          headerShown: false,
        }}
      />
      <HomeStack.Screen
        name="StockDetail"
        component={StockDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.ticker || (isTraditionalChinese ? '股票詳情' : 'Stock Detail'),
        })}
      />
      <HomeStack.Screen
        name="ThemeDetail"
        component={ThemeDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.theme || (isTraditionalChinese ? '主題詳情' : 'Theme Detail'),
        })}
      />
      <HomeStack.Screen
        name="SectorDetail"
        component={SectorDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.sectorName || (isTraditionalChinese ? '板塊詳情' : 'Sector Detail'),
        })}
      />
      <HomeStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: t('settings') }}
      />
      <HomeStack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: t('profile') }}
      />
    </HomeStack.Navigator>
  );
}

function AppTabs() {
  const { theme, accentColorHex, settings, t } = useAppSettings();
  const insets = useSafeAreaInsets();

  const navTheme = settings.darkMode
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: theme.background,
          card: theme.card,
          text: theme.text,
          border: theme.border,
          primary: accentColorHex,
          notification: accentColorHex,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: theme.background,
          card: theme.card,
          text: theme.text,
          border: theme.border,
          primary: accentColorHex,
          notification: accentColorHex,
        },
      };

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarLabel:
            route.name === 'Home'
              ? t('home')
              : route.name === 'Search'
              ? t('search')
              : route.name === 'Discover'
              ? t('discover')
              : route.name === 'Chat'
              ? t('chat')
              : route.name === 'Watchlist'
              ? t('watchlist')
              : route.name,
          tabBarIcon: ({ color, size }) => {
            let iconName: any = 'ellipse';

            if (route.name === 'Home') iconName = 'home';
            else if (route.name === 'Search') iconName = 'search';
            else if (route.name === 'Discover') iconName = 'sparkles';
            else if (route.name === 'Chat') iconName = 'chatbubble';
            else if (route.name === 'Watchlist') iconName = 'bookmark';

            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: accentColorHex,
          tabBarInactiveTintColor: settings.darkMode ? '#94a3b8' : '#9ca3af',
          tabBarStyle: {
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: Math.max(insets.bottom, 10),
            height: 64,
            paddingBottom: 0,
            paddingTop: 6,
            borderWidth: 1.5,
            borderTopWidth: 1.5,
            borderBottomWidth: 1.5,
            borderLeftWidth: 1.5,
            borderRightWidth: 1.5,
            borderColor: `${accentColorHex}66`,
            borderTopColor: `${accentColorHex}66`,
            borderRadius: 24,
            elevation: 0,
            backgroundColor: theme.card,
            overflow: 'hidden',
            shadowColor: '#0f172a',
            shadowOpacity: settings.darkMode ? 0.32 : 0.14,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 10 },
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeStackScreen} />
        <Tab.Screen name="Search" component={SearchScreen} />
        <Tab.Screen name="Discover" component={DiscoverScreen} />
        <Tab.Screen name="Chat" component={ChatScreen} />
        <Tab.Screen name="Watchlist" component={WatchlistScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

function RootApp() {
  const { loading: authLoading, user } = useAuth();
  const { theme, settings, accentColorHex, loading: settingsLoading } = useAppSettings();

  const navTheme = settings.darkMode
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: theme.background,
          card: theme.card,
          text: theme.text,
          border: theme.border,
          primary: accentColorHex,
          notification: accentColorHex,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: theme.background,
          card: theme.card,
          text: theme.text,
          border: theme.border,
          primary: accentColorHex,
          notification: accentColorHex,
        },
      };

  if (authLoading || settingsLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" color={accentColorHex} />
      </View>
    );
  }

  if (!user) {
    return (
      <NavigationContainer theme={navTheme}>
        <AuthScreen />
      </NavigationContainer>
    );
  }

  return <AppTabs />;
}
export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SettingsProvider>
          <AuthProvider>
            <ChatProvider>
              <RootApp />
            </ChatProvider>
          </AuthProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
