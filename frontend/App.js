import React from 'react';
import 'react-native-get-random-values';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet } from 'react-native';
import { AuthProvider, useAuth } from './AuthContext';
import { SocketContextProvider } from './SocketContext';
import Ionicons from 'react-native-vector-icons/Ionicons';

// Import screens with error handling
let LoginScreen, RegisterScreen, HomeScreen, ProfileScreen, MatchesScreen, ChatScreen, LikesScreen, SubscriptionScreen, PaymentScreen, ProfileDetailScreen, DiscoverySettingsScreen;

try {
  LoginScreen = require('./screens/LoginScreen').default;
  RegisterScreen = require('./screens/RegisterScreen').default;
  HomeScreen = require('./screens/HomeScreen').default;
  ProfileScreen = require('./screens/ProfileScreen').default;
  MatchesScreen = require('./screens/MatchesScreen').default;
  ChatScreen = require('./screens/ChatScreen').default;
  LikesScreen = require('./screens/LikesScreen').default;
  SubscriptionScreen = require('./screens/SubscriptionScreen').default;
  PaymentScreen = require('./screens/PaymentScreen').default;
  ProfileDetailScreen = require('./screens/ProfileDetailScreen').default;
  DiscoverySettingsScreen = require('./screens/DiscoverySettingsScreen').default;
} catch (error) {
  console.error('Error loading screens:', error);
}

const linking = {
  prefixes: ['https://vetora.vercel.app', 'https://vetora-brgh5yok5-talkcartservice-debus-projects.vercel.app', 'http://localhost:19006', 'vetora://'],
  config: {
    screens: {
      Login: 'auth/login',
      Register: 'auth/register',
      Main: {
        initialRouteName: 'Home',
        screens: {
          Home: 'home',
          Matches: 'matches',
          Chat: 'chat',
          Profile: 'profile',
        }
      },
      Subscription: 'subscription',
      Payment: 'payment',
      ProfileDetail: 'profile/:userId',
      DiscoverySettings: 'settings/discovery',
      ChatDetail: 'chat/:conversationId',
    },
  },
};

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App Error Boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Oops! Something went wrong</Text>
          <Text style={styles.errorMessage}>{this.state.error?.toString()}</Text>
          <Text style={styles.errorHint}>Check console logs for details</Text>
        </View>
      );
    }

    return this.props.children;
  }
}

function HomeTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Matches') {
            iconName = focused ? 'heart' : 'heart-outline';
          } else if (route.name === 'Chat') {
            iconName = focused ? 'chatbubble' : 'chatbubble-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          // You can return any component that you like
          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#ff6b9d',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <Tab.Screen name="Matches" component={MatchesScreen} options={{ headerShown: false }} />
      <Tab.Screen name="Chat" component={ChatScreen} options={{ headerShown: false }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ headerShown: false }} />
    </Tab.Navigator>
  );
}

function AppContent() {
  const { token, isLoading } = useAuth();

  React.useEffect(() => {
    console.log('[AppContent] Initialized - isLoading:', isLoading, 'token exists:', !!token);
  }, [token, isLoading]);

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer
      linking={linking}
      onReady={() => console.log('[Navigation] Container ready')}
      onStateChange={(state) => console.log('[Navigation] State changed')}
    >
      <Stack.Navigator screenOptions={{ animationEnabled: true }}>
        {token ? (
          <>
            <Stack.Screen 
              name="Main" 
              component={HomeTabs} 
              options={{ headerShown: false }} 
            />
            {SubscriptionScreen && (
              <Stack.Screen 
                name="Subscription" 
                component={SubscriptionScreen} 
                options={{ title: 'Subscription Plans' }} 
              />
            )}
            {PaymentScreen && (
              <Stack.Screen 
                name="Payment" 
                component={PaymentScreen} 
                options={{ title: 'Buy Roses' }} 
              />
            )}
            {ProfileDetailScreen && (
              <Stack.Screen 
                name="ProfileDetail" 
                component={ProfileDetailScreen} 
                options={{ headerShown: false }} 
              />
            )}
            {DiscoverySettingsScreen && (
              <Stack.Screen 
                name="DiscoverySettings" 
                component={DiscoverySettingsScreen} 
                options={{ headerShown: false, presentation: 'modal' }} 
              />
            )}
            {ChatScreen && (
              <Stack.Screen 
                name="ChatDetail" 
                component={ChatScreen} 
                options={({ route }) => ({ title: route.params?.receiverName || 'Chat' })} 
              />
            )}
          </>
        ) : (
          <>
            {LoginScreen && (
              <Stack.Screen 
                name="Login" 
                component={LoginScreen} 
                options={{ headerShown: false }} 
              />
            )}
            {RegisterScreen && (
              <Stack.Screen 
                name="Register" 
                component={RegisterScreen} 
                options={{ headerShown: false }} 
              />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function App() {
  console.log('[App] Starting application...');
  
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SocketContextProvider>
          <AppContent />
        </SocketContextProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 16,
    color: '#333',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fee',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#c33',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 14,
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorHint: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});

export default App;

 
