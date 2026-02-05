import React, { useState } from 'react';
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
  DatePickerIOS,
  Modal
} from 'react-native';
import api from '../utils/api';

const RegisterScreen = ({ navigation }) => {
  const [step, setStep] = useState(1);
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
  
  // Debug log step changes
  React.useEffect(() => {
    console.log('Step changed to:', step);
  }, [step]);

  const validateStep1 = () => {
    const newErrors = {};
    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (errors.email && errors.email === 'This email is already registered') newErrors.email = errors.email; // Preserve email availability error
    if (!formData.password) newErrors.password = 'Password is required';
    if (formData.password && formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Debounced email availability check
  const checkEmailAvailability = async (email) => {
    if (!email || !/\S+@\S+\.\S+/.test(email)) return;
    
    // Don't check if we're not on step 1
    if (step !== 1) return;
    
    setIsCheckingEmail(true);
    try {
      // Use login endpoint to check if email exists
      // 404 means email doesn't exist (good for registration)
      // 401 means email exists but wrong password (email taken)
      // 400 means invalid input (shouldn't happen with our validation)
      const response = await api.post('/login', {
        email: email,
        password: 'temp123456' // Using longer password to avoid validation issues
      });
      
      // If login succeeds, email exists
      if (response.status === 200) {
        setErrors(prev => ({ ...prev, email: 'This email is already registered' }));
      }
    } catch (error) {
      console.log('Email check result:', error.response?.status, error.response?.data);
      
      // Handle different error responses
      if (error.response?.status === 401) {
        // Invalid password means user exists
        setErrors(prev => ({ ...prev, email: 'This email is already registered' }));
      } else if (error.response?.status === 400) {
        // Bad request - likely validation error, ignore
        console.log('Email validation error (ignoring):', error.response.data);
      } else if (error.response?.status === 404) {
        // User not found - this is what we want for new registration
        // Clear any existing email errors
        setErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors.email === 'This email is already registered') {
            delete newErrors.email;
          }
          return newErrors;
        });
      }
      // Other errors (500, etc.) are ignored
    } finally {
      setIsCheckingEmail(false);
    }
  };

  // Debounce function
  const debounce = (func, delay) => {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func.apply(null, args), delay);
    };
  };

  const debouncedEmailCheck = debounce(checkEmailAvailability, 2000); // Increased to 2 seconds

  const validateStep2 = () => {
    const newErrors = {};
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

  const handleNext = () => {
    console.log('handleNext called, step:', step);
    
    if (step === 1) {
      console.log('Validating step 1');
      if (validateStep1()) {
        console.log('Step 1 validation passed, moving to step 2');
        setStep(2);
      } else {
        console.log('Step 1 validation failed');
        return; // Stay on step 1
      }
    } else if (step === 2) {
      console.log('Validating step 2');
      if (validateStep2()) {
        console.log('Step 2 validation passed, registering user');
        handleRegister();
      } else {
        console.log('Step 2 validation failed');
        return; // Stay on step 2
      }
    }
  };

  const handleRegister = async () => {
    // Safety check - should only be called on step 2
    if (step !== 2) {
      console.log('ERROR: handleRegister called on step', step, 'instead of step 2');
      Alert.alert('Registration Error', 'Registration can only be completed on the final step.');
      return;
    }
    
    // Additional check - don't register if email is already taken
    if (errors.email === 'This email is already registered') {
      Alert.alert('Email Already Registered', 'Please use a different email address or login with existing account.');
      setStep(1); // Go back to step 1 to change email
      return;
    }
    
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
        Alert.alert('Success', 'Registration successful! Please login with your credentials.', [
          { text: 'OK', onPress: () => navigation.navigate('Login') }
        ]);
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
        setStep(1); // Go back to step 1 to fix the email
      } else if (error.response?.status === 400) {
        Alert.alert('Invalid Input', error.response.data.error || 'Please check your information and try again.');
      } else if (error.response?.status === 429) {
        Alert.alert('Too Many Attempts', 'Too many registration attempts. Please try again later.');
      } else {
        Alert.alert('Registration Failed', error.response?.data?.error || 'Failed to register. Please try again.');
      }
    }
  };

  const renderStep1 = () => (
    <View style={styles.form}>
      <Text style={styles.stepTitle}>Create Account</Text>
      <Text style={styles.stepSubtitle}>Let's get started with your basic information</Text>
      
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
        onChangeText={(text) => {
          setFormData({...formData, email: text});
          // Clear previous email error when user starts typing
          if (errors.email && errors.email !== 'This email is already registered') {
            setErrors(prev => ({ ...prev, email: '' }));
          }
          // Check email availability after user stops typing (increased debounce time)
          // Only check if we're on step 1 and email format is valid
          if (step === 1 && /\S+@\S+\.\S+/.test(text)) {
            debouncedEmailCheck(text);
          }
        }}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
      {isCheckingEmail && <Text style={styles.helperText}>Checking email availability...</Text>}
      
      <TextInput
        style={[styles.input, errors.password && styles.inputError]}
        placeholder="Password"
        value={formData.password}
        onChangeText={(text) => setFormData({...formData, password: text})}
        secureTextEntry
      />
      {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.form}>
      <Text style={styles.stepTitle}>About You</Text>
      <Text style={styles.stepSubtitle}>Tell us more about yourself</Text>
      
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
        
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { width: `${(step / 2) * 100}%` }]} />
        </View>
        <Text style={styles.stepIndicator}>Step {step} of 2</Text>
        
        {step === 1 ? renderStep1() : renderStep2()}
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.buttonText}>
              {step === 1 ? 'Continue' : 'Create Account'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => step === 1 ? navigation.navigate('Login') : setStep(1)}
          >
            <Text style={styles.backButtonText}>
              {step === 1 ? 'Back to Login' : 'Previous'}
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
  progressContainer: {
    height: 4,
    backgroundColor: '#eee',
    borderRadius: 2,
    marginBottom: 10,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#ff6b9d',
    borderRadius: 2,
  },
  stepIndicator: {
    textAlign: 'center',
    marginBottom: 20,
    color: '#666',
    fontSize: 16,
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