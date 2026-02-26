import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ActivityIndicator
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import api from '../utils/api';
import { useAuth } from '../AuthContext';

const RegisterScreen = ({ navigation }) => {
  const { login } = useAuth();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    gender: '',
    dateOfBirth: '',
    location: '',
    datingPreferences: [],
    lookingFor: ''
  });

  const [errors, setErrors] = useState({});
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState('');
  const [emailCheckTimeout, setEmailCheckTimeout] = useState(null);
  
  // Component mount effect
  React.useEffect(() => {
    console.log('Register screen mounted');
    return () => {
      if (emailCheckTimeout) {
        clearTimeout(emailCheckTimeout);
      }
    };
  }, [emailCheckTimeout]);

  const validateAll = () => {
    const newErrors = {};
    // Validate account fields
    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (errors.email && errors.email === 'This email is already registered') newErrors.email = errors.email; // Preserve email availability error
    if (!formData.password) newErrors.password = 'Password is required';
    if (formData.password && formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    // Additional password strength validation
    if (formData.password && formData.password.length >= 6) {
      // Check for at least one uppercase, one lowercase, and one number
      const hasUpperCase = /[A-Z]/.test(formData.password);
      const hasLowerCase = /[a-z]/.test(formData.password);
      const hasNumber = /[0-9]/.test(formData.password);
      
      if (!(hasUpperCase && hasLowerCase && hasNumber)) {
        newErrors.password = 'Password must contain uppercase, lowercase, and number';
      }
    }
    
    // Update password strength indicator
    updatePasswordStrength(formData.password);
    
    // Validate profile fields
    if (!formData.gender) newErrors.gender = 'Gender is required';
    if (!formData.dateOfBirth) newErrors.dateOfBirth = 'Date of birth is required';
    if (formData.dateOfBirth && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(formData.dateOfBirth)) {
      newErrors.dateOfBirth = 'Invalid date format. Please enter as YYYY-MM-DD (e.g., 1990-05-15)';
    } else if (formData.dateOfBirth) {
      // If format is correct, check if it's a valid date and age
      const dateParts = formData.dateOfBirth.split('-');
      const year = parseInt(dateParts[0]);
      const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed
      const day = parseInt(dateParts[2]);
      
      const birthDate = new Date(year, month, day);
      const currentDate = new Date();
      
      // Check if it's a valid date
      if (birthDate.getFullYear() !== year || 
          birthDate.getMonth() !== month || 
          birthDate.getDate() !== day) {
        newErrors.dateOfBirth = 'Invalid date. Please enter a valid date.';
      } else {
        // Check if user is at least 18
        const ageDiff = currentDate.getFullYear() - birthDate.getFullYear();
        const monthDiff = currentDate.getMonth() - birthDate.getMonth();
        const dayDiff = currentDate.getDate() - birthDate.getDate();
        
        const age = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? ageDiff - 1 : ageDiff;
        
        if (age < 18) {
          newErrors.dateOfBirth = `You must be at least 18 years old. You are ${age} years old.`;
        }
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Email availability check with debouncing
  const checkEmailAvailability = async (email) => {
    // Validate email format first
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setIsCheckingEmail(false);
      return;
    }
    
    setIsCheckingEmail(true);
    try {
      const response = await api.post('/check-email', { email });
      
      if (!response.data.available) {
        setErrors(prev => ({ ...prev, email: 'This email is already registered' }));
      } else {
        // Clear any existing email errors
        setErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors.email === 'This email is already registered') {
            delete newErrors.email;
          }
          return newErrors;
        });
      }
    } catch (error) {
      console.log('Email check error:', error.response?.data || error.message);
      
      // For errors, clear the "already registered" error to not block registration
      setErrors(prev => {
        const newErrors = { ...prev };
        if (newErrors.email === 'This email is already registered') {
          delete newErrors.email;
        }
        return newErrors;
      });
    } finally {
      setIsCheckingEmail(false);
    }
  };

  // Debounced email check handler
  const handleEmailChange = (text) => {
    // Clear any previous timeout
    if (emailCheckTimeout) {
      clearTimeout(emailCheckTimeout);
    }
    
    setFormData({...formData, email: text});
    
    // Clear previous email error when user starts typing
    if (errors.email && errors.email !== 'This email is already registered') {
      setErrors(prev => ({ ...prev, email: '' }));
    }
    
    // Only check if email format looks valid
    if (/\S+@\S+\.\S+/.test(text)) {
      setIsCheckingEmail(true);
      // Set a new timeout for debounced check
      const newTimeout = setTimeout(() => {
        checkEmailAvailability(text);
      }, 2000);
      setEmailCheckTimeout(newTimeout);
    } else {
      setIsCheckingEmail(false);
    }
  };

  // Password strength indicator function
  const updatePasswordStrength = (password) => {
    if (!password) {
      setPasswordStrength('');
      return;
    }
    
    let strength = 0;
    let strengthText = '';
    
    // Length check
    if (password.length >= 6) strength++;
    if (password.length >= 10) strength++;
    
    // Character variety checks
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++; // Special characters
    
    // Determine strength level
    if (strength <= 2) {
      strengthText = 'Weak';
    } else if (strength <= 4) {
      strengthText = 'Medium';
    } else {
      strengthText = 'Strong';
    }
    
    setPasswordStrength(strengthText);
  };

  // Get color based on password strength
  const getStrengthColor = (strength) => {
    switch (strength) {
      case 'Weak':
        return { color: '#ff6b6b' };
      case 'Medium':
        return { color: '#f9ca24' };
      case 'Strong':
        return { color: '#2ecc71' };
      default:
        return { color: '#999' };
    }
  };



  const handleNext = () => {
    console.log('handleNext called');
    
    console.log('Validating all fields');
    if (validateAll()) {
      console.log('All validations passed, registering user');
      handleRegister();
    } else {
      console.log('Validation failed');
      return; // Stay on the form
    }
  };

  const handleRegister = async () => {
    // Additional check - don't register if email is already taken
    if (errors.email === 'This email is already registered') {
      Alert.alert('Email Already Registered', 'Please use a different email address or login with existing account.');
      return;
    }
    
    // Set loading state
    setIsLoading(true);
    
    try {
      const response = await api.post('/register', {
        ...formData,
        type: 'user',
        hometown: '',
        workPlace: '',
        jobTitle: '',
        imageUrls: [],
        prompts: []
      });

      if (response.data.token) {
        // Store token in auth context which will trigger navigation to Main/Home
        await login(response.data.token);
        // Don't show alert - let navigation change handle the transition
        // The token change will automatically update the navigation stack to authenticated state
      }
    } catch (error) {
      console.log('Registration error:', error.response?.data || error.message);
      
      // Handle specific error cases
      if (error.response?.status === 409) {
        Alert.alert(
          'Account Exists', 
          `An account with email ${formData.email} already exists. Please login instead.`, 
          [
            { text: 'Go to Login', onPress: () => navigation.navigate('Login') },
            { text: 'Cancel', style: 'cancel' }
          ]
        );
        // Also update the form to show the email error
        setErrors(prev => ({ ...prev, email: 'This email is already registered' }));
      } else if (error.response?.status === 400) {
        Alert.alert('Invalid Input', error.response.data.error || 'Please check your information and try again.');
      } else if (error.response?.status === 429) {
        Alert.alert('Too Many Attempts', 'Too many registration attempts. Please try again later.');
      } else {
        Alert.alert('Registration Failed', error.response?.data?.error || 'Failed to register. Please try again.');
      }
    } finally {
      // Reset loading state
      setIsLoading(false);
    }
  };

  const renderAllFields = () => (
    <View style={styles.form}>
      <Text style={styles.stepTitle}>Create Your Account</Text>
      <Text style={styles.stepSubtitle}>Complete your profile to get started</Text>
      
      <TextInput
        style={[styles.input, errors.firstName && styles.inputError]}
        placeholder="First Name"
        value={formData.firstName}
        onChangeText={(text) => setFormData({...formData, firstName: text})}
      />
      {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
      
      <TextInput
        style={[styles.input, errors.lastName && styles.inputError]}
        placeholder="Last Name"
        value={formData.lastName}
        onChangeText={(text) => setFormData({...formData, lastName: text})}
      />
      {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
      
      <TextInput
        style={[styles.input, errors.email && styles.inputError]}
        placeholder="Email"
        value={formData.email}
        onChangeText={handleEmailChange}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
      {isCheckingEmail && <Text style={styles.helperText}>Checking email availability...</Text>}
      
      <TextInput
        style={[styles.input, errors.password && styles.inputError]}
        placeholder="Password"
        value={formData.password}
        onChangeText={(text) => {
          setFormData({...formData, password: text});
          updatePasswordStrength(text);
        }}
        secureTextEntry
      />
      {errors.password ? (
        <Text style={styles.errorText}>{errors.password}</Text>
      ) : (
        passwordStrength ? (
          <Text style={[styles.helperText, getStrengthColor(passwordStrength)]}>Password strength: {passwordStrength}</Text>
        ) : null
      )}
      
      <View style={styles.genderContainer}>
        <Text style={styles.label}>Gender</Text>
        <View style={styles.genderOptions}>
          <TouchableOpacity 
            style={[styles.genderOption, formData.gender === 'male' && styles.selectedGender]}
            onPress={() => setFormData({...formData, gender: 'male'})}
          >
            <Text style={[styles.genderText, formData.gender === 'male' && styles.selectedGenderText]}>Male</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.genderOption, formData.gender === 'female' && styles.selectedGender]}
            onPress={() => setFormData({...formData, gender: 'female'})}
          >
            <Text style={[styles.genderText, formData.gender === 'female' && styles.selectedGenderText]}>Female</Text>
          </TouchableOpacity>
        </View>
        {errors.gender && <Text style={styles.errorText}>{errors.gender}</Text>}
      </View>
      
      {Platform.OS === 'ios' ? (
        <View style={styles.datePickerContainer}>
          <Text style={styles.label}>Date of Birth</Text>
          <TouchableOpacity 
            style={[styles.input, errors.dateOfBirth && styles.inputError]}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={{color: formData.dateOfBirth ? '#333' : '#999'}}>
              {formData.dateOfBirth || "Select Date of Birth"}
            </Text>
          </TouchableOpacity>
          
          {showDatePicker && (
            <DatePickerIOS
              date={formData.dateOfBirth ? new Date(formData.dateOfBirth) : new Date()}
              onDateChange={(date) => {
                // Format date as YYYY-MM-DD
                const formattedDate = date.toISOString().split('T')[0];
                setFormData({...formData, dateOfBirth: formattedDate});
                setShowDatePicker(false);
              }}
              maximumDate={new Date(Date.now() - 18 * 365 * 24 * 60 * 60 * 1000)} // 18 years ago
              minimumDate={new Date(Date.now() - 100 * 365 * 24 * 60 * 60 * 1000)} // 100 years ago
            />
          )}
        </View>
      ) : (
        <TextInput
          style={[styles.input, errors.dateOfBirth && styles.inputError]}
          placeholder="Date of Birth (YYYY-MM-DD)"
          value={formData.dateOfBirth}
          onChangeText={(text) => {
            // Auto-format the input to YYYY-MM-DD
            let formattedText = text.replace(/[^0-9]/g, ''); // Remove non-digits
            
            if (formattedText.length > 4) {
              formattedText = formattedText.substring(0, 4) + '-' + formattedText.substring(4);
            }
            if (formattedText.length > 7) {
              formattedText = formattedText.substring(0, 7) + '-' + formattedText.substring(7, 9);
            }
            
            setFormData({...formData, dateOfBirth: formattedText});
          }}
          placeholderTextColor="#999"
          maxLength={10}
        />
      )}
      {errors.dateOfBirth && <Text style={styles.errorText}>{errors.dateOfBirth}</Text>}
      <Text style={styles.helperText}>Enter your birth date in YYYY-MM-DD format (e.g., 1990-05-15)</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Location (City)"
        value={formData.location}
        onChangeText={(text) => setFormData({...formData, location: text})}
      />
      
      <View style={styles.datingPreferencesContainer}>
        <Text style={styles.label}>Who are you interested in?</Text>
        <View style={styles.preferenceOptions}>
          <TouchableOpacity 
            style={[styles.preferenceOption, formData.datingPreferences.includes('male') && styles.selectedPreference]}
            onPress={() => {
              const prefs = formData.datingPreferences.includes('male') 
                ? formData.datingPreferences.filter(p => p !== 'male')
                : [...formData.datingPreferences, 'male'];
              setFormData({...formData, datingPreferences: prefs});
            }}
          >
            <Text style={[styles.preferenceText, formData.datingPreferences.includes('male') && styles.selectedPreferenceText]}>Men</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.preferenceOption, formData.datingPreferences.includes('female') && styles.selectedPreference]}
            onPress={() => {
              const prefs = formData.datingPreferences.includes('female') 
                ? formData.datingPreferences.filter(p => p !== 'female')
                : [...formData.datingPreferences, 'female'];
              setFormData({...formData, datingPreferences: prefs});
            }}
          >
            <Text style={[styles.preferenceText, formData.datingPreferences.includes('female') && styles.selectedPreferenceText]}>Women</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={styles.lookingForContainer}>
        <Text style={styles.label}>I'm looking for</Text>
        <View style={styles.lookingForOptions}>
          <TouchableOpacity 
            style={[styles.lookingForOption, formData.lookingFor === 'dating' && styles.selectedLookingFor]}
            onPress={() => setFormData({...formData, lookingFor: 'dating'})}
          >
            <Text style={[styles.lookingForText, formData.lookingFor === 'dating' && styles.selectedLookingForText]}>Dating</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.lookingForOption, formData.lookingFor === 'friendship' && styles.selectedLookingFor]}
            onPress={() => setFormData({...formData, lookingFor: 'friendship'})}
          >
            <Text style={[styles.lookingForText, formData.lookingFor === 'friendship' && styles.selectedLookingForText]}>Friendship</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      {Platform.OS === 'ios' ? (
        <View style={styles.datePickerContainer}>
          <Text style={styles.label}>Date of Birth</Text>
          <TouchableOpacity 
            style={[styles.input, errors.dateOfBirth && styles.inputError]}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={{color: formData.dateOfBirth ? '#333' : '#999'}}>
              {formData.dateOfBirth || "Select Date of Birth"}
            </Text>
          </TouchableOpacity>
          
          {showDatePicker && (
            <DatePickerIOS
              date={formData.dateOfBirth ? new Date(formData.dateOfBirth) : new Date()}
              onDateChange={(date) => {
                // Format date as YYYY-MM-DD
                const formattedDate = date.toISOString().split('T')[0];
                setFormData({...formData, dateOfBirth: formattedDate});
                setShowDatePicker(false);
              }}
              maximumDate={new Date(Date.now() - 18 * 365 * 24 * 60 * 60 * 1000)} // 18 years ago
              minimumDate={new Date(Date.now() - 100 * 365 * 24 * 60 * 60 * 1000)} // 100 years ago
            />
          )}
        </View>
      ) : (
        <TextInput
          style={[styles.input, errors.dateOfBirth && styles.inputError]}
          placeholder="Date of Birth (YYYY-MM-DD)"
          value={formData.dateOfBirth}
          onChangeText={(text) => {
            // Auto-format the input to YYYY-MM-DD
            let formattedText = text.replace(/[^0-9]/g, ''); // Remove non-digits
            
            if (formattedText.length > 4) {
              formattedText = formattedText.substring(0, 4) + '-' + formattedText.substring(4);
            }
            if (formattedText.length > 7) {
              formattedText = formattedText.substring(0, 7) + '-' + formattedText.substring(7, 9);
            }
            
            setFormData({...formData, dateOfBirth: formattedText});
          }}
          placeholderTextColor="#999"
          maxLength={10}
        />
      )}
      {errors.dateOfBirth && <Text style={styles.errorText}>{errors.dateOfBirth}</Text>}
      <Text style={styles.helperText}>Enter your birth date in YYYY-MM-DD format (e.g., 1990-05-15)</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Location (City)"
        value={formData.location}
        onChangeText={(text) => setFormData({...formData, location: text})}
      />
      
      <View style={styles.datingPreferencesContainer}>
        <Text style={styles.label}>Who are you interested in?</Text>
        <View style={styles.preferenceOptions}>
          <TouchableOpacity 
            style={[styles.preferenceOption, formData.datingPreferences.includes('male') && styles.selectedPreference]}
            onPress={() => {
              const prefs = formData.datingPreferences.includes('male') 
                ? formData.datingPreferences.filter(p => p !== 'male')
                : [...formData.datingPreferences, 'male'];
              setFormData({...formData, datingPreferences: prefs});
            }}
          >
            <Text style={[styles.preferenceText, formData.datingPreferences.includes('male') && styles.selectedPreferenceText]}>Men</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.preferenceOption, formData.datingPreferences.includes('female') && styles.selectedPreference]}
            onPress={() => {
              const prefs = formData.datingPreferences.includes('female') 
                ? formData.datingPreferences.filter(p => p !== 'female')
                : [...formData.datingPreferences, 'female'];
              setFormData({...formData, datingPreferences: prefs});
            }}
          >
            <Text style={[styles.preferenceText, formData.datingPreferences.includes('female') && styles.selectedPreferenceText]}>Women</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={styles.lookingForContainer}>
        <Text style={styles.label}>I'm looking for</Text>
        <View style={styles.lookingForOptions}>
          <TouchableOpacity 
            style={[styles.lookingForOption, formData.lookingFor === 'dating' && styles.selectedLookingFor]}
            onPress={() => setFormData({...formData, lookingFor: 'dating'})}
          >
            <Text style={[styles.lookingForText, formData.lookingFor === 'dating' && styles.selectedLookingForText]}>Dating</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.lookingForOption, formData.lookingFor === 'friendship' && styles.selectedLookingFor]}
            onPress={() => setFormData({...formData, lookingFor: 'friendship'})}
          >
            <Text style={[styles.lookingForText, formData.lookingFor === 'friendship' && styles.selectedLookingForText]}>Friendship</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.header}>
          <Text style={styles.title}>Zuri</Text>
          <Text style={styles.subtitle}>Find your perfect match</Text>
        </View>
        
        {renderAllFields()}
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={[styles.nextButton, isLoading && styles.disabledButton]} 
            onPress={handleNext}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>
                Create Account
              </Text>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.backButtonText}>
              Back to Login
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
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
  },

  stepTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  helperText: {
    fontSize: 12,
    color: '#999',
    marginBottom: 15,
    marginLeft: 5,
    fontStyle: 'italic',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
  },
  inputError: {
    borderColor: '#ff6b6b',
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 14,
    marginBottom: 15,
    marginLeft: 5,
  },
  genderContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  genderOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  genderOption: {
    flex: 0.48,
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  selectedGender: {
    borderColor: '#ff6b9d',
    backgroundColor: '#ff6b9d',
  },
  genderText: {
    color: '#666',
    fontSize: 16,
  },
  selectedGenderText: {
    color: 'white',
  },
  datingPreferencesContainer: {
    marginBottom: 20,
  },
  preferenceOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  preferenceOption: {
    flex: 0.48,
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  selectedPreference: {
    borderColor: '#ff6b9d',
    backgroundColor: '#ff6b9d',
  },
  preferenceText: {
    color: '#666',
    fontSize: 16,
  },
  selectedPreferenceText: {
    color: 'white',
  },
  lookingForContainer: {
    marginBottom: 20,
  },
  lookingForOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lookingForOption: {
    flex: 0.48,
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  selectedLookingFor: {
    borderColor: '#ff6b9d',
    backgroundColor: '#ff6b9d',
  },
  lookingForText: {
    color: '#666',
    fontSize: 16,
  },
  selectedLookingForText: {
    color: 'white',
  },
  datePickerContainer: {
    marginBottom: 20,
  },
  buttonContainer: {
    marginTop: 20,
  },
  nextButton: {
    backgroundColor: '#ff6b9d',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  disabledButton: {
    backgroundColor: '#cccccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  backButton: {
    alignItems: 'center',
  },
  backButtonText: {
    color: '#ff6b9d',
    fontSize: 16,
  },
});

export default RegisterScreen;