import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Geolocation from 'react-native-geolocation-service';

import { useTheme } from '@config/useTheme';
import { ThemeDropdown, CustomAlertModal } from '@components/common';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '@store/slices/authSlice';
import { selectUserRole } from '@store/slices/authSlice';

const MainScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const [showMenu, setShowMenu] = useState(false);
  const userRole = useSelector(selectUserRole);
  const user = useSelector(state => state.auth.user);
  const [selectedMenuCompany, setSelectedMenuCompany] = useState(null);

  // Custom Alert Modal State for startup Location check
  const [locationModalVisible, setLocationModalVisible] = useState(false);

  // Role check: Only admin, ceo, md, root can toggle menu
  const allowedRoles = ['admin', 'ceo', 'md', 'root'];
  const isToggleAllowed = allowedRoles.includes(userRole?.toLowerCase());

  useEffect(() => {
    checkLocationPermissionOnStartup();
  }, []);

  const checkLocationPermissionOnStartup = async () => {
    try {
      if (Platform.OS === 'android') {
        const hasFineLocation = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (!hasFineLocation) {
          setLocationModalVisible(true);
        }
      } else if (Platform.OS === 'ios') {
        setLocationModalVisible(true);
      }
    } catch (error) {
      console.log('Error checking startup location permission:', error);
    }
  };

  const handleEnableLocation = async () => {
    setLocationModalVisible(false);
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ]);

        const fineGranted =
          granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED;

        if (fineGranted && Platform.Version >= 29) {
          try {
            await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
            );
          } catch (bgErr) {
            console.log('Android BG Location Permission error:', bgErr);
          }
        }
      } else if (Platform.OS === 'ios') {
        await Geolocation.requestAuthorization('always');
      }
    } catch (err) {
      console.log('Location permission request error:', err);
    }
  };

  // Main Action Cards - 4 Prominent Boxes
  const mainActions = [
    {
      id: 'new_order',
      title: 'NEW ORDER',
      icon: 'clipboard-outline',
      screen: 'SalesGenerateOrderScreen',
    },
    {
      id: 'order_status',
      title: 'ORDER STATUS',
      icon: 'document-text-outline',
      screen: 'SalesTrackOrderStatus',
    },
    {
      id: 'cust_balance',
      title: 'CUSTOMER BALANCE',
      icon: 'pie-chart-outline',
      screen: 'CustomerBalanceScreen',
    },
    {
      id: 'tracking',
      title: 'TRACKING',
      icon: 'location-outline',
      screen: 'TrackingScreen',
    },
  ];

  const handleLogout = () => {
    dispatch(logout());
  };

  const menuItems = [
    {
      id: 'Dashboard',
      name: 'Dashboard',
      icon: 'grid-outline',
      screen: 'Dashboard',
    },
    {
      id: 'Approvals',
      name: 'Approvals',
      icon: 'checkmark-circle-outline',
      screen: 'Approvals',
    },
    { id: 'Sales', name: 'Sales', icon: 'cart-outline', screen: 'Sales' },
    {
      id: 'Purchase',
      name: 'Purchase',
      icon: 'bag-handle-outline',
      screen: 'Purchase',
    },
    {
      id: 'Inventory',
      name: 'Inventory',
      icon: 'cube-outline',
      screen: 'Inventory',
    },
    { id: 'HCM', name: 'HCM', icon: 'people-outline', screen: 'HCM' },
    {
      id: 'Manufacturing',
      name: 'Manufacturing',
      icon: 'settings-outline',
      screen: 'Manufacturing',
    },
    { id: 'Finance', name: 'Finance', icon: 'cash-outline', screen: 'Finance' },
    {
      id: 'Reporting',
      name: 'Reporting',
      icon: 'bar-chart-outline',
      screen: 'Reporting',
    },
    {
      id: 'VoidTransactions',
      name: 'Reversal Transactions',
      icon: 'refresh-circle-outline',
      screen: 'VoidTransactions',
    },
    {
      id: 'Tracking',
      name: 'Tracking',
      icon: 'location-outline',
      screen: 'TrackingScreen',
    },
  ];

  const handleActionPress = item => {
    if (item.id === 'new_order') {
      navigation.navigate('SalesGenerateOrderScreen');
    } else if (item.id === 'cust_balance' || item.id === 'customer_balance') {
      navigation.navigate('CustomerBalanceScreen');
    } else if (item.id === 'order_status') {
      navigation.navigate('SalesTrackOrderStatus');
    } else if (item.id === 'tracking') {
      navigation.navigate('TrackingScreen');
    } else if (item.screen) {
      navigation.navigate(item.screen);
    }
  };

  const dynamicStyles = getStyles(theme);

  const todayDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const renderCard = (action) => (
    <TouchableOpacity
      key={action.id}
      style={dynamicStyles.gridItem}
      onPress={() => handleActionPress(action)}
      activeOpacity={0.7}
    >
      <View style={dynamicStyles.iconContainer}>
        <Icon name={action.icon} size={28} color={theme.colors.primary} />
      </View>
      <Text style={dynamicStyles.gridItemText}>
        {action.title || action.name}
      </Text>
    </TouchableOpacity>
  );

  const chunkArray = (arr, size) => {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  };

  return (
    <View style={dynamicStyles.container}>
      {/* Custom Header Section */}
      <View style={dynamicStyles.header}>
        <SafeAreaView style={dynamicStyles.headerContent} edges={['top']}>
          <View style={dynamicStyles.topBar}>
            <View
              style={[
                dynamicStyles.companyInfo,
                { flexDirection: 'row', alignItems: 'center' },
              ]}
            >
              {selectedMenuCompany && (
                <TouchableOpacity
                  onPress={() => setSelectedMenuCompany(null)}
                  style={{ marginRight: 10 }}
                >
                  <Icon name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              )}
              <Text style={dynamicStyles.companyName}>
                {selectedMenuCompany
                  ? selectedMenuCompany.length > 12
                    ? selectedMenuCompany.slice(0, 12) + '...'
                    : selectedMenuCompany
                  : 'KKS'}
              </Text>
            </View>
            <View style={dynamicStyles.headerActions}>
              {/* Notification Bell */}
              <TouchableOpacity style={dynamicStyles.iconBtn}>
                <Icon name="notifications-outline" size={24} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Theme Switcher */}
              <View style={dynamicStyles.themeIcon}>
                <ThemeDropdown />
              </View>

              {/* Menu Toggle Switch */}
              {isToggleAllowed && (
                <Switch
                  value={showMenu}
                  onValueChange={setShowMenu}
                  trackColor={{
                    false: 'rgba(255, 255, 255, 0.3)',
                    true: theme.colors.secondary || '#FFFFFF',
                  }}
                  thumbColor={showMenu ? '#FFFFFF' : '#f4f3f4'}
                  ios_backgroundColor="rgba(255, 255, 255, 0.2)"
                  style={{
                    marginLeft: 8,
                    transform:
                      Platform.OS === 'ios'
                        ? [{ scaleX: 0.8 }, { scaleY: 0.8 }]
                        : [{ scaleX: 0.9 }, { scaleY: 0.9 }],
                  }}
                />
              )}

              {/* Logout Button */}
              <TouchableOpacity
                onPress={handleLogout}
                style={[dynamicStyles.iconBtn, dynamicStyles.logoutBtn]}
              >
                <Icon name="log-out-outline" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={dynamicStyles.userInfoContainer}>
            <Text style={dynamicStyles.greeting}>
              Welcome back, {user?.name || user?.username || 'User'}
            </Text>
            <Text style={dynamicStyles.dateText}>{todayDate}</Text>
          </View>
        </SafeAreaView>
      </View>

      {/* Content Area */}
      <ScrollView
        contentContainerStyle={dynamicStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {showMenu ? (
          <>
            <Text style={dynamicStyles.sectionHeader}>ALL MODULES</Text>
            {chunkArray(menuItems, 2).map((row, rowIndex) => (
              <View key={rowIndex} style={dynamicStyles.gridRow}>
                {row.map(item => renderCard(item))}
              </View>
            ))}
          </>
        ) : (
          <>
            {/* ATTENDANCE SECTION (Full-width banner) */}
            <TouchableOpacity
              style={dynamicStyles.attendanceCard}
              onPress={() => navigation.navigate('HCMAttendance')}
              activeOpacity={0.7}
            >
              <View style={dynamicStyles.attendanceIconContainer}>
                <Icon
                  name="calendar-number"
                  size={26}
                  color={theme.colors.success}
                />
              </View>
              <View style={dynamicStyles.attendanceTextContainer}>
                <Text style={dynamicStyles.attendanceTitle}>
                  Mark Attendance
                </Text>
                <Text style={dynamicStyles.attendanceSubtitle}>
                  Tap to check-in or out for the day
                </Text>
              </View>
              <Icon
                name="chevron-forward-outline"
                size={20}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>

            {/* QUICK ACTIONS SECTION (4 Prominent Boxes) */}
            <Text style={dynamicStyles.sectionHeader}>QUICK ACTIONS</Text>
            
            {/* Row 1: New Order & Order Status */}
            <View style={dynamicStyles.gridRow}>
              {renderCard(mainActions[0])}
              {renderCard(mainActions[1])}
            </View>

            {/* Row 2: Customer Balance & Tracking */}
            <View style={dynamicStyles.gridRow}>
              {renderCard(mainActions[2])}
              {renderCard(mainActions[3])}
            </View>
          </>
        )}
      </ScrollView>

      {/* Location Custom Alert Modal on Startup */}
      <CustomAlertModal
        visible={locationModalVisible}
        title="Location Access Required"
        message="This app collects location data to enable salesman tracking, attendance verification, and route optimization even when the app is closed or not in use."
        cancelText="Cancel"
        confirmText="Allow Access"
        onClose={() => setLocationModalVisible(false)}
        onConfirm={handleEnableLocation}
      />
    </View>
  );
};

