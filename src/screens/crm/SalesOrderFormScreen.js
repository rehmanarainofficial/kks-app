import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Modal from 'react-native-modal';
import Toast from 'react-native-toast-message';
import Geolocation from 'react-native-geolocation-service';
import { useTheme } from '@config/useTheme';
import { useSelector } from 'react-redux';
import { useGetStockMasterDropdownMutation } from '@api/baseApi';
import { usePostServicePurchSaleMutation, useUpdateLiveTrackingMutation } from '@api/portalApi';
import { usePostAttendanceMutation } from '@api/hcmApi';
import { selectCurrentUser } from '@store/slices/authSlice';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import syncManager from '../../services/OfflineSyncManager';

const SalesOrderFormScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const [cart, setCart] = useState([]);
  const [ProductModal, setProductModal] = useState(false);
  const [Search, setSearch] = useState('');
  const [selectProduct, setSelectProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState('0');
  const [orderLoader, setOrderLoader] = useState(false);

  const user = useSelector(selectCurrentUser);

  const [getStockMaster, { isLoading: isProductsLoading }] =
    useGetStockMasterDropdownMutation();
  const [postOrder] = usePostServicePurchSaleMutation();
  const [updateLiveTracking] = useUpdateLiveTrackingMutation();
  const [postAttendance] = usePostAttendanceMutation();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    // 1. Load cached products from AsyncStorage for instant offline rendering
    try {
      const cached = await AsyncStorage.getItem('@kks_offline_stock_master');
      if (cached) {
        const cachedProducts = JSON.parse(cached);
        if (Array.isArray(cachedProducts) && cachedProducts.length > 0) {
          console.log('[SalesOrderForm] Loaded cached products count:', cachedProducts.length);
          setProducts(cachedProducts);
        }
      }
    } catch (e) {
      console.log('[SalesOrderForm] Cache Load Error:', e);
    }

    // 2. Fetch online if connected
    try {
      const response = await getStockMaster({
        company: 'KDN',
      }).unwrap();

      let parsed = response;
      if (typeof response === 'string') {
        try {
          const match = response.match(/(\{|\[)[\s\S]*(\}|\])/);
          parsed = match ? JSON.parse(match[0]) : JSON.parse(response);
        } catch (e) {
          console.log('[SalesOrderForm] JSON Parse Error:', e);
        }
      }

      let dataArr = [];
      if (parsed && String(parsed.status) === 'true' && Array.isArray(parsed.data)) {
        dataArr = parsed.data;
      } else if (Array.isArray(parsed)) {
        dataArr = parsed;
      } else if (parsed && Array.isArray(parsed.data)) {
        dataArr = parsed.data;
      }

      if (dataArr.length > 0) {
        console.log('[SalesOrderForm] Online products loaded count:', dataArr.length);
        setProducts(dataArr);
        await AsyncStorage.setItem('@kks_offline_stock_master', JSON.stringify(dataArr));
      }
    } catch (error) {
      console.log('Error fetching products online (offline mode active):', error);
    }
  };

  // Derived Calculations
  const subTotal = cart.reduce(
    (sum, item) => sum + parseFloat(item.GrandTotal || 0),
    0,
  );

  const customerTaxes = route.params?.customer?.taxes || [];
  let calculatedTaxes = [];
  let sumOfNonWhtTaxes = 0;

  customerTaxes.forEach(tax => {
    const isWht =
      tax.tax_name && tax.tax_name.trim().toUpperCase().startsWith('WHT');
    if (!isWht) {
      const rate = parseFloat(tax.tax_rate || 0);
      const taxValue = subTotal * (rate / 100);
      sumOfNonWhtTaxes += taxValue;
    }
  });

  calculatedTaxes = customerTaxes.map(tax => {
    const isWht =
      tax.tax_name && tax.tax_name.trim().toUpperCase().startsWith('WHT');
    const rate = parseFloat(tax.tax_rate || 0);
    let taxValue = 0;

    if (isWht) {
      taxValue = sumOfNonWhtTaxes * (rate / 100);
    } else {
      taxValue = subTotal * (rate / 100);
    }

    return {
      ...tax,
      calculatedValue: taxValue,
    };
  });

  const finalGrandTotal =
    subTotal + calculatedTaxes.reduce((sum, t) => sum + t.calculatedValue, 0);

  const handleQuantityChange = type => {
    if (type === 'plus') {
      setQuantity(prev => prev + 1);
    } else {
      setQuantity(prev => (prev > 1 ? prev - 1 : 1));
    }
  };

  const addToCart = () => {
    if (!selectProduct) {
      Toast.show({ type: 'error', text1: 'Please Select a Product' });
      return;
    }
    if (!price || parseFloat(price) <= 0) {
      Toast.show({ type: 'error', text1: 'Please enter a valid Price' });
      return;
    }

    const itemCode = selectProduct.stock_id || selectProduct.item_code;
    const isExist = cart.some(item => item.item_code === itemCode);

    if (isExist) {
      Toast.show({ type: 'error', text1: 'Item already exists in the cart' });
      return;
    }

    let itemGrandTotal = (parseFloat(price) * quantity).toFixed(2);

    const newItem = {
      description: selectProduct.description,
      unit_price: price,
      quantity_ordered: quantity,
      item_code: itemCode,
      GrandTotal: itemGrandTotal,
    };

    setCart([...cart, newItem]);

    // Reset fields
    setSelectProduct(null);
    setQuantity(1);
    setPrice('0');

    Toast.show({ type: 'success', text1: 'Item added to cart' });
  };

  const deleteCartItem = index => {
    const updatedCart = [...cart];
    updatedCart.splice(index, 1);
    setCart(updatedCart);
    Toast.show({ type: 'success', text1: 'Item removed from cart' });
  };

  const requestLocationPermission = async () => {
    try {
      if (Platform.OS === 'ios') {
        const auth = await Geolocation.requestAuthorization('whenInUse');
        return auth === 'granted';
      }
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (e) {
      console.log('Location permission error on order form:', e);
    }
    return false;
  };

  const getCurrentLocation = () => {
    return new Promise(resolve => {
      Geolocation.getCurrentPosition(
        position => {
          resolve(position.coords);
        },
        error => {
          console.log('Geolocation error on order form:', error);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 },
      );
    });
  };

  const getAddressFromCoords = async (lat, lon) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
        {
          headers: {
            'User-Agent': 'KKS-Sales-App',
          },
        },
      );
      const data = await response.json();
      return data.display_name || '';
    } catch (error) {
      return '';
    }
  };

  const confirmOrder = async () => {
    if (cart.length === 0) {
      Toast.show({
        type: 'error',
        text1: 'Validation Error',
        text2: 'Cart is empty. Please add items.',
      });
      return;
    }

    setOrderLoader(true);

    try {
      const customer = route.params?.customer || {};
      console.log('Selected Customer for Order:', customer);

      const isOfflineCustomer = !!customer.isOfflinePending;

      const personId = isOfflineCustomer
        ? ''
        : String(
            customer.debtor_no ||
              customer.person_id ||
              customer.customer_id ||
              customer.id ||
              '',
          );

      const customerContact = isOfflineCustomer
        ? String(customer.phone || customer.ContactNo || customer.cell_no || '')
        : '';

      const customerName =
        customer.name ||
        customer.TradeName ||
        customer.customer_name ||
        'Customer';

      const purch_order_details = cart.map(item => ({
        item_code: item.item_code,
        description: item.description || '',
        quantity_ordered: String(item.quantity_ordered),
        del_qty: String(item.quantity_ordered),
        unit_price: String(item.unit_price),
      }));

      const formatDate = dateObj => {
        const d = new Date(dateObj);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          '0',
        )}-${String(d.getDate()).padStart(2, '0')}`;
      };

      const payload = {
        order_no: '0',
        person_id: personId,
        customer_contact: customerContact,
        customer_name: customerName,
        trans_type: '30',
        ord_date: formatDate(new Date()),
        loc_code: customer.loc_code || user?.loc_code || '',
        branch_code: customer.branch_code || '',
        total: String(finalGrandTotal),
        price_list: customer.price_list || '',
        ship_via: customer.ship_via || user?.ship_via || '',
        memo: '',
        purch_order_details: JSON.stringify(purch_order_details),
        user_id: user?.id || '',
        company: 'KDN',
        salesman: customer.salesman || user?.salesman_code || '',
        payments: customer.payments || '',
        dim_id: user?.dim_id || '',
      };

      console.log('==================================================');
      console.log('[CONFIRM ORDER PAYLOAD SENT TO SERVER]:', JSON.stringify(payload, null, 2));
      console.log('==================================================');

      // Fetch Salesman location for Live Tracking & Attendance
      let coords = null;
      let locationAddress = customer.address || customer.Address || '';
      try {
        const hasPerm = await requestLocationPermission();
        if (hasPerm) {
          coords = await getCurrentLocation();
          if (coords?.latitude && coords?.longitude) {
            const resolvedAddr = await getAddressFromCoords(coords.latitude, coords.longitude);
            if (resolvedAddr) {
              locationAddress = resolvedAddr;
            }
          }
        }
      } catch (locErr) {
        console.log('Location fetch error on confirm order:', locErr);
      }

      const latStr = coords?.latitude ? String(coords.latitude) : '';
      const lonStr = coords?.longitude ? String(coords.longitude) : '';
      const empCode = user?.emp_code || user?.salesman_code || user?.employee_id || '';
      const currentDateStr = formatDate(new Date());
      const now = new Date();
      const hours = now.getHours();
      const displayHours = hours === 0 ? '12' : String(hours).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const currentTimeStr = `${displayHours}:${minutes}:${seconds}`;

      const liveTrackingPayload = {
        id: user?.id || user?.company_user_id || '0',
        code: empCode,
        emp_code: empCode,
        EmployeeCode: empCode,
        ActivityDate: currentDateStr,
        ActivityTime: currentTimeStr,
        current_location: locationAddress || `Sales Order for ${customerName}`,
        latitude: latStr,
        longitude: lonStr,
        company: 'KKS',
      };

      const attendancePayload = {
        code: empCode,
        ActivityDate: currentDateStr,
        ActivityTime: currentTimeStr,
        current_location: locationAddress || `Sales Order for ${customerName}`,
        latitude: latStr,
        longitude: lonStr,
        in_out: '1',
        status1: '1',
        id: '0',
        company: 'KDN',
      };

      const netState = await NetInfo.fetch();
      if (!netState.isConnected || netState.isInternetReachable === false) {
        // Queue Order
        await syncManager.addToQueue(
          'CREATE_ORDER',
          'portal/post_service_purch_sale.php',
          payload,
        );

        // Queue Live Tracking & Attendance
        try {
          await syncManager.addToQueue(
            'UPDATE_LIVE_TRACKING',
            'portal/update_live_tracking_post.php',
            liveTrackingPayload,
          );
          await syncManager.addToQueue(
            'MARK_ATTENDANCE',
            'portal/user_attendance_post.php',
            attendancePayload,
          );
        } catch (queueTrackingErr) {
          console.log('Error queueing live tracking / attendance:', queueTrackingErr);
        }

        Toast.show({
          type: 'success',
          text1: 'Order Saved Offline',
          text2: 'Order and location tracking queued to sync when back online.',
        });
        setCart([]);
        navigation.goBack();
        return;
      }

      const response = await postOrder(payload).unwrap();

      // Trigger Live Tracking & Attendance APIs online
      try {
        updateLiveTracking(liveTrackingPayload)
          .unwrap()
          .then(res => console.log('[LiveTracking] Updated successfully on order:', res))
          .catch(err => console.log('[LiveTracking] Update error on order:', err));
      } catch (trackErr) {
        console.log('Live tracking trigger error:', trackErr);
      }

      try {
        postAttendance(attendancePayload)
          .unwrap()
          .then(res => console.log('[Attendance] Marked successfully on order:', res))
          .catch(err => console.log('[Attendance] Mark error on order:', err));
      } catch (attErr) {
        console.log('Attendance trigger error:', attErr);
      }

      console.log('==================================================');
      console.log('[CONFIRM ORDER SERVER RESPONSE]:', JSON.stringify(response, null, 2));
      console.log('==================================================');

      if (response && String(response.status) === 'true') {
        try {
          const cachedStr = await AsyncStorage.getItem('@kks_offline_order_status');
          const currentOrders = cachedStr ? JSON.parse(cachedStr) : [];
          const newConfirmedOrder = {
            trans_no: response.trans_no || response.order_no || `SO-${Date.now()}`,
            order_no: response.order_no || response.trans_no || `SO-${Date.now()}`,
            reference: response.reference || `SO-${Date.now()}`,
            customer: customerName,
            ord_date: payload.ord_date,
            total: payload.total,
            status: 'Processing',
            isOfflinePending: false,
          };
          const updatedOrders = [newConfirmedOrder, ...(Array.isArray(currentOrders) ? currentOrders.filter(o => !o.isOfflinePending) : [])];
          await AsyncStorage.setItem('@kks_offline_order_status', JSON.stringify(updatedOrders));
        } catch (cacheErr) {
          console.log('Error updating offline order status cache on online order:', cacheErr);
        }

        setCart([]);
        Toast.show({
          type: 'success',
          text1: 'Order confirmed successfully',
          text2: response.message || '',
        });
        navigation.goBack();
      } else {
        Toast.show({
          type: 'error',
          text1: 'Failed to place order',
          text2: response?.message || 'Unknown error',
        });
      }
    } catch (error) {
      console.log('Order Error, saving offline fallback:', error);
      try {
        await syncManager.addToQueue(
          'CREATE_ORDER',
          'portal/post_service_purch_sale.php',
          payload,
        );

        try {
          await syncManager.addToQueue(
            'UPDATE_LIVE_TRACKING',
            'portal/update_live_tracking_post.php',
            liveTrackingPayload,
          );
          await syncManager.addToQueue(
            'MARK_ATTENDANCE',
            'portal/user_attendance_post.php',
            attendancePayload,
          );
        } catch (fallbackTrackingErr) {
          console.log('Error queueing live tracking on fallback:', fallbackTrackingErr);
        }

        Toast.show({
          type: 'info',
          text1: 'Order Saved Offline',
          text2: 'Network request failed. Order and tracking queued for auto-sync.',
        });
        setCart([]);
        navigation.goBack();
      } catch (queueErr) {
        Toast.show({
          type: 'error',
          text1: 'Network Error',
          text2: 'Could not place order',
        });
      }
    } finally {
      setOrderLoader(false);
    }
  };

  const filteredProducts = products.filter(val => {
    const desc = val.description
      ? String(val.description).toLowerCase()
      : val.name
      ? String(val.name).toLowerCase()
      : val.title
      ? String(val.title).toLowerCase()
      : '';
    const sid = val.stock_id
      ? String(val.stock_id).toLowerCase()
      : val.item_code
      ? String(val.item_code).toLowerCase()
      : val.id
      ? String(val.id).toLowerCase()
      : '';
    const q = Search.toLowerCase().trim();
    if (!q) return true;
    return desc.includes(q) || sid.includes(q);
  });

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View
          style={[
            styles.formContainer,
            { backgroundColor: theme.colors.surface, shadowColor: '#000' },
          ]}
        >
          {/* Select Product */}
          <TouchableOpacity
            onPress={() => setProductModal(true)}
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.label, { color: theme.colors.text }]}>
              Select Product
            </Text>
            {isProductsLoading ? (
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text
                  style={[
                    styles.inputValue,
                    { color: theme.colors.textSecondary, width: 'auto' },
                  ]}
                >
                  Loading...
                </Text>
              </View>
            ) : (
              <Text
                style={[
                  styles.inputValue,
                  { color: theme.colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {selectProduct
                  ? selectProduct.description
                  : 'Choose a product...'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Quantity */}
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.label, { color: theme.colors.text }]}>
              Quantity :
            </Text>
            <View style={styles.quantityRow}>
              <TouchableOpacity
                onPress={() => handleQuantityChange('minus')}
                style={[
                  styles.quantityBtn,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <Ionicons name="remove" size={20} color="#fff" />
              </TouchableOpacity>

              <TextInput
                keyboardType="numeric"
                value={String(quantity)}
                onChangeText={txt => setQuantity(Number(txt) || 0)}
                style={[styles.quantityInput, { color: theme.colors.text }]}
              />

              <TouchableOpacity
                onPress={() => handleQuantityChange('plus')}
                style={[
                  styles.quantityBtn,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Price */}
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.label, { color: theme.colors.text }]}>
              Price :
            </Text>
            <TextInput
              keyboardType="numeric"
              value={price}
              onChangeText={setPrice}
              placeholder="0"
              placeholderTextColor={theme.colors.textSecondary}
              style={[
                styles.textInput,
                {
                  color: theme.colors.text,
                  borderBottomColor: theme.colors.border,
                },
              ]}
            />
          </View>

          {/* Add Item Button */}
          <TouchableOpacity onPress={addToCart} style={styles.addItemBtn}>
            <View
              style={[
                styles.gradientBtn,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <Text style={styles.btnText}>Add Item</Text>
            </View>
          </TouchableOpacity>

          {/* Cart Summary */}
          {cart.length > 0 && (
            <View style={{ marginBottom: 20 }}>
              <Text
                style={[
                  styles.label,
                  { color: theme.colors.text, marginBottom: 10 },
                ]}
              >
                Cart Items ({cart.length})
              </Text>
              {cart.map((item, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 5,
                  }}
                >
                  <Text style={{ color: theme.colors.textSecondary, flex: 1 }}>
                    {item.description} (x{item.quantity_ordered})
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontWeight: '600',
                        marginRight: 10,
                      }}
                    >
                      {item.GrandTotal}
                    </Text>
                    <TouchableOpacity onPress={() => deleteCartItem(idx)}>
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={theme.colors.error}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <View
                style={[
                  styles.divider,
                  { backgroundColor: theme.colors.border },
                ]}
              />

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginBottom: 5,
                }}
              >
                <Text
                  style={[styles.label, { color: theme.colors.textSecondary }]}
                >
                  Sub Total
                </Text>
                <Text style={{ color: theme.colors.text }}>
                  Rs {subTotal.toFixed(2)}
                </Text>
              </View>

              {calculatedTaxes.length > 0 &&
                calculatedTaxes.map((tax, index) => {
                  if (tax.calculatedValue > 0) {
                    return (
                      <View
                        key={index}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          marginBottom: 5,
                        }}
                      >
                        <Text
                          style={[
                            styles.label,
                            { color: theme.colors.textSecondary },
                          ]}
                        >
                          {tax.tax_name} ({tax.tax_rate}%)
                        </Text>
                        <Text style={{ color: theme.colors.text }}>
                          Rs {tax.calculatedValue.toFixed(2)}
                        </Text>
                      </View>
                    );
                  }
                  return null;
                })}

              <View
                style={[
                  styles.divider,
                  { backgroundColor: theme.colors.border },
                ]}
              />

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={[
                    styles.label,
                    { color: theme.colors.text, fontWeight: '700' },
                  ]}
                >
                  Grand Total
                </Text>
                <Text style={{ color: theme.colors.text, fontWeight: '700' }}>
                  Rs {finalGrandTotal.toFixed(2)}
                </Text>
              </View>
            </View>
          )}

          {/* Confirm order Button */}
          <TouchableOpacity
            onPress={confirmOrder}
            disabled={orderLoader}
            style={styles.confirmBtn}
          >
            <View
              style={[
                styles.gradientBtn,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              {orderLoader ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnText}>Confirm order</Text>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Product Selection Modal */}
      <Modal
        isVisible={ProductModal}
        onBackdropPress={() => setProductModal(false)}
        style={styles.modal}
      >
        <View
          style={[
            styles.modalContent,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <View
            style={[
              styles.searchBar,
              { backgroundColor: theme.colors.background },
            ]}
          >
            <Ionicons
              name="search"
              size={20}
              color={theme.colors.textSecondary}
            />
            <TextInput
              placeholder="Search by Description or Stock ID"
              placeholderTextColor={theme.colors.textSecondary}
              value={Search}
              onChangeText={setSearch}
              style={[styles.searchInput, { color: theme.colors.text }]}
            />
          </View>

          <FlatList
            data={filteredProducts}
            keyExtractor={(item, index) => index.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setSelectProduct({
                    ...item,
                    description: item.description || item.name || item.title || item.stock_id || 'Product',
                    item_code: item.stock_id || item.item_code || item.id || '',
                  });
                  setPrice(String(item.price || item.unit_price || '0'));
                  setProductModal(false);
                }}
                style={[
                  styles.productItem,
                  { borderBottomColor: theme.colors.border },
                ]}
              >
                <Text
                  style={[styles.productName, { color: theme.colors.text }]}
                >
                  {item.description || item.name || item.title || item.stock_id}
                </Text>
                <Text
                  style={[
                    styles.productCode,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {item.stock_id || item.item_code || item.id || ''}
                </Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={{ padding: 40, alignItems: 'center' }}>
                {isProductsLoading ? (
                  <>
                    <ActivityIndicator
                      size="large"
                      color={theme.colors.primary}
                    />
                    <Text
                      style={{
                        marginTop: 12,
                        color: theme.colors.textSecondary,
                        fontSize: 14,
                      }}
                    >
                      Loading Products...
                    </Text>
                  </>
                ) : (
                  <Text
                    style={{
                      color: theme.colors.textSecondary,
                      fontSize: 14,
                    }}
                  >
                    No products available.
                  </Text>
                )}
              </View>
            }
          />
        </View>
      </Modal>
    </View>
  );
};

export default SalesOrderFormScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  formContainer: {
    borderRadius: 20,
    padding: 20,
    elevation: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  inputContainer: {
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  inputValue: {
    fontSize: 14,
    width: '60%',
    textAlign: 'right',
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityInput: {
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 15,
    textAlign: 'center',
    minWidth: 30,
  },
  textInput: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    borderBottomWidth: 1,
    padding: 0,
    marginLeft: 10,
  },
  addItemBtn: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  gradientBtn: {
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  divider: {
    height: 1,
    marginVertical: 10,
  },
  confirmBtn: {
    width: '100%',
    marginTop: 10,
  },
  modal: {
    margin: 0,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '70%',
    padding: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    height: 45,
    marginLeft: 10,
  },
  productItem: {
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  productName: {
    fontSize: 15,
    fontWeight: '600',
  },
  productCode: {
    fontSize: 12,
    marginTop: 2,
  },
});
