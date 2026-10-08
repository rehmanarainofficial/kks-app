import React, { useEffect } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { selectIsAuthenticated, restoreSession, selectCurrentUser } from '@store/slices/authSlice';
import Geolocation from 'react-native-geolocation-service';
import { useGetLiveTrackingMutation, useUpdateLiveTrackingMutation } from '@api/portalApi';
import { getDistance } from 'geolib';

import notifee, { AndroidImportance } from '@notifee/react-native';

const requestLocationPermission = async () => {
  try {
    if (Platform.OS === 'ios') {
      await Geolocation.requestAuthorization('always');
      return true;
    }

    if (Platform.OS === 'android') {
      // 1. Request Notification Permission for Android 13+ (API 33+)
      if (Platform.Version >= 33) {
        try {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          );
        } catch (notifErr) {
          console.log('Notification permission request error:', notifErr);
        }
      }

      // 2. Request Fine and Coarse location permissions
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      ]);

      const fineGranted =
        granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;

      // 3. Request Background Location for Android 10+ (API 29+)
      if (fineGranted && Platform.Version >= 29) {
        try {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
          );
        } catch (bgErr) {
          console.log('Android BG Location Permission error:', bgErr);
        }
      }

      return fineGranted;
    }
  } catch (err) {
    console.log('Error requesting location permission:', err);
    return false;
  }
};

import LoginScreen from '@screens/auth/LoginScreen';
import MainScreen from '@screens/MainScreen';
import DashboardScreen from '@screens/dashboard/DashboardScreen';
import ApprovalsScreen from '@screens/approvals/ApprovalsScreen';
import SalesScreen from '@screens/sales/SalesScreen';
import PurchaseScreen from '@screens/purchase/PurchaseScreen';
import InventoryScreen from '@screens/inventory/InventoryScreen';
import HCMScreen from '@screens/hcm/HCMScreen';
import ManufacturingScreen from '@screens/manufacturing/ManufacturingScreen';
import SalesGenerateOrderScreen from '@screens/crm/SalesGenerateOrderScreen';
import SaleManagementScreen from '@screens/crm/SaleManagementScreen';
import SalesOrderStatusScreen from '@screens/crm/SalesOrderStatusScreen';
import SalesAddCustomerScreen from '@screens/crm/SalesAddCustomerScreen';
import SalesOrderFormScreen from '@screens/crm/SalesOrderFormScreen';
import SaleTaskScreen from '@screens/crm/SaleTaskScreen';
import CustomerBalanceScreen from '@screens/crm/CustomerBalanceScreen';
import FinanceScreen from '@screens/finance/FinanceScreen';
import AccountDetailScreen from '@screens/dashboard/AccountDetailScreen';
import LedgerScreen from '@components/ledger/LedgerScreen';
import FinancialDetailScreen from '@screens/dashboard/FinancialDetailScreen';
import InventoryValuationScreen from '@screens/dashboard/InventoryValuationScreen';
import ReportingScreen from '@screens/reporting/ReportingScreen';
import ReportPersonSelectScreen from '@screens/reporting/ReportPersonSelectScreen';
import VoidTransactionsScreen from '@screens/voidTransactions/VoidTransactionsScreen';
import VoidTransactionDetailScreen from '@screens/voidTransactions/VoidTransactionDetailScreen';
import TrailBalanceReportScreen from '@screens/reporting/TrailBalanceReportScreen';
import BalanceSheetReportScreen from '@screens/reporting/BalanceSheetReportScreen';
import AttendanceScreen from '@screens/hcm/AttendanceScreen';
import ExpenseClaimInquiryScreen from '@screens/hcm/ExpenseClaimInquiryScreen';
import ExpenseClaimScreen from '@screens/hcm/ExpenseClaimScreen';
import TrackingScreen from '@screens/crm/TrackingScreen';
import LiveTrackingMapScreen from '@screens/crm/LiveTrackingMapScreen';
import { LoadingSpinner, CustomHeader } from '@components/common';

const Stack = createNativeStackNavigator();

