import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  queueCount: 0,
  isSyncing: false,
  lastSyncTime: null,
};

const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {
    updateQueueCount: (state, action) => {
      state.queueCount = action.payload;
    },
    setSyncingState: (state, action) => {
      state.isSyncing = action.payload;
    },
    setLastSyncTime: (state, action) => {
      state.lastSyncTime = action.payload;
    },
  },
});

export const { updateQueueCount, setSyncingState, setLastSyncTime } = syncSlice.actions;

export const selectQueueCount = state => state.sync?.queueCount || 0;
export const selectIsSyncing = state => state.sync?.isSyncing || false;
export const selectLastSyncTime = state => state.sync?.lastSyncTime || null;

export default syncSlice.reducer;
