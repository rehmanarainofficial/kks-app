import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import Toast from 'react-native-toast-message';
import { useSelector } from 'react-redux';
import NetInfo from '@react-native-community/netinfo';
import { useTheme } from '@config/useTheme';
import { selectCurrentUser } from '@store/slices/authSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import syncManager from '../../services/OfflineSyncManager';
import {
  useGetSalesGroupsDropdownMutation,
  useAddDebtorsMasterMutation,
} from '@api/portalApi';

const SalesAddCustomerScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const currentUser = useSelector(selectCurrentUser);

  const [getSalesGroups, { isLoading: isGroupsLoading }] =
    useGetSalesGroupsDropdownMutation();
  const [addDebtorsMaster] = useAddDebtorsMasterMutation();

  // Form Fields
  const [name, setName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [address, setAddress] = useState('');
  const [customerTypeId, setCustomerTypeId] = useState(null);

  // Dropdown options loaded dynamically from API or AsyncStorage
  const [salesGroupsOptions, setSalesGroupsOptions] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Fetch Sales Groups Dropdown on mount
  useEffect(() => {
    fetchSalesGroups();
  }, []);

  const fetchSalesGroups = async () => {
    // 1. Load cached sales groups for instant offline rendering
    try {
      const cached = await AsyncStorage.getItem('@kks_offline_sales_groups_cache');
      if (cached) {
        const cachedList = JSON.parse(cached);
        if (Array.isArray(cachedList) && cachedList.length > 0) {
          setSalesGroupsOptions(cachedList);
        }
      }
    } catch (e) {
      console.log('[SalesAddCustomer] Cache Load Error:', e);
    }

    // 2. Fetch online
    try {
      const res = await getSalesGroups({ company: 'KDN' }).unwrap();
      let parsed = res;

      // Handle raw string / PHP response
      if (typeof res === 'string') {
        try {
          const match = res.match(/(\{|\[)[\s\S]*(\}|\])/);
          if (match) {
            parsed = JSON.parse(match[0]);
          } else {
            parsed = JSON.parse(res);
          }
        } catch (e) {
          console.log('[SalesAddCustomer] JSON Parse Error:', e);
        }
      }

      let dataArr = [];
      if (
        parsed &&
        String(parsed.status) === 'true' &&
        Array.isArray(parsed.data)
      ) {
        dataArr = parsed.data;
      } else if (Array.isArray(parsed)) {
        dataArr = parsed;
      } else if (parsed && Array.isArray(parsed.data)) {
        dataArr = parsed.data;
      }

      if (dataArr.length > 0) {
        const list = dataArr.map(item => ({
          label:
            item.description || item.name || item.title || `Type ${item.id}`,
          value: String(item.id),
        }));
        setSalesGroupsOptions(list);
        await AsyncStorage.setItem(
          '@kks_offline_sales_groups_cache',
          JSON.stringify(list),
        );
      }
    } catch (err) {
      console.log(
        '[SalesAddCustomer] Error fetching sales groups dropdown (offline mode active):',
        err,
      );
    }
  };

  // Entrance animations
  const animValues = useRef([]).current;
  const inputsCount = 5;
  if (animValues.length === 0) {
    for (let i = 0; i < inputsCount; i++) {
      animValues.push({
        translateY: new Animated.Value(20),
        opacity: new Animated.Value(0),
      });
    }
  }

  useEffect(() => {
    const anims = animValues.map((av, idx) =>
      Animated.parallel([
        Animated.timing(av.translateY, {
          toValue: 0,
          duration: 400,
          delay: idx * 80,
          useNativeDriver: true,
        }),
        Animated.timing(av.opacity, {
          toValue: 1,
          duration: 400,
          delay: idx * 80,
          useNativeDriver: true,
        }),
      ]),
    );

    Animated.stagger(80, anims).start();
  }, []);

  const validate = () => {
    if (!name || name.trim() === '') {
      Toast.show({
        type: 'error',
        text1: 'Validation',
        text2: 'Customer Name is required',
      });
      return false;
    }
    if (!contactNo || contactNo.trim() === '') {
      Toast.show({
        type: 'error',
        text1: 'Validation',
        text2: 'Contact No is required',
      });
      return false;
    }
    if (!customerTypeId) {
      Toast.show({
        type: 'error',
        text1: 'Validation',
        text2: 'Customer Type is required',
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setSubmitting(true);

    const salesmanId = currentUser?.salesman_code || '';
    const salesmanName = currentUser?.name || '';

    const payload = {
      company: 'KDN',
      debtor_no: currentUser?.debtor_no || '',
      portal_id: currentUser?.portal_id || '',
      salesman_code: currentUser?.salesman_code || '',
      salesman_name: salesmanName,
      salesman: currentUser?.salesman_code || '',
      report_to: currentUser?.report_to || '',
      ship_via: currentUser?.ship_via || '',
      designation: currentUser?.designation || '',
      dim_id: currentUser?.dim_id || '',
      asm_id: currentUser?.asm_id || '',
      loc_code: currentUser?.loc_code || '',
      employee_id: currentUser?.employee_id || '',
      emp_code: currentUser?.emp_code || '',
      id: currentUser?.id || '',
      role_id: currentUser?.role_id || '',
      name: name.trim(),
      phone: contactNo.trim(),
      address: address.trim(),
      cust_type: String(customerTypeId || ''),
      city: currentUser?.city || '',
      outstanding: '0',
      credit_limit: '0',
      payment_terms: '0',
    };

    try {
      const netState = await NetInfo.fetch();

      if (netState.isConnected && netState.isInternetReachable !== false) {
        // Online Submission
        try {
          await addDebtorsMaster(payload).unwrap();

          // Immediately update local debtors cache so it appears without delay
          try {
            const storedStr = await AsyncStorage.getItem('@kks_offline_debtors_master');
            const currentList = storedStr ? JSON.parse(storedStr) : [];
            const newOnlineRecord = {
              ...payload,
              debtor_no: `CUST_${Date.now()}`,
              id: `CUST_${Date.now()}`,
              name: name.trim(),
              TradeName: name.trim(),
              ContactNo: contactNo.trim(),
              phone: contactNo.trim(),
              Address: address.trim(),
              address: address.trim(),
              outstanding: 0,
              credit_limit: '0',
              payment_terms: '0',
              last_order: '—',
              last_order_date: 'N/A',
              days: 'N/A',
            };
            const updatedList = [newOnlineRecord, ...(Array.isArray(currentList) ? currentList : [])];
            await AsyncStorage.setItem('@kks_offline_debtors_master', JSON.stringify(updatedList));
          } catch (cacheErr) {
            console.log('Error updating local debtors cache on online submit:', cacheErr);
          }

          Toast.show({
            type: 'success',
            text1: 'Customer Added Successfully',
          });
        } catch (apiErr) {
          console.log(
            '[SalesAddCustomer] Online API failed, queueing offline...',
            apiErr,
          );
          await syncManager.addToQueue(
            'ADD_CUSTOMER',
            'salesman_portal/debtors_master_post.php',
            payload,
            {
              salesman_id: salesmanId,
              salesman_name: salesmanName,
            },
          );
        }
      } else {
        // Offline Submission
        console.log(
          '[SalesAddCustomer] Device offline. Queueing customer creation...',
        );
        await syncManager.addToQueue(
          'ADD_CUSTOMER',
          'salesman_portal/debtors_master_post.php',
          payload,
          {
            salesman_id: salesmanId,
            salesman_name: salesmanName,
          },
        );
        Toast.show({
          type: 'info',
          text1: 'Saved Offline',
          text2: 'Customer will be synced when internet is connected.',
        });
      }

      if (route.params?.onSuccess) {
        route.params.onSuccess();
      }

      navigation.goBack();
    } catch (err) {
      console.error('Error submitting customer:', err);
      Toast.show({
        type: 'error',
        text1: 'Submission Failed',
        text2: 'Could not process customer addition.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderInputAnimated = (
    index,
    placeholder,
    value,
    setValue,
    keyboardType = 'default',
  ) => (
    <Animated.View
      style={[
        styles.glassInput,
        {
          transform: [{ translateY: animValues[index].translateY }],
          opacity: animValues[index].opacity,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <TextInput
        style={[styles.textInput, { color: theme.colors.text }]}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        value={value}
        onChangeText={txt => setValue(txt)}
        keyboardType={keyboardType}
        selectionColor={theme.colors.primary}
        autoCapitalize="words"
      />
    </Animated.View>
  );

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, { color: theme.colors.text }]}>
          New Customer Information
        </Text>

        {/* 1. Name */}
        {renderInputAnimated(0, 'Customer Name *', name, setName)}

        {/* 2. Contact No */}
        {renderInputAnimated(
          1,
          'Contact No *',
          contactNo,
          setContactNo,
          'phone-pad',
        )}

        {/* 3. Address */}
        {renderInputAnimated(2, 'Address', address, setAddress)}

        {/* 4. Customer Type Dropdown */}
        <Animated.View
          style={{
            transform: [{ translateY: animValues[3].translateY }],
            opacity: animValues[3].opacity,
          }}
        >
          <Dropdown
            style={[
              styles.dropdown,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
            data={salesGroupsOptions}
            search
            labelField="label"
            valueField="value"
            placeholder={
              isGroupsLoading
                ? 'Loading Customer Types...'
                : 'Select Customer Type *'
            }
            placeholderStyle={{ color: theme.colors.textSecondary }}
            searchPlaceholder="Search Customer Type..."
            value={customerTypeId}
            onChange={item => setCustomerTypeId(item.value)}
            selectedTextProps={{ numberOfLines: 1 }}
            selectedTextStyle={{ color: theme.colors.text }}
            itemTextStyle={{ color: theme.colors.text }}
            containerStyle={{
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            }}
            activeColor={theme.colors.border}
          />
        </Animated.View>

        {/* Submit Button */}
        <Animated.View
          style={{
            transform: [{ translateY: animValues[4].translateY }],
            opacity: animValues[4].opacity,
            marginTop: 10,
          }}
        >
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: theme.colors.primary },
              submitting && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '600' }}>
                Create Customer
              </Text>
            )}
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

export default SalesAddCustomerScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  glassInput: {
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    height: 56,
    justifyContent: 'center',
  },
  textInput: {
    height: 56,
    fontSize: 16,
  },
  dropdown: {
    height: 56,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    justifyContent: 'center',
  },
  submitBtn: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
});
