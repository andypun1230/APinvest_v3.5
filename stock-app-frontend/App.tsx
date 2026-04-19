import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Pressable, ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import HomeScreen from './src/screens/HomeScreen';
import SearchScreen from './src/screens/SearchScreen';
import DiscoverScreen from './src/screens/DiscoverScreen';
import ChatScreen from './src/screens/ChatScreen';
import WatchlistScreen from './src/screens/WatchlistScreen';
import StockDetailScreen from './src/screens/StockDetailScreen';
import ThemeDetailScreen from './src/screens/ThemeDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AuthScreen from './src/screens/AuthScreen';
import ProfileScreen from './src/screens/ProfileScreen';

import { SettingsProvider, useAppSettings } from './src/context/SettingsContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';

const Tab = createBottomTabNavigator();
const HomeStack = createStackNavigator();

function HomeStackScreen() {
  const { theme, t } = useAppSettings();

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
        options={({ navigation }: any) => ({
          title: t ? t('home') : 'Home',
          headerShown: true,
          headerRight: () => (
            <Pressable
              onPress={() => navigation.navigate('Settings')}
              style={{ marginRight: 12 }}
            >
              <Ionicons name="settings-outline" size={22} color={theme.text} />
            </Pressable>
          ),
        })}
      />
      <HomeStack.Screen
        name="StockDetail"
        component={StockDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.ticker || 'Stock Detail',
        })}
      />
      <HomeStack.Screen
        name="ThemeDetail"
        component={ThemeDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.theme || 'Theme Detail',
        })}
      />
      <HomeStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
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
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color, size }) => {
            let iconName: any = 'ellipse';

            if (route.name === 'Home') iconName = 'home';
            else if (route.name === 'Search') iconName = 'search';
            else if (route.name === 'Discover') iconName = 'sparkles';
            else if (route.name === 'Chat') iconName = 'chatbubble';
            else if (route.name === 'Watchlist') iconName = 'bookmark';
            else if (route.name === 'Profile') iconName = 'person-circle';

            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: accentColorHex,
          tabBarInactiveTintColor: settings.darkMode ? '#94a3b8' : '#9ca3af',
          tabBarStyle: {
            height: 65,
            paddingBottom: 8,
            borderTopWidth: 0,
            elevation: 0,
            backgroundColor: theme.card,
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
        <Tab.Screen name="Profile" component={ProfileScreen} />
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
            <RootApp />
          </AuthProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}