import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
  TouchableOpacity,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomInput, CustomButton } from '@components/common';
import { useLoginMutation } from '@api/authApi';
import { useDispatch } from 'react-redux';
import { setCredentials } from '@store/slices/authSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Toast from 'react-native-toast-message';
import { useTheme } from '@config/useTheme';

const AnimatedTypingText = ({ text, style }) => {
  const [displayText, setDisplayText] = useState('');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index < text.length) {
      const timeout = setTimeout(() => {
        setDisplayText(prev => prev + text[index]);
        setIndex(prev => prev + 1);
      }, 100);
      return () => clearTimeout(timeout);
    } else {
      // Loop the animation
      const resetTimeout = setTimeout(() => {
        setDisplayText('');
        setIndex(0);
      }, 3000);
      return () => clearTimeout(resetTimeout);
    }
  }, [index, text]);

  return <Text style={style}>{displayText}|</Text>;
};

const LoginScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const [login, { isLoading }] = useLoginMutation();

  // Selected Company Option: 'KKS_PORTAL' (sends company: 'KKS', DEFAULT) or 'KKS' (sends company: 'KDN')
  const [companyOption, setCompanyOption] = useState('KKS_PORTAL');

  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const [errors, setErrors] = useState({
    username: '',
    password: '',
  });

  const dynamicStyles = getStyles(theme);

  // Validate form
  const validateForm = () => {
    let isValid = true;

    if (!formData.username.trim()) {
      setErrors(prev => ({ ...prev, username: 'Username is required' }));
      isValid = false;
    }

    if (!formData.password.trim()) {
      setErrors(prev => ({ ...prev, password: 'Password is required' }));
      isValid = false;
    } else if (formData.password.length < 3) {
      setErrors(prev => ({
        ...prev,
        password: 'Password must be at least 3 characters',
      }));
      isValid = false;
    }

    return isValid;
  };

  // Handle login
  const handleLogin = async () => {
    Keyboard.dismiss();

    if (!validateForm()) {
      return;
    }

    // Determine target company code:
    // Option 1: 'KKS' -> company code 'KDN'
    // Option 2: 'KKS_PORTAL' -> company code 'KKS' (DEFAULT)
    const targetCompanyCode = companyOption === 'KKS' ? 'KDN' : 'KKS';

    try {
      const netState = await NetInfo.fetch();
      if (netState.isConnected && netState.isInternetReachable !== false) {
        try {
          const result = await login({
            username: formData.username,
            password: formData.password,
            company: targetCompanyCode,
          }).unwrap();

          if (result && result.user) {
            // Save user credentials for offline login verification
            await AsyncStorage.setItem(
              '@saved_user_credentials',
              JSON.stringify({
                username: formData.username.trim(),
                password: formData.password.trim(),
                user: result.user,
                companyCode: targetCompanyCode,
              }),
            );

            dispatch(
              setCredentials({
                user: result.user,
                company: result.user.company_user_code || targetCompanyCode,
              }),
            );
          }
        } catch (apiError) {
          console.log('Online Login failed, trying offline fallback:', apiError);
          await tryOfflineLogin(targetCompanyCode);
        }
      } else {
        await tryOfflineLogin(targetCompanyCode);
      }
    } catch (error) {
      console.log('Login error:', error);
    }
  };

  const tryOfflineLogin = async targetCompanyCode => {
    try {
      const savedStr = await AsyncStorage.getItem('@saved_user_credentials');
      if (savedStr) {
        const saved = JSON.parse(savedStr);
        if (
          saved.username &&
          saved.username.toLowerCase() === formData.username.trim().toLowerCase()
        ) {
          dispatch(
            setCredentials({
              user: saved.user,
              company: saved.companyCode || targetCompanyCode,
            }),
          );
          Toast.show({
            type: 'info',
            text1: 'Offline Mode',
            text2: 'Logged in using saved user credentials.',
          });
          return;
        }
      }
      Toast.show({
        type: 'error',
        text1: 'Offline Login Failed',
        text2: 'Please connect to internet to sign in for the first time.',
      });
    } catch (e) {
      console.log('Offline login error:', e);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <SafeAreaView style={dynamicStyles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={dynamicStyles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={dynamicStyles.scrollContent}
            keyboardShouldPersistTaps="handled"
            centerContent={true}
            showsVerticalScrollIndicator={false}
          >
            <View style={dynamicStyles.innerContainer}>
              {/* Header Section */}
              <View style={dynamicStyles.header}>
                <View style={dynamicStyles.logoContainer}>
                  <Text style={dynamicStyles.logoText}>KKS</Text>
                  <View
                    style={[
                      dynamicStyles.logoBar,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    dynamicStyles.subtitle,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Sign in to continue to your account
                </Text>
              </View>

              {/* Form Section */}
              <View style={dynamicStyles.formContainer}>
                {/* Company Selection Radio Buttons */}
                <View style={dynamicStyles.radioGroupContainer}>
                  <Text
                    style={[
                      dynamicStyles.radioGroupLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Select Portal :
                  </Text>
                  <View style={dynamicStyles.radioRow}>
                    {/* Option 1: KKS (Sends company: 'KDN') */}
                    <TouchableOpacity
                      style={[
                        dynamicStyles.radioButton,
                        {
                          borderColor:
                            companyOption === 'KKS'
                              ? theme.colors.primary
                              : theme.colors.border,
                          backgroundColor:
                            companyOption === 'KKS'
                              ? theme.colors.primary + '15'
                              : theme.colors.surface,
                        },
                      ]}
                      onPress={() => setCompanyOption('KKS')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          dynamicStyles.radioOuterCircle,
                          {
                            borderColor:
                              companyOption === 'KKS'
                                ? theme.colors.primary
                                : theme.colors.textSecondary,
                          },
                        ]}
                      >
                        {companyOption === 'KKS' && (
                          <View
                            style={[
                              dynamicStyles.radioInnerCircle,
                              { backgroundColor: theme.colors.primary },
                            ]}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          dynamicStyles.radioText,
                          {
                            color:
                              companyOption === 'KKS'
                                ? theme.colors.primary
                                : theme.colors.text,
                            fontWeight:
                              companyOption === 'KKS' ? '700' : '500',
                          },
                        ]}
                      >
                        KKS
                      </Text>
                    </TouchableOpacity>

                    {/* Option 2: KKS Portal (Sends company: 'KKS', DEFAULT) */}
                    <TouchableOpacity
                      style={[
                        dynamicStyles.radioButton,
                        {
                          borderColor:
                            companyOption === 'KKS_PORTAL'
                              ? theme.colors.primary
                              : theme.colors.border,
                          backgroundColor:
                            companyOption === 'KKS_PORTAL'
                              ? theme.colors.primary + '15'
                              : theme.colors.surface,
                        },
                      ]}
                      onPress={() => setCompanyOption('KKS_PORTAL')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          dynamicStyles.radioOuterCircle,
                          {
                            borderColor:
                              companyOption === 'KKS_PORTAL'
                                ? theme.colors.primary
                                : theme.colors.textSecondary,
                          },
                        ]}
                      >
                        {companyOption === 'KKS_PORTAL' && (
                          <View
                            style={[
                              dynamicStyles.radioInnerCircle,
                              { backgroundColor: theme.colors.primary },
                            ]}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          dynamicStyles.radioText,
                          {
                            color:
                              companyOption === 'KKS_PORTAL'
                                ? theme.colors.primary
                                : theme.colors.text,
                            fontWeight:
                              companyOption === 'KKS_PORTAL' ? '700' : '500',
                          },
                        ]}
                      >
                        KKS Portal
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <CustomInput
                  label="Username"
                  placeholder="Enter your username"
                  value={formData.username}
                  onChangeText={value => handleInputChange('username', value)}
                  error={errors.username}
                  leftIcon="person-outline"
                  keyboardType="default"
                  autoCapitalize="none"
                  returnKeyType="next"
                />

                <CustomInput
                  label="Password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChangeText={value => handleInputChange('password', value)}
                  error={errors.password}
                  leftIcon="lock-closed-outline"
                  secureTextEntry
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />

                <CustomButton
                  title="Sign In"
                  onPress={handleLogin}
                  loading={isLoading}
                  style={dynamicStyles.loginButton}
                  icon="arrow-forward-outline"
                  iconPosition="right"
                />
              </View>
            </View>

            {/* Footer Links */}
            <View style={dynamicStyles.footer}>
              <AnimatedTypingText
                text="Powered by DeSolutions"
                style={[
                  dynamicStyles.footerText,
                  { color: theme.colors.textSecondary },
                ]}
              />
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const getStyles = theme =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    innerContainer: {
      width: '100%',
      maxWidth: 400,
      alignSelf: 'center',
    },
    header: {
      alignItems: 'center',
      marginBottom: 30,
    },
    logoContainer: {
      marginBottom: 20,
      alignItems: 'center',
    },
    logoText: {
      fontSize: 36,
      fontWeight: '700',
      color: theme.colors.primary,
      letterSpacing: 1,
    },
    logoBar: {
      width: 40,
      height: 4,
      marginTop: 4,
      borderRadius: 2,
    },
    subtitle: {
      fontSize: 23,
      textAlign: 'center',
      fontFamily:
        Platform.OS === 'ios' ? 'DancingScript-Regular' : 'DancingScript',
    },
    formContainer: {
      width: '100%',
    },
    radioGroupContainer: {
      marginBottom: 16,
    },
    radioGroupLabel: {
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 8,
    },
    radioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    radioButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1.5,
      gap: 8,
    },
    radioOuterCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioInnerCircle: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    radioText: {
      fontSize: 14,
    },
    loginButton: {
      marginTop: 20,
    },
    footer: {
      marginTop: 30,
      paddingVertical: 20,
      alignItems: 'center',
    },
    footerText: {
      fontSize: 25,
      fontWeight: '600',
      letterSpacing: 0.5,
      fontFamily:
        Platform.OS === 'ios' ? 'DancingScript-Regular' : 'DancingScript',
    },
  });

export default LoginScreen;