const getAddressFromCoords = async (lat, lon) => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
      {
        headers: {
          'User-Agent': 'Desolution-App/1.0',
        },
        signal: controller.signal,
      },
    );
    clearTimeout(timeoutId);

    const text = await response.text();
    if (text && text.trim().startsWith('{')) {
      const data = JSON.parse(text);
      return data.display_name || 'Unknown Location';
    }
    return 'Unknown Location';
  } catch (error) {
    return 'Unknown Location';
  }
};

const AppNavigator = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const user = useSelector(selectCurrentUser);
  const [isLoading, setIsLoading] = React.useState(true);
  const [getLiveTracking] = useGetLiveTrackingMutation();
  const [updateLiveTracking] = useUpdateLiveTrackingMutation();

  // Background Live Location Posting Loop
  useEffect(() => {
    let watchId = null;
    let fallbackIntervalId = null;
    let fetchSelfIntervalId = null;
    let selfId = null;
    let selfEmpCode = null;
    let lastCoords = null;
    let lastAddress = 'Unknown Location';
    let isProcessing = false;
    let lastPostTime = 0;

    if (!isAuthenticated || !user) {
      return;
    }

    // Request location permission on startup
    const initTracking = async () => {
      await requestLocationPermission();
      checkAndStartTracking();
    };

    const checkAndStartTracking = async () => {
      if (watchId !== null || fallbackIntervalId !== null) return;

      const userEmpCode = user.emp_code || user.user_id || user.id || '';
      if (!userEmpCode) return;

      try {
        const todayStr = new Date().toISOString().split('T')[0];

        const res = await getLiveTracking({
          emp_code: '',
          date: todayStr,
        }).unwrap();

        if (res && res.status === 'true' && Array.isArray(res.data)) {
          const selfRecord = res.data.find(
            emp =>
              String(emp.EmployeeCode) === String(user.emp_code) ||
              String(emp.EmployeeCode) === String(user.user_id) ||
              String(emp.EmployeeCode) === String(user.id) ||
              String(emp.id) === String(user.id),
          );

          if (selfRecord) {
            selfId = selfRecord.id;
            selfEmpCode = selfRecord.EmployeeCode || userEmpCode;
          }
        }
      } catch (err) {
        console.log('[Live Tracking Background Fetch Self Error]', err);
      }

      selfEmpCode = selfEmpCode || userEmpCode;
      selfId = selfId || '';

      if (fetchSelfIntervalId) {
        clearInterval(fetchSelfIntervalId);
        fetchSelfIntervalId = null;
      }

      console.log('[Live Tracking Background Loop Started] Code:', selfEmpCode, 'ID:', selfId);

      // Start Android Foreground Notification safely
      if (Platform.OS === 'android') {
        try {
          await notifee.createChannel({
            id: 'kks_live_tracking_channel',
            name: 'KKS Live Tracking',
            importance: AndroidImportance.LOW,
          });

          await notifee.displayNotification({
            id: 'kks_live_tracking_notification',
            title: 'KKS Live Tracking Active',
            body: 'Real-time location is sharing in background',
            android: {
              channelId: 'kks_live_tracking_channel',
              asForegroundService: true,
              ongoing: true,
              autoCancel: false,
              color: '#0284c7',
              pressAction: {
                id: 'default',
              },
            },
          });
        } catch (notifErr) {
          console.log('[Foreground Service Notification Error]', notifErr);
        }
      }

      const locationOptions = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 4000,
        distanceFilter: 5,
        interval: 5000,
        fastestInterval: 3000,
        showsBackgroundLocationIndicator: true,
        allowsBackgroundLocationUpdates: true,
      };

      const postCurrentLocation = async (position) => {
        if (!position || !position.coords) return;
        const nowMs = Date.now();

        // Throttle to at most once every 4 seconds to prevent thread starvation
        if (isProcessing || (nowMs - lastPostTime < 3500)) {
          return;
        }

        isProcessing = true;
        lastPostTime = nowMs;

        try {
          const { latitude, longitude } = position.coords;
          const now = new Date();
          const dateStr = now.toISOString().split('T')[0];
          const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

          let addressName = lastAddress;
          let shouldFetchAddress = true;

          if (lastCoords) {
            try {
              const distance = getDistance(
                { latitude: lastCoords.latitude, longitude: lastCoords.longitude },
                { latitude, longitude },
              );
              if (distance < 20 && lastAddress !== 'Unknown Location') {
                shouldFetchAddress = false;
              }
            } catch (e) {}
          }

          if (shouldFetchAddress) {
            addressName = await getAddressFromCoords(latitude, longitude);
            lastAddress = addressName;
            lastCoords = { latitude, longitude };
          }

          const updateRes = await updateLiveTracking({
            id: selfId,
            EmployeeCode: selfEmpCode,
            code: selfEmpCode,
            emp_code: selfEmpCode,
            ActivityDate: dateStr,
            ActivityTime: timeStr,
            current_location: addressName,
            latitude: latitude.toString(),
            longitude: longitude.toString(),
          }).unwrap();

          if (updateRes && updateRes.id) {
            selfId = updateRes.id;
          }
        } catch (err) {
          console.log('[Live Tracking Background Update Error]', err);
        } finally {
          isProcessing = false;
        }
      };

      // Watch position continuously in background
      try {
        watchId = Geolocation.watchPosition(
          postCurrentLocation,
          error => {
            console.log('[Live Tracking Watch Error]', error);
          },
          locationOptions,
        );
      } catch (e) {
        console.log('[Live Tracking watchPosition Error]', e);
      }

      // Safe backup polling every 8 seconds
      fallbackIntervalId = setInterval(() => {
        if (!isProcessing) {
          Geolocation.getCurrentPosition(
            postCurrentLocation,
            () => {},
            { enableHighAccuracy: true, timeout: 6000, maximumAge: 4000 },
          );
        }
      }, 8000);
    };

    // Check immediately, and then every 30 seconds until we find ourselves
    initTracking();
    fetchSelfIntervalId = setInterval(checkAndStartTracking, 30000);

    return () => {
      if (fetchSelfIntervalId) {
        clearInterval(fetchSelfIntervalId);
      }
      if (fallbackIntervalId) {
        clearInterval(fallbackIntervalId);
      }
      if (watchId !== null) {
        try {
          Geolocation.clearWatch(watchId);
        } catch (e) {}
      }
      if (Platform.OS === 'android') {
        try {
          notifee.stopForegroundService();
        } catch (e) {}
      }
    };
  }, [isAuthenticated, user, getLiveTracking, updateLiveTracking]);

  // Restore session on app start
  useEffect(() => {
    const restoreUserSession = async () => {
      try {
        const userJson = await AsyncStorage.getItem('user');
        const company = await AsyncStorage.getItem('company');

        if (userJson) {
          const user = JSON.parse(userJson);
          dispatch(restoreSession({ user, company }));
        }
      } catch (error) {
        console.log('Error restoring session:', error);
      } finally {
        setIsLoading(false);
      }
    };

    restoreUserSession();
  }, [dispatch]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          header: props => <CustomHeader {...props} />,
          animation: 'slide_from_right',
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="MainScreen"
              component={MainScreen}
              options={{ headerShown: false }}
            />

            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen name="AccountDetail" component={AccountDetailScreen} />
            <Stack.Screen name="Ledger" component={LedgerScreen} />
            <Stack.Screen
              name="FinancialDetail"
              component={FinancialDetailScreen}
            />
            <Stack.Screen
              name="InventoryValuation"
              component={InventoryValuationScreen}
            />
            <Stack.Screen name="Approvals" component={ApprovalsScreen} />
            <Stack.Screen name="Reporting" component={ReportingScreen} />
            <Stack.Screen
              name="ReportPersonSelect"
              component={ReportPersonSelectScreen}
            />
            <Stack.Screen
              name="VoidTransactions"
              component={VoidTransactionsScreen}
            />
            <Stack.Screen
              name="VoidTransactionDetail"
              component={VoidTransactionDetailScreen}
            />
            <Stack.Screen
              name="TrailBalanceReport"
              component={TrailBalanceReportScreen}
            />
            <Stack.Screen
              name="BalanceSheetReport"
              component={BalanceSheetReportScreen}
              options={{ title: 'Balance Sheet' }}
            />
            <Stack.Screen name="Sales" component={SalesScreen} />
            <Stack.Screen name="Purchase" component={PurchaseScreen} />
            <Stack.Screen name="Inventory" component={InventoryScreen} />
            <Stack.Screen name="HCM" component={HCMScreen} />
            <Stack.Screen
              name="Manufacturing"
              component={ManufacturingScreen}
            />
            <Stack.Screen
              name="SalesGenerateOrderScreen"
              component={SalesGenerateOrderScreen}
              options={{ title: 'Sale Generate Order' }}
            />
            <Stack.Screen
              name="SaleManagement"
              component={SaleManagementScreen}
            />
            <Stack.Screen
              name="SaleTask"
              component={SaleTaskScreen}
              options={{ title: 'Task Today' }}
            />
            <Stack.Screen
              name="CustomerBalanceScreen"
              component={CustomerBalanceScreen}
              options={{ title: 'Customer Balance' }}
            />
            <Stack.Screen name="Finance" component={FinanceScreen} />
            {/* Placeholder screens for module quick actions */}
            <Stack.Screen
              name="SalesGenerateOrder"
              component={
                require('@screens/crm/SalesGenerateOrderScreen').default
              }
              options={{ title: 'Generate Order' }}
            />
            <Stack.Screen
              name="SalesAddCustomer"
              component={SalesAddCustomerScreen}
              options={{ title: 'Add Customer' }}
            />
            <Stack.Screen
              name="SalesOrderForm"
              component={SalesOrderFormScreen}
              options={{ title: 'Take Order' }}
            />
            <Stack.Screen name="SalesDelivery" component={FinanceScreen} />
            <Stack.Screen
              name="SalesTrackOrderStatus"
              component={SalesOrderStatusScreen}
              options={{ title: 'Order Status Dashboard' }}
            />
            <Stack.Screen name="SalesReceivable" component={FinanceScreen} />
            <Stack.Screen name="SalesCostCenter" component={FinanceScreen} />
            <Stack.Screen name="SalesTransactions" component={FinanceScreen} />

            <Stack.Screen
              name="PurchaseAddSupplier"
              component={FinanceScreen}
            />
            <Stack.Screen name="PurchaseGRNAgainPO" component={FinanceScreen} />
            <Stack.Screen name="PurchasePDCDetail" component={FinanceScreen} />
            <Stack.Screen
              name="PurchasePayableSummary"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="PurchaseTransactions"
              component={FinanceScreen}
            />

            <Stack.Screen name="InventoryAddItem" component={FinanceScreen} />
            <Stack.Screen
              name="InventorySearchItem"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="InventoryItemMovement"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="InventoryLocationTransfer"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="InventoryAdjustment"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="InventoryDatedStockSheet"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="InventoryTransactions"
              component={FinanceScreen}
            />

            <Stack.Screen
              name="HCMAttendance"
              component={AttendanceScreen}
              options={{ title: 'Attendance' }}
            />
            <Stack.Screen
              name="HCMExpenseClaim"
              component={ExpenseClaimInquiryScreen}
            />
            <Stack.Screen name="ExpenseClaim" component={ExpenseClaimScreen} />
            <Stack.Screen name="HCMDVRInquiry" component={FinanceScreen} />
            <Stack.Screen name="HCMLocalPurchase" component={FinanceScreen} />
            <Stack.Screen
              name="TrackingScreen"
              component={TrackingScreen}
              options={{ title: 'Live Tracking' }}
            />
            <Stack.Screen
              name="LiveTrackingMapScreen"
              component={LiveTrackingMapScreen}
              options={{ title: 'Live Tracking Map' }}
            />

            <Stack.Screen
              name="MfgElectricalJobCards"
              component={FinanceScreen}
            />
            <Stack.Screen
              name="MfgMechanicalJobCards"
              component={FinanceScreen}
            />
            <Stack.Screen name="MfgTransactions" component={FinanceScreen} />

            <Stack.Screen name="CRMViewLead" component={FinanceScreen} />
            <Stack.Screen name="CRMScheduleMeeting" component={FinanceScreen} />
            <Stack.Screen name="CRMLeadToOrder" component={FinanceScreen} />

            <Stack.Screen name="FinanceViewLedger" component={FinanceScreen} />
            <Stack.Screen
              name="FinanceTransactions"
              component={FinanceScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
