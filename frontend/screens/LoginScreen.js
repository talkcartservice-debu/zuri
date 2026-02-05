import React, { useState, useContext } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet,
  Alert
} from 'react-native';
import api from '../utils/api';
import { AuthContext } from '../AuthContext';

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useContext(AuthContext);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    // Prevent multiple simultaneous login attempts
    if (isLoading) {
      return;
    }

    setIsLoading(true);
    
    try {
      const response = await api.post('/login', {
        email,
        password
      });

      if (response.data.token) {
        // Store token using context and navigate to main app
        await login(response.data.token);
        navigation.navigate('Main');
      }
    } catch (error) {
      console.log('Login error:', error.response?.data || error.message);
      
      // Handle specific error cases
      if (error.response?.status === 429) {
        Alert.alert('Too Many Attempts', 'Too many login attempts. Please try again in a few minutes.');
      } else if (error.response?.status === 401) {
        Alert.alert('Invalid Credentials', 'Incorrect email or password. Please try again.');
      } else if (error.response?.status === 404) {
        Alert.alert('Account Not Found', 'No account found with this email. Please register first.');
      } else if (error.response?.status === 400) {
        Alert.alert('Invalid Input', error.response.data.error || 'Please check your email and password.');
      } else {
        Alert.alert('Login Failed', error.response?.data?.error || 'Unable to login. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = () => {
    // Navigate to registration screen
    navigation.navigate('Register');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Zuri</Text>
      <Text style={styles.subtitle}>Find your perfect match</Text>
      
      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
        
        <TouchableOpacity 
          style={[styles.loginButton, isLoading && styles.disabledButton]} 
          onPress={handleLogin}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>
            {isLoading ? 'Logging in...' : 'Login'}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.registerButton} onPress={handleRegister}>
          <Text style={styles.registerText}>Don't have an account? Register</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#ff6b9d',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 40,
  },
  form: {
    width: '100%',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    fontSize: 16,
  },
  loginButton: {
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  disabledButton: {
    backgroundColor: '#cccccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  registerButton: {
    alignItems: 'center',
  },
  registerText: {
    color: '#ff6b9d',
    fontSize: 16,
  },
});

export default LoginScreen;