import React, { useState, useCallback, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import BottomTabs from './src/navigation/BottomTabs';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import ChatScreen from './src/screens/ChatScreen';
import VenueDetailScreen from './src/screens/VenueDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import BadgeCaseScreen from './src/screens/BadgeCaseScreen';
import StoreScreen from './src/screens/StoreScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import api from './src/api';
import { colors } from './src/theme/tokens';

const Stack = createNativeStackNavigator();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text.primary as string,
  headerTitleStyle: { fontWeight: '600' as const, color: colors.text.primary as string },
  headerShadowVisible: false,
  headerBackTitleVisible: false,
};

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api.getCurrentUser().then((user) => {
      setIsAuthenticated(!!user);
      setIsLoading(false);
    }).catch(() => setIsLoading(false));
  }, []);

  const handleLogin = useCallback(async (username: string, password: string) => {
    await api.login(username, password);
    setIsAuthenticated(true);
  }, []);

  const handleRegister = useCallback(async (username: string, email: string, password: string) => {
    await api.register(username, email, password);
    setIsAuthenticated(true);
  }, []);

  const handleLogout = useCallback(async () => {
    await api.logout();
    setIsAuthenticated(false);
  }, []);

  if (isLoading) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
          <ActivityIndicator size="large" color={colors.neon.cyan} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        {isAuthenticated ? (
          <Stack.Navigator screenOptions={stackScreenOptions}>
            <Stack.Screen name="Main" options={{ headerShown: false }}>
              {() => <BottomTabs onLogout={handleLogout} />}
            </Stack.Screen>
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={{ title: 'Chat' }}
            />
            <Stack.Screen
              name="VenueDetail"
              component={VenueDetailScreen}
              options={{ title: 'Venue' }}
            />
            <Stack.Screen name="Settings" options={{ title: 'Settings' }}>
              {(props) => <SettingsScreen {...props} onLogout={handleLogout} />}
            </Stack.Screen>
            <Stack.Screen
              name="BadgeCase"
              component={BadgeCaseScreen}
              options={{ title: 'Badge Case' }}
            />
            <Stack.Screen
              name="Store"
              component={StoreScreen}
              options={{ title: 'Store' }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ title: 'Notifications' }}
            />
          </Stack.Navigator>
        ) : (
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login">
              {(props) => <LoginScreen {...props} onLogin={handleLogin} onNavigateRegister={() => props.navigation.navigate('Register')} />}
            </Stack.Screen>
            <Stack.Screen name="Register">
              {(props) => <RegisterScreen {...props} onRegister={handleRegister} onNavigateLogin={() => props.navigation.goBack()} />}
            </Stack.Screen>
          </Stack.Navigator>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
