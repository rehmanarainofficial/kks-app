import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Toast from 'react-native-toast-message';
import { API_BASE_URL } from '@env';
import { updateQueueCount, setSyncingState, setLastSyncTime } from '../store/slices/syncSlice';

const QUEUE_STORAGE_KEY = '@kks_offline_queue';
const CUSTOMERS_CACHE_KEY = '@kks_offline_customers_cache';
const MASTER_DATA_CACHE_KEY = '@kks_master_data_cache';

class OfflineSyncManager {
  constructor() {
    this.isSyncing = false;
    this.store = null;
  }

  /**
   * Initialize sync manager with Redux store
   */
  init(store) {
    this.store = store;
    this.updateReduxQueueCount();

    // Listen for connectivity changes to trigger auto-sync
    NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable !== false) {
        console.log('[OfflineSyncManager] Connection restored! Triggering auto-sync...');
        this.processQueue();
      }
    });
  }

  /**
   * Save master dropdown data locally for offline availability
   */
  async cacheMasterData(key, data) {
    try {
      const existingStr = await AsyncStorage.getItem(MASTER_DATA_CACHE_KEY);
      const existing = existingStr ? JSON.parse(existingStr) : {};
      existing[key] = data;
      await AsyncStorage.setItem(MASTER_DATA_CACHE_KEY, JSON.stringify(existing));
    } catch (err) {
      console.error('[OfflineSyncManager] Error caching master data:', err);
    }
  }

  /**
   * Retrieve cached master data
   */
  async getCachedMasterData(key) {
    try {
      const existingStr = await AsyncStorage.getItem(MASTER_DATA_CACHE_KEY);
      if (existingStr) {
        const existing = JSON.parse(existingStr);
        return existing[key] || null;
      }
      return null;
    } catch (err) {
      console.error('[OfflineSyncManager] Error reading cached master data:', err);
      return null;
    }
  }

  /**
   * Add a request payload to the offline queue
   */
  async addToQueue(actionType, endpoint, payload, salesmanInfo = {}) {
    try {
      const currentQueue = await this.getQueue();
      const tempId = payload.temp_id || `TEMP_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      
      const queueItem = {
        id: `queue_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        temp_id: tempId,
        actionType,
        endpoint,
        payload: {
          ...payload,
          temp_id: tempId,
          salesman_id: salesmanInfo.salesman_id || payload.user_id || payload.created_by || '',
          salesman_name: salesmanInfo.salesman_name || '',
          company: payload.company || 'KKS',
        },
        createdAt: new Date().toISOString(),
        retryCount: 0,
        status: 'pending',
      };

      currentQueue.push(queueItem);
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(currentQueue));
      
      // If action is adding customer/hospital, also save to offline customers list for instant UI rendering
      if (actionType === 'ADD_CUSTOMER' || actionType === 'ADD_HOSPITAL') {
        await this.addOfflineCustomerRecord(queueItem);
      }

      this.updateReduxQueueCount();

      Toast.show({
        type: 'info',
        text1: 'Saved Offline',
        text2: 'Data will automatically sync when internet connects.',
        visibilityTime: 4000,
      });

      return queueItem;
    } catch (err) {
      console.error('[OfflineSyncManager] Error adding to queue:', err);
      throw err;
    }
  }

  /**
   * Get all queued items
   */
  async getQueue() {
    try {
      const queueStr = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      if (!queueStr) return [];
      const parsed = JSON.parse(queueStr);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.error('[OfflineSyncManager] Error fetching queue:', err);
      return [];
    }
  }

  /**
   * Helper to store offline customer records for immediate UI display
   */
  async addOfflineCustomerRecord(queueItem) {
    try {
      const existingStr = await AsyncStorage.getItem(CUSTOMERS_CACHE_KEY);
      const existingList = existingStr ? JSON.parse(existingStr) : [];
      
      const newRecord = {
        id: queueItem.temp_id,
        temp_id: queueItem.temp_id,
        name: queueItem.payload.name || queueItem.payload.CustomerName || queueItem.payload.TradeName || 'Offline Customer',
        TradeName: queueItem.payload.TradeName || queueItem.payload.name || '',
        ContactNo: queueItem.payload.ContactNo || queueItem.payload.cell_no || '',
        Address: queueItem.payload.Address || queueItem.payload.address || '',
        salesman_id: queueItem.payload.salesman_id,
        salesman_name: queueItem.payload.salesman_name,
        isOfflinePending: true,
        createdAt: queueItem.createdAt,
      };

      existingList.unshift(newRecord);
      await AsyncStorage.setItem(CUSTOMERS_CACHE_KEY, JSON.stringify(existingList));
    } catch (err) {
      console.error('[OfflineSyncManager] Error saving offline customer cache:', err);
    }
  }

  /**
   * Get locally cached offline customers
   */
  async getOfflineCustomers() {
    try {
      const customersStr = await AsyncStorage.getItem(CUSTOMERS_CACHE_KEY);
      return customersStr ? JSON.parse(customersStr) : [];
    } catch (err) {
      console.error('[OfflineSyncManager] Error reading offline customers:', err);
      return [];
    }
  }

  /**
   * Process all pending items in the offline queue
   */
  async processQueue() {
    if (this.isSyncing) return;

    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      console.log('[OfflineSyncManager] Device is offline. Skipping queue processing.');
      return;
    }

    const queue = await this.getQueue();
    const pendingItems = queue.filter(item => item.status === 'pending' || item.status === 'failed');

    if (pendingItems.length === 0) {
      console.log('[OfflineSyncManager] Queue is empty.');
      return;
    }

    this.isSyncing = true;
    if (this.store) {
      this.store.dispatch(setSyncingState(true));
    }

    console.log(`[OfflineSyncManager] Syncing ${pendingItems.length} item(s)...`);

    const updatedQueue = [...queue];
    let syncedCount = 0;

    for (const item of pendingItems) {
      try {
        const success = await this.sendToServer(item);
        if (success) {
          // Remove or mark as synced
          const index = updatedQueue.findIndex(i => i.id === item.id);
          if (index !== -1) {
            updatedQueue.splice(index, 1);
          }
          syncedCount++;

          // Update local offline customer cache to mark as synced
          await this.markOfflineCustomerSynced(item.temp_id);
        } else {
          const index = updatedQueue.findIndex(i => i.id === item.id);
          if (index !== -1) {
            updatedQueue[index].retryCount = (updatedQueue[index].retryCount || 0) + 1;
            if (updatedQueue[index].retryCount >= 5) {
              updatedQueue[index].status = 'failed';
            }
          }
        }
      } catch (err) {
        console.error(`[OfflineSyncManager] Error syncing item ${item.id}:`, err);
      }
    }

    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(updatedQueue));
    this.isSyncing = false;

    if (this.store) {
      this.store.dispatch(setSyncingState(false));
      this.store.dispatch(setLastSyncTime(new Date().toISOString()));
      this.updateReduxQueueCount();
    }

    if (syncedCount > 0) {
      Toast.show({
        type: 'success',
        text1: 'Sync Completed',
        text2: `${syncedCount} offline record(s) synced to server!`,
        visibilityTime: 4000,
      });
    }
  }

  /**
   * Helper to make HTTP FormData/JSON POST request to PHP API endpoint
   */
  async sendToServer(item) {
    try {
      const baseUrl = API_BASE_URL.endsWith('/') ? API_BASE_URL : `${API_BASE_URL}/`;
      const url = `${baseUrl}${item.endpoint}`;

      const formData = new FormData();
      Object.keys(item.payload).forEach(key => {
        const val = item.payload[key];
        if (val !== undefined && val !== null) {
          formData.append(key, val);
        }
      });

      console.log(`[OfflineSyncManager] Sending ${item.actionType} to ${url}`);

      const response = await fetch(url, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const responseJson = await response.json();
      console.log(`[OfflineSyncManager] Server response:`, responseJson);

      if (responseJson.status === true || responseJson.status === 'true' || responseJson.success === true) {
        return true;
      }
      return false;
    } catch (err) {
      console.error('[OfflineSyncManager] Network request failed:', err);
      return false;
    }
  }

  /**
   * Update offline customer status in local cache
   */
  async markOfflineCustomerSynced(tempId) {
    try {
      const customersStr = await AsyncStorage.getItem(CUSTOMERS_CACHE_KEY);
      if (!customersStr) return;
      let list = JSON.parse(customersStr);
      list = list.map(c => (c.temp_id === tempId ? { ...c, isOfflinePending: false } : c));
      await AsyncStorage.setItem(CUSTOMERS_CACHE_KEY, JSON.stringify(list));
    } catch (err) {
      console.error('[OfflineSyncManager] Error updating offline customer sync status:', err);
    }
  }

  /**
   * Update queue count in Redux store
   */
  async updateReduxQueueCount() {
    if (!this.store) return;
    const queue = await this.getQueue();
    const pendingCount = queue.filter(i => i.status !== 'synced').length;
    this.store.dispatch(updateQueueCount(pendingCount));
  }
}

export const syncManager = new OfflineSyncManager();
export default syncManager;