const getStyles = theme =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      backgroundColor: theme.colors.primary,
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
    },
    headerContent: {
      paddingHorizontal: 20,
      paddingBottom: 24,
      paddingTop: Platform.OS === 'android' ? 12 : 0,
    },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    companyInfo: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    companyName: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    greeting: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
    dateText: {
      color: 'rgba(255, 255, 255, 0.7)',
      fontSize: 13,
      fontWeight: '500',
      marginTop: 4,
    },
    userInfoContainer: {
      marginTop: 20,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconBtn: {
      padding: 8,
      marginLeft: 4,
    },
    themeIcon: {
      width: 'auto',
      marginLeft: 4,
    },
    logoutBtn: {
      marginLeft: 8,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    attendanceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: 18,
      padding: 18,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
    },
    attendanceIconContainer: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: theme.colors.success + '18',
      justifyContent: 'center',
      alignItems: 'center',
    },
    attendanceTextContainer: {
      flex: 1,
      marginLeft: 16,
    },
    attendanceTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.colors.text,
    },
    attendanceSubtitle: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    sectionHeader: {
      fontSize: 13,
      fontWeight: '900',
      color: theme.colors.primary,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      marginBottom: 16,
      marginTop: 10,
    },
    gridRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    gridItem: {
      width: '48%',
      height: 120,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
      paddingVertical: 14,
      borderWidth: 1,
      borderColor: theme.colors.border,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
    },
    iconContainer: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: theme.colors.primary + '14',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 10,
    },
    gridItemText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.colors.text,
      textAlign: 'center',
      letterSpacing: 0.3,
      lineHeight: 16,
    },
  });

export default MainScreen;
