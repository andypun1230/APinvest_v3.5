import React, { useEffect, useRef, useState } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  getFocusedRouteNameFromRoute,
} from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { ActivityIndicator, AppState, Platform, Pressable, StatusBar, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as NavigationBar from 'expo-navigation-bar';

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
import { API_BASE_URL } from './src/config';

import { SettingsProvider, useAppSettings } from './src/context/SettingsContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ChatProvider } from './src/context/ChatContext';

const Tab = createMaterialTopTabNavigator();
const HomeStack = createStackNavigator();
const STARTUP_SAFETY_TIMEOUT_MS = 6_000;

function useAndroidImmersiveMode() {
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    let hideTimeout: ReturnType<typeof setTimeout> | null = null;

    const hideSystemBars = () => {
      StatusBar.setHidden(true, 'fade');

      NavigationBar.setBehaviorAsync('overlay-swipe')
        .then(() => NavigationBar.setVisibilityAsync('hidden'))
        .catch(() => {
          console.warn('Unable to hide Android system navigation bar');
        });
    };

    const scheduleHideSystemBars = () => {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
      }

      hideTimeout = setTimeout(hideSystemBars, 250);
    };

    hideSystemBars();

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        scheduleHideSystemBars();
      }
    });

    const navigationBarSubscription = NavigationBar.addVisibilityListener(({ visibility }) => {
      if (visibility === 'visible') {
        scheduleHideSystemBars();
      }
    });

    return () => {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
      }

      appStateSubscription.remove();
      navigationBarSubscription.remove();
    };
  }, []);
}

function CustomBottomTabBar({
  state,
  descriptors,
  navigation,
}: {
  state: any;
  descriptors: any;
  navigation: any;
}) {
  const { theme, accentColorHex, settings, t } = useAppSettings();
  const insets = useSafeAreaInsets();
  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options || {};

  if (focusedOptions.tabBarStyle?.display === 'none') {
    return null;
  }

  const getLabel = (routeName: string) =>
    routeName === 'Home'
      ? t('home')
      : routeName === 'Search'
      ? t('search')
      : routeName === 'Discover'
      ? t('discover')
      : routeName === 'Chat'
      ? t('chat')
      : routeName === 'Watchlist'
      ? t('watchlist')
      : routeName;

  return (
    <View
      style={{
        paddingLeft: 16,
        paddingRight: 16,
        paddingTop: 2,
        paddingBottom: Math.max(insets.bottom, 10),
        backgroundColor: theme.background,
      }}
    >
      <View
        style={{
          height: 64,
          flexDirection: 'row',
          alignItems: 'stretch',
          paddingHorizontal: 6,
          paddingTop: 6,
          borderWidth: 1.5,
          borderColor: `${accentColorHex}66`,
          borderRadius: 24,
          backgroundColor: theme.card,
          overflow: 'hidden',
          shadowColor: '#0f172a',
          shadowOpacity: settings.darkMode ? 0.32 : 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
        }}
      >
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const activeColor = accentColorHex;
          const inactiveColor = settings.darkMode ? '#94a3b8' : '#9ca3af';
          const color = isFocused ? activeColor : inactiveColor;
          let iconName: any = 'ellipse';

          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Search') iconName = 'search';
          else if (route.name === 'Discover') iconName = 'sparkles';
          else if (route.name === 'Chat') iconName = 'chatbubble';
          else if (route.name === 'Watchlist') iconName = 'bookmark';

          const label = getLabel(route.name);

          return (
            <Pressable
              key={route.key}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              style={{
                flex: 1,
                marginHorizontal: 4,
                marginVertical: 6,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isFocused ? `${accentColorHex}18` : 'transparent',
              }}
            >
              <Ionicons name={iconName} size={24} color={color} />
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 12,
                  fontWeight: '700',
                  color,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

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
  const { theme, accentColorHex, settings } = useAppSettings();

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
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <NavigationContainer theme={navTheme}>
        <Tab.Navigator
          tabBar={(props) => <CustomBottomTabBar {...props} />}
          tabBarPosition="bottom"
          screenOptions={{
            lazy: true,
            swipeEnabled: true,
            animationEnabled: true,
          }}
        >
          <Tab.Screen
            name="Home"
            options={({ route }) => {
              const nestedRoute = getFocusedRouteNameFromRoute(route) ?? 'HomeMain';
              return {
                tabBarStyle: nestedRoute === 'HomeMain' ? undefined : { display: 'none' },
              };
            }}
            component={HomeStackScreen}
          />
          <Tab.Screen name="Search" component={SearchScreen} />
          <Tab.Screen name="Discover" component={DiscoverScreen} />
          <Tab.Screen name="Chat" component={ChatScreen} />
          <Tab.Screen name="Watchlist" component={WatchlistScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </View>
  );
}

function RootApp() {
  const { loading: authLoading, user } = useAuth();
  const { theme, settings, accentColorHex, loading: settingsLoading, isTraditionalChinese } = useAppSettings();
  const lastWarmupUserIdRef = useRef<string | null>(null);
  const [startupGuardExpired, setStartupGuardExpired] = useState(false);

  useAndroidImmersiveMode();

  useEffect(() => {
    if (!user?.id) {
      lastWarmupUserIdRef.current = null;
      return;
    }

    if (lastWarmupUserIdRef.current === user.id) {
      return;
    }

    lastWarmupUserIdRef.current = user.id;

    // Cheap fire-and-forget warmup request to reduce first real API cold-start impact.
    fetch(`${API_BASE_URL}/api/health`).catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading && !settingsLoading) {
      setStartupGuardExpired(false);
      return;
    }

    const timeout = setTimeout(() => {
      console.warn('Startup restore exceeded safety timeout; rendering with safe defaults.');
      setStartupGuardExpired(true);
    }, STARTUP_SAFETY_TIMEOUT_MS);

    return () => clearTimeout(timeout);
  }, [authLoading, settingsLoading]);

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

  if ((authLoading || settingsLoading) && !startupGuardExpired) {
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
        <Text style={{ marginTop: 12, color: theme.text, fontSize: 14, fontWeight: '700' }}>
          {isTraditionalChinese ? '正在準備 APinvest...' : 'Preparing APinvest...'}
        </Text>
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
