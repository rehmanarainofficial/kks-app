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

const requestLocationPermission = async () => {
  try {
    if (Platform.OS === 'ios') {
      await Geolocation.requestAuthorization('always');
      return true;
    }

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
            {
              title: 'Background Location Permission',
              message:
                'KKS requires background location access to track location while driving or when screen is locked.',
              buttonPositive: 'OK',
            },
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
import CRMScreen from '@screens/crm/CRMScreen';
import CRMAddLeadScreen from '@screens/crm/CRMAddLeadScreen';
import CRMContactListScreen from '@screens/crm/CRMContactListScreen';
import CRMHospitalListScreen from '@screens/crm/CRMHospitalListScreen';
import CRMAddHospitalScreen from '@screens/crm/CRMAddHospitalScreen';
import CRMMonthlyExpenseScreen from '@screens/crm/CRMMonthlyExpenseScreen';
import CRMSampleRequestScreen from '@screens/crm/CRMSampleRequestScreen';
import CRMGiveawayRequestScreen from '@screens/crm/CRMGiveawayRequestScreen';
import CRMWorkshopRequestScreen from '@screens/crm/CRMWorkshopRequestScreen';
import CRMApprovalDashboard from '@screens/crm/CRMApprovalDashboard';
import CRMMonthlyExpenseApprovalScreen from '@screens/crm/CRMMonthlyExpenseApprovalScreen';
import CRMSampleApprovalScreen from '@screens/crm/CRMSampleApprovalScreen';
import CRMWorkshopApprovalScreen from '@screens/crm/CRMWorkshopApprovalScreen';
import CRMGiveawayApprovalScreen from '@screens/crm/CRMGiveawayApprovalScreen';
import SalesCRMScreen from '@screens/crm/SalesCRMScreen';
import SalesGenerateOrderScreen from '@screens/crm/SalesGenerateOrderScreen';
import SaleManagementScreen from '@screens/crm/SaleManagementScreen';
import SalesOrderStatusScreen from '@screens/crm/SalesOrderStatusScreen';
import SalesAddCustomerScreen from '@screens/crm/SalesAddCustomerScreen';
import SalesOrderFormScreen from '@screens/crm/SalesOrderFormScreen';
import SalesPaymentScreen from '@screens/crm/SalesPaymentScreen';
import SaleTaskScreen from '@screens/crm/SaleTaskScreen';
import SupplyInfoScreen from '@screens/crm/SupplyInfoScreen';
import CustomerBalanceScreen from '@screens/crm/CustomerBalanceScreen';
import CRMSalesVsTargetScreen from '@screens/crm/CRMSalesVsTargetScreen';
import FinanceScreen from '@screens/finance/FinanceScreen';
import AccountDetailScreen from '@screens/dashboard/AccountDetailScreen';
import LedgerScreen from '@components/ledger/LedgerScreen';
import CustomerAgingScreen from '@components/aging/CustomerAgingScreen';
import CustomerBalanceDetailsScreen from '@components/aging/CustomerBalanceDetailsScreen';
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
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
      {
        headers: {
          'User-Agent': 'Desolution-App',
        },
      },
    );
    const data = await response.json();
    return data.display_name || 'Unknown Location';
  } catch (error) {
    console.log('Error reverse geocoding:', error);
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
    let intervalId = null;
    let fetchSelfIntervalId = null;
    let selfId = null;
    let selfEmpCode = null;
    let lastCoords = null;
    let lastAddress = 'Unknown Location';

    if (!isAuthenticated || !user) {
      return;
    }

    // Request location permission on startup
    const initTracking = async () => {
      await requestLocationPermission();
      checkAndStartTracking();
    };

    const checkAndStartTracking = async () => {
      if (intervalId) return;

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

      const locationOptions = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
        distanceFilter: 0,
        interval: 5000,
        fastestInterval: 3000,
        showsBackgroundLocationIndicator: true,
        allowsBackgroundLocationUpdates: true,
      };

      const postCurrentLocation = async (position) => {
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
            if (distance < 15 && lastAddress !== 'Unknown Location') {
              shouldFetchAddress = false;
            }
          } catch (e) {
            console.log('Error calculating distance:', e);
          }
        }

        if (shouldFetchAddress) {
          addressName = await getAddressFromCoords(latitude, longitude);
          lastAddress = addressName;
          lastCoords = { latitude, longitude };
        }

        try {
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
        }
      };

      // Watch position continuously in background
      try {
        Geolocation.watchPosition(
          postCurrentLocation,
          error => console.log('[Live Tracking Watch Error]', error),
          locationOptions,
        );
      } catch (e) {
        console.log('[Live Tracking watchPosition Error]', e);
      }

      // Backup interval every 5 seconds
      intervalId = setInterval(() => {
        Geolocation.getCurrentPosition(
          postCurrentLocation,
          error => {
            console.log('[Live Tracking Background Geolocation Error]', error);
          },
          locationOptions,
        );
      }, 5000);
    };

    // Check immediately, and then every 30 seconds until we find ourselves
    initTracking();
    fetchSelfIntervalId = setInterval(checkAndStartTracking, 30000);

    return () => {
      if (fetchSelfIntervalId) {
        clearInterval(fetchSelfIntervalId);
      }
      if (intervalId) {
        clearInterval(intervalId);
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
            <Stack.Screen
              name="AccountDetail"
              component={AccountDetailScreen}
            />
            <Stack.Screen name="Ledger" component={LedgerScreen} />
            <Stack.Screen
              name="CustomerAging"
              component={CustomerAgingScreen}
            />
            <Stack.Screen
              name="CustomerBalanceDetails"
              component={CustomerBalanceDetailsScreen}
            />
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
            <Stack.Screen name="CRM" component={CRMScreen} />
            <Stack.Screen name="SalesCRM" component={SalesCRMScreen} />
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
              name="SupplyInfoScreen"
              component={SupplyInfoScreen}
              options={{ title: 'Supply Information' }}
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
            <Stack.Screen
              name="SalesPayment"
              component={SalesPaymentScreen}
              options={{ title: 'Payment' }}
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

            <Stack.Screen name="HCMAttendance" component={AttendanceScreen} />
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

            <Stack.Screen
              name="CRMContactList"
              component={CRMContactListScreen}
            />
            <Stack.Screen name="CRMAddLead" component={CRMAddLeadScreen} />
            <Stack.Screen
              name="CRMHospitalList"
              component={CRMHospitalListScreen}
            />
            <Stack.Screen
              name="CRMAddHospital"
              component={CRMAddHospitalScreen}
            />
            <Stack.Screen
              name="CRMSalesVsTarget"
              component={CRMSalesVsTargetScreen}
              options={{ title: 'Sales vs Target' }}
            />
            <Stack.Screen
              name="CRMMonthlyExpense"
              component={CRMMonthlyExpenseScreen}
            />
            <Stack.Screen
              name="CRMSampleRequest"
              component={CRMSampleRequestScreen}
            />
            <Stack.Screen
              name="CRMGiveawayRequest"
              component={CRMGiveawayRequestScreen}
            />
            <Stack.Screen
              name="CRMWorkshopRequest"
              component={CRMWorkshopRequestScreen}
            />
            <Stack.Screen
              name="CRMApprovalDashboard"
              component={CRMApprovalDashboard}
              options={{ title: 'Approval Dashboard' }}
            />
            <Stack.Screen
              name="CRMMonthlyExpenseApproval"
              component={CRMMonthlyExpenseApprovalScreen}
              options={{ title: 'Expense Approval' }}
            />
            <Stack.Screen
              name="CRMSampleApproval"
              component={CRMSampleApprovalScreen}
              options={{ title: 'Samples Approval' }}
            />
            <Stack.Screen
              name="CRMWorkshopApproval"
              component={CRMWorkshopApprovalScreen}
              options={{ title: 'Workshops Approval' }}
            />
            <Stack.Screen
              name="CRMGiveawayApproval"
              component={CRMGiveawayApprovalScreen}
              options={{ title: 'Give away Approval' }}
            />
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
