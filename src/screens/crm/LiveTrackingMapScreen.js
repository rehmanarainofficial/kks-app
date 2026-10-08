import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  ScrollView,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '@config/useTheme';
import Icon from 'react-native-vector-icons/Ionicons';
import { useGetLiveTrackingMutation } from '@api/portalApi';

// Helper function to extract a unique string key for any employee object
const getEmpKey = emp => {
  if (!emp) return '';
  return String(emp.id || emp.EmployeeCode || emp.name || '');
};

// Static Leaflet Map HTML template that mounts once and NEVER reloads on React state updates
const STATIC_MAP_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * {
      -webkit-tap-highlight-color: transparent;
      box-sizing: border-box;
    }
    body, html, #map {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background-color: #e5e7eb;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }

    /* Bykea / Careem Animated Rider Pin Container */
    .bykea-marker-container {
      position: relative;
      width: 70px;
      height: 70px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
    }
    
    /* Radar wave for active / selected rider */
    .bykea-radar-wave-active-1 {
      position: absolute;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.5);
      animation: radarWaveActive 1.8s cubic-bezier(0.25, 1, 0.5, 1) infinite;
      z-index: 1;
    }

    .bykea-radar-wave-active-2 {
      position: absolute;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: rgba(245, 158, 11, 0.45);
      animation: radarWaveActive 1.8s cubic-bezier(0.25, 1, 0.5, 1) infinite 0.6s;
      z-index: 2;
    }

    @keyframes radarWaveActive {
      0% { transform: scale(0.35); opacity: 1; }
      100% { transform: scale(1.7); opacity: 0; }
    }

    /* Subtle pulse for inactive rider */
    .bykea-radar-wave-normal {
      position: absolute;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(2, 132, 199, 0.25);
      animation: radarWaveNormal 2.5s ease-out infinite;
      z-index: 1;
    }

    @keyframes radarWaveNormal {
      0% { transform: scale(0.6); opacity: 0.8; }
      100% { transform: scale(1.4); opacity: 0; }
    }

    /* Selected Pin - Bright Emerald & Gold Glow */
    .bykea-pin-badge-selected {
      position: relative;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: linear-gradient(135deg, #10b981 0%, #047857 100%);
      border: 3.5px solid #ffffff;
      box-shadow: 0 0 0 3px #f59e0b, 0 6px 20px rgba(0, 0, 0, 0.45);
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      color: #ffffff;
      z-index: 100;
      cursor: pointer;
      transform: scale(1.1);
      transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    /* Unselected Pin - Sleek Blue */
    .bykea-pin-badge-normal {
      position: relative;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
      border: 2.5px solid #ffffff;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      color: #ffffff;
      z-index: 10;
      cursor: pointer;
      opacity: 0.88;
      transition: all 0.2s ease;
    }

    .rider-bike-svg {
      font-size: 16px;
      line-height: 16px;
    }

    .rider-label {
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.5px;
      line-height: 9px;
    }

    .rider-status-dot-active {
      position: absolute;
      top: -3px;
      right: -3px;
      width: 14px;
      height: 14px;
      background-color: #f59e0b;
      border: 2px solid #ffffff;
      border-radius: 50%;
      box-shadow: 0 0 8px #f59e0b;
    }

    .rider-name-tag {
      position: absolute;
      bottom: -4px;
      background: #0f172a;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 8px;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      border: 1px solid rgba(255,255,255,0.6);
      z-index: 110;
    }

    /* Floating Street / Satellite Switcher */
    .map-layer-selector {
      position: absolute;
      top: 12px;
      left: 12px;
      z-index: 1000;
      display: flex;
      background: #ffffff;
      border-radius: 24px;
      padding: 3px;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.18);
      border: 1px solid #e2e8f0;
    }

    .layer-btn {
      border: none;
      background: transparent;
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      padding: 6px 12px;
      border-radius: 20px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .layer-btn.active {
      background: #0284c7;
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(2, 132, 199, 0.4);
    }

    /* On-Screen Zoom Controls (+ / -) */
    .custom-zoom-controls {
      position: absolute;
      right: 14px;
      top: 14px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .zoom-btn {
      width: 42px;
      height: 42px;
      background: #ffffff;
      border-radius: 12px;
      display: flex;
      justify-content: center;
      align-items: center;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
      border: 1px solid #e2e8f0;
      font-size: 22px;
      font-weight: 700;
      color: #1e293b;
      cursor: pointer;
      user-select: none;
      transition: transform 0.1s, background 0.2s;
    }

    .zoom-btn:active {
      transform: scale(0.92);
      background: #f1f5f9;
    }

    /* Popup Card Styling */
    .leaflet-popup-content-wrapper {
      border-radius: 16px;
      padding: 8px 10px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
      border: 1px solid #e2e8f0;
    }
    
    .popup-card {
      padding: 2px;
      min-width: 190px;
    }

    .popup-header-row {
      display: flex;
      align-items: center;
      margin-bottom: 4px;
    }

    .popup-title {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      margin-left: 6px;
    }

    .popup-badge {
      display: inline-block;
      background-color: #ecfdf5;
      color: #047857;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 10px;
      margin-top: 2px;
    }

    .popup-subtitle {
      font-size: 11px;
      color: #64748b;
      font-weight: 600;
      margin-top: 4px;
    }

    .popup-loc {
      font-size: 11px;
      color: #334155;
      margin-top: 6px;
      line-height: 15px;
      background: #f8fafc;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
  </style>
</head>
<body>
  <!-- Top Left: Map Style Switcher -->
  <div class="map-layer-selector">
    <button class="layer-btn active" id="btnStreet" onclick="switchLayer('street')">Streets</button>
    <button class="layer-btn" id="btnSatellite" onclick="switchLayer('satellite')">Satellite</button>
    <button class="layer-btn" id="btnOsm" onclick="switchLayer('osm')">OSM</button>
  </div>

  <!-- Top Right: Zoom Controls -->
  <div class="custom-zoom-controls">
    <button class="zoom-btn" onclick="map.zoomIn()">+</button>
    <button class="zoom-btn" onclick="map.zoomOut()">−</button>
    <button class="zoom-btn" style="font-size: 18px;" onclick="recenterSelected()" title="Re-center">🎯</button>
  </div>

  <div id="map"></div>

  <script>
    // Initialize Map with default view
    var map = L.map('map', { 
      zoomControl: false,
      attributionControl: false
    }).setView([24.8607, 67.0011], 16);
    
    // 1. Google Maps Street Layer
    var streetLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 21,
      attribution: 'Google Maps'
    }).addTo(map);

    // 2. Google Satellite / Hybrid Layer
    var satelliteLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 21,
      attribution: 'Google Hybrid'
    });

    // 3. OpenStreetMap Layer
    var osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: 'OpenStreetMap'
    });

    var currentLayerType = 'street';
    try {
      var savedLayer = localStorage.getItem('kks_map_layer');
      if (savedLayer && (savedLayer === 'satellite' || savedLayer === 'osm')) {
        currentLayerType = savedLayer;
      }
    } catch(e) {}

    function applyLayer(type) {
      map.removeLayer(streetLayer);
      map.removeLayer(satelliteLayer);
      map.removeLayer(osmLayer);

      var btnSt = document.getElementById('btnStreet');
      var btnSat = document.getElementById('btnSatellite');
      var btnOsm = document.getElementById('btnOsm');

      if (btnSt) btnSt.classList.remove('active');
      if (btnSat) btnSat.classList.remove('active');
      if (btnOsm) btnOsm.classList.remove('active');

      if (type === 'satellite') {
        satelliteLayer.addTo(map);
        if (btnSat) btnSat.classList.add('active');
      } else if (type === 'osm') {
        osmLayer.addTo(map);
        if (btnOsm) btnOsm.classList.add('active');
      } else {
        streetLayer.addTo(map);
        if (btnSt) btnSt.classList.add('active');
      }
      currentLayerType = type;
      try {
        localStorage.setItem('kks_map_layer', type);
      } catch(e) {}
    }

    if (currentLayerType !== 'street') {
      applyLayer(currentLayerType);
    }

    function switchLayer(type) {
      if (type === currentLayerType) return;
      applyLayer(type);
      try {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'LAYER_CHANGED',
            layer: type
          }));
        }
      } catch(e) {}
    }

    var markersMap = {};
    var rawEmployeesMap = {};
    var markersGroup = L.featureGroup().addTo(map);
    var activeEmployeeKey = "";
    var isFirstCenterDone = false;

    function createBykeaRiderIcon(initials, displayName, isSelected) {
      var firstName = displayName ? displayName.split(' ')[0] : initials;
      if (isSelected) {
        return L.divIcon({
          className: 'bykea-rider-icon-wrap',
          html: '<div class="bykea-marker-container">' +
                  '<div class="bykea-radar-wave-active-1"></div>' +
                  '<div class="bykea-radar-wave-active-2"></div>' +
                  '<div class="bykea-pin-badge-selected">' +
                    '<span class="rider-bike-svg">🏍️</span>' +
                    '<span class="rider-label">' + initials + '</span>' +
                    '<div class="rider-status-dot-active"></div>' +
                  '</div>' +
                  '<div class="rider-name-tag">' + firstName + '</div>' +
                '</div>',
          iconSize: [70, 70],
          iconAnchor: [35, 35]
        });
      }

      return L.divIcon({
        className: 'bykea-rider-icon-wrap',
        html: '<div class="bykea-marker-container">' +
                '<div class="bykea-radar-wave-normal"></div>' +
                '<div class="bykea-pin-badge-normal">' +
                  '<span class="rider-bike-svg" style="font-size: 13px;">🏍️</span>' +
                  '<span class="rider-label">' + initials + '</span>' +
                '</div>' +
              '</div>',
        iconSize: [70, 70],
        iconAnchor: [35, 35]
      });
    }

    function getInitials(name) {
      if (!name) return 'EMP';
      return name.split(' ').slice(0, 2).map(function(n){ return n[0]; }).join('').toUpperCase();
    }

    function refreshAllMarkerIcons() {
      Object.keys(markersMap).forEach(function(key) {
        var emp = rawEmployeesMap[key];
        if (!emp) return;
        var isSelected = (key === activeEmployeeKey);
        var initials = getInitials(emp.name);
        markersMap[key].setIcon(createBykeaRiderIcon(initials, emp.name, isSelected));
        markersMap[key].setZIndexOffset(isSelected ? 2000 : 100);
      });
    }

    function updateOrAddMarkers(employeesData, targetFocusKey) {
      if (!Array.isArray(employeesData) || employeesData.length === 0) return;

      if (targetFocusKey && !activeEmployeeKey) {
        activeEmployeeKey = targetFocusKey;
      }

      employeesData.forEach(function(emp) {
        if (!emp.latitude || !emp.longitude || isNaN(parseFloat(emp.latitude))) return;

        var empKey = String(emp.id || emp.EmployeeCode || emp.name || '');
        if (!empKey) return;

        rawEmployeesMap[empKey] = emp;
        var lat = parseFloat(emp.latitude);
        var lon = parseFloat(emp.longitude);
        var initials = getInitials(emp.name);
        var isSelected = (empKey === activeEmployeeKey);

        var popupHtml = '<div class="popup-card">' +
          '<div class="popup-header-row">' +
            '<span style="font-size: 16px;">👤</span>' +
            '<span class="popup-title">' + (emp.name || 'Salesman') + '</span>' +
          '</div>' +
          '<span class="popup-badge">' + (isSelected ? '⭐ SELECTED RIDER' : '🟢 LIVE ACTIVE') + '</span>' +
          '<div class="popup-subtitle">Code: <b>' + (emp.EmployeeCode || 'N/A') + '</b> | Time: <b>' + (emp.ActivityTime || 'N/A') + '</b></div>' +
          '<div class="popup-loc">📍 ' + (emp.current_location || 'Live GPS Location') + '</div>' +
          '</div>';

        if (markersMap[empKey]) {
          // Update LatLng and popup ONLY - NEVER change zoom or center on polling
          markersMap[empKey].setLatLng([lat, lon]);
          markersMap[empKey].setPopupContent(popupHtml);
        } else {
          var icon = createBykeaRiderIcon(initials, emp.name, isSelected);
          var marker = L.marker([lat, lon], { 
            icon: icon,
            zIndexOffset: isSelected ? 2000 : 100
          }).bindPopup(popupHtml);
          
          (function(key) {
            marker.on('click', function() {
              setActiveEmployee(key, false);
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'SELECT_EMP',
                  employeeKey: key
                }));
              }
            });
          })(empKey);

          markersMap[empKey] = marker;
          markersGroup.addLayer(marker);
        }
      });

      refreshAllMarkerIcons();

      // Only perform initial center once when map opens
      if (!isFirstCenterDone) {
        var keyToFocus = targetFocusKey || activeEmployeeKey;
        if (keyToFocus && markersMap[keyToFocus]) {
          map.setView(markersMap[keyToFocus].getLatLng(), 16);
          isFirstCenterDone = true;
        } else {
          var allKeys = Object.keys(markersMap);
          if (allKeys.length > 0) {
            map.setView(markersMap[allKeys[0]].getLatLng(), 16);
            isFirstCenterDone = true;
          }
        }
      }
    }

    function setActiveEmployee(empKey, shouldFly) {
      if (!empKey) return;
      activeEmployeeKey = String(empKey);
      refreshAllMarkerIcons();

      if (markersMap[activeEmployeeKey]) {
        if (shouldFly) {
          map.flyTo(markersMap[activeEmployeeKey].getLatLng(), 16, { animate: true, duration: 1.2 });
        }
        markersMap[activeEmployeeKey].openPopup();
      }
    }

    function fitAllMarkers() {
      var validLayers = markersGroup.getLayers();
      if (validLayers.length === 0) return;

      if (validLayers.length === 1) {
        map.flyTo(validLayers[0].getLatLng(), 16, { animate: true });
        validLayers[0].openPopup();
        return;
      }

      var bounds = markersGroup.getBounds();
      var southWest = bounds.getSouthWest();
      var northEast = bounds.getNorthEast();
      var latDiff = Math.abs(northEast.lat - southWest.lat);
      var lngDiff = Math.abs(northEast.lng - southWest.lng);

      // If pins are across different continents (e.g. US emulator vs Karachi), focus active pin
      if (latDiff > 20 || lngDiff > 20) {
        recenterSelected();
      } else {
        map.fitBounds(bounds.pad(0.2), { animate: true, maxZoom: 17 });
      }
    }

    function recenterSelected() {
      if (activeEmployeeKey && markersMap[activeEmployeeKey]) {
        map.flyTo(markersMap[activeEmployeeKey].getLatLng(), 16, { animate: true, duration: 1 });
        markersMap[activeEmployeeKey].openPopup();
      } else {
        fitAllMarkers();
      }
    }

    // Direct command execution function
    window.runMapCommand = function(message) {
      if (!message) return;
      if (message.type === 'UPDATE_ALL_COORDS') {
        updateOrAddMarkers(message.employees, message.targetFocusKey);
      } else if (message.type === 'FIT_ALL') {
        fitAllMarkers();
      } else if (message.type === 'FOCUS_EMP') {
        setActiveEmployee(message.employeeKey, true);
      } else if (message.type === 'SET_MAP_TYPE') {
        applyLayer(message.layerType);
      }
    };

    function handleIncomingMessage(event) {
      try {
        var rawData = event.data;
        if (typeof rawData === 'string') {
          var message = JSON.parse(rawData);
          window.runMapCommand(message);
        }
      } catch (e) {
        console.error('Error handling WebView message:', e);
      }
    }

    window.addEventListener('message', handleIncomingMessage);
    document.addEventListener('message', handleIncomingMessage);

    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }
  </script>
</body>
</html>
`;

const LiveTrackingMapScreen = ({ route, navigation }) => {
  const { theme } = useTheme();
  const { employee: initialEmployee, employees: initialEmployeesList } =
    route.params || {};

  const webViewRef = useRef(null);
  const [getLiveTracking] = useGetLiveTrackingMutation();
  const isMapReadyRef = useRef(false);

  const [employeesList, setEmployeesList] = useState(
    Array.isArray(initialEmployeesList) && initialEmployeesList.length > 0
      ? initialEmployeesList
      : initialEmployee
      ? [initialEmployee]
      : [],
  );

  const [selectedEmp, setSelectedEmp] = useState(
    initialEmployee || (employeesList.length > 0 ? employeesList[0] : null),
  );

  const selectedEmpKeyRef = useRef(getEmpKey(selectedEmp));

  useEffect(() => {
    selectedEmpKeyRef.current = getEmpKey(selectedEmp);
  }, [selectedEmp]);

  const [initialLoading, setInitialLoading] = useState(true);

  // Filter employees with valid coordinates
  const validEmployees = employeesList.filter(
    emp => emp.latitude && emp.longitude && !isNaN(parseFloat(emp.latitude)),
  );

  // Memoize static WebView source so it NEVER reloads on state changes
  const webViewSource = useMemo(() => ({ html: STATIC_MAP_HTML }), []);

  // Dispatch commands to Leaflet via postMessage AND injectJavaScript for 100% Android/iOS compatibility
  const sendMapCommand = useCallback((cmdObj) => {
    if (webViewRef.current) {
      const jsonStr = JSON.stringify(cmdObj);
      try {
        webViewRef.current.postMessage(jsonStr);
      } catch (e) {}
      try {
        webViewRef.current.injectJavaScript(
          `if(window.runMapCommand){ window.runMapCommand(${jsonStr}); }; true;`
        );
      } catch (e) {}
    }
  }, []);

  // Post updated coords to Leaflet map in WebView
  const sendCoordsToWebView = useCallback((emps, targetKey) => {
    sendMapCommand({
      type: 'UPDATE_ALL_COORDS',
      employees: emps,
      targetFocusKey: targetKey,
    });
  }, [sendMapCommand]);

  // Fetch all active employees live tracking data
  const fetchAllTrackingData = useCallback(async () => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const res = await getLiveTracking({
        emp_code: '',
        date: todayStr,
      }).unwrap();

      if (
        res &&
        res.status === 'true' &&
        Array.isArray(res.data) &&
        res.data.length > 0
      ) {
        setEmployeesList(res.data);

        // Maintain user's active tab selection during live polling updates
        const currentKey = selectedEmpKeyRef.current;
        let activeKeyToCenter = currentKey;
        if (currentKey) {
          const match = res.data.find(e => getEmpKey(e) === currentKey);
          if (match) {
            setSelectedEmp(match);
          }
        } else {
          setSelectedEmp(res.data[0]);
          activeKeyToCenter = getEmpKey(res.data[0]);
        }

        // Send coordinates dynamically without changing user's zoom or reloading webpage
        sendCoordsToWebView(res.data, activeKeyToCenter);
      }
    } catch (error) {
      console.log('Error fetching all tracking data:', error);
    } finally {
      setInitialLoading(false);
    }
  }, [getLiveTracking, sendCoordsToWebView]);

  // Initial fetch and poll every 5 seconds
  useEffect(() => {
    fetchAllTrackingData();
    const interval = setInterval(fetchAllTrackingData, 5000);
    return () => clearInterval(interval);
  }, [fetchAllTrackingData]);

  // Handle message from WebView (e.g. marker tapped or layer changed)
  const handleWebViewMessage = event => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'MAP_READY') {
        isMapReadyRef.current = true;
        if (employeesList.length > 0) {
          sendCoordsToWebView(employeesList, selectedEmpKeyRef.current);
        }
      } else if (data.type === 'SELECT_EMP' && data.employeeKey) {
        const found = employeesList.find(
          e => getEmpKey(e) === String(data.employeeKey),
        );
        if (found) {
          setSelectedEmp(found);
        }
      }
    } catch (e) {
      console.log('Error handling message from WebView:', e);
    }
  };

  const handleFitAllPins = () => {
    sendMapCommand({ type: 'FIT_ALL' });
  };

  const handleFocusEmployee = emp => {
    setSelectedEmp(emp);
    const empKey = getEmpKey(emp);
    if (empKey) {
      sendMapCommand({
        type: 'FOCUS_EMP',
        employeeKey: empKey,
      });
    }
  };

  const getInitials = name => {
    if (!name) return 'EMP';
    return name
      .split(' ')
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase();
  };

  const selectedKey = getEmpKey(selectedEmp);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Map Viewport */}
      <View style={styles.mapContainer}>
        <WebView
          ref={webViewRef}
          source={webViewSource}
          style={styles.webview}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          onMessage={handleWebViewMessage}
          onLoadEnd={() => {
            setInitialLoading(false);
            isMapReadyRef.current = true;
            if (employeesList.length > 0) {
              sendCoordsToWebView(employeesList, selectedEmpKeyRef.current);
            }
          }}
        />

        {initialLoading && (
          <View style={styles.mapLoader}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text
              style={[styles.loaderText, { color: theme.colors.textSecondary }]}
            >
              Loading live map...
            </Text>
          </View>
        )}

        {/* Bottom-Floating Map Action Pill */}
        <View style={styles.floatingActionRow}>
          <TouchableOpacity
            style={[
              styles.floatingPillBtn,
              { backgroundColor: theme.colors.surface },
            ]}
            onPress={handleFitAllPins}
            activeOpacity={0.8}
          >
            <Icon name="scan-outline" size={16} color={theme.colors.primary} />
            <Text style={[styles.floatingPillText, { color: theme.colors.text }]}>
              Fit All Pins ({validEmployees.length})
            </Text>
          </TouchableOpacity>

          {selectedEmp && (
            <TouchableOpacity
              style={[
                styles.floatingPillBtn,
                { backgroundColor: theme.colors.primary, marginLeft: 8 },
              ]}
              onPress={() => handleFocusEmployee(selectedEmp)}
              activeOpacity={0.8}
            >
              <Icon name="locate" size={16} color="#FFFFFF" />
              <Text style={[styles.floatingPillText, { color: '#FFFFFF' }]}>
                Focus {selectedEmp.name ? selectedEmp.name.split(' ')[0] : 'Rider'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Horizontal Employee Quick Selector Bar */}
      {validEmployees.length > 1 && (
        <View
          style={[
            styles.selectorContainer,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectorScroll}
          >
            {validEmployees.map(emp => {
              const empKey = getEmpKey(emp);
              const isSelected = selectedKey === empKey;
              return (
                <TouchableOpacity
                  key={empKey}
                  style={[
                    styles.empPill,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.primary
                        : theme.colors.background,
                      borderColor: isSelected
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                  onPress={() => handleFocusEmployee(emp)}
                >
                  <Text
                    style={[
                      styles.empPillText,
                      {
                        color: isSelected
                          ? '#FFFFFF'
                          : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {emp.name ? emp.name.split(' ')[0] : 'Emp'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Glassmorphic Driver Info Overlay HUD */}
      {selectedEmp && (
        <View
          style={[
            styles.hudCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.hudHeader}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: theme.colors.primary + '15' },
              ]}
            >
              <Text
                style={[styles.avatarText, { color: theme.colors.primary }]}
              >
                {getInitials(selectedEmp.name)}
              </Text>
            </View>

            <View style={styles.driverMeta}>
              <Text
                style={[styles.driverName, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {selectedEmp.name || 'Unknown Employee'}
              </Text>
              {selectedEmp.father_name ? (
                <Text
                  style={[
                    styles.driverSO,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  S/O: {selectedEmp.father_name}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.driverCode,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Employee Code: {selectedEmp.EmployeeCode || 'N/A'}
              </Text>
            </View>

            <View
              style={[
                styles.timeBadge,
                { backgroundColor: theme.colors.success + '15' },
              ]}
            >
              <Icon
                name="time-outline"
                size={13}
                color={theme.colors.success}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.timeText, { color: theme.colors.success }]}>
                {selectedEmp.ActivityTime || 'N/A'}
              </Text>
            </View>
          </View>

          {/* Location Row */}
          <View
            style={[
              styles.locRow,
              { borderTopColor: theme.colors.border + '30' },
            ]}
          >
            <Icon
              name="location-outline"
              size={16}
              color={theme.colors.secondary}
              style={{ marginTop: 2 }}
            />
            <Text
              style={[styles.locText, { color: theme.colors.textSecondary }]}
              numberOfLines={2}
            >
              {selectedEmp.current_location || 'GPS location streaming...'}
            </Text>
          </View>

          {/* Coordinate Badges */}
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                LAT:{' '}
              </Text>
              <Text style={[styles.badgeValue, { color: theme.colors.text }]}>
                {parseFloat(selectedEmp.latitude || '0').toFixed(6)}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                {
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                  marginLeft: 8,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                LON:{' '}
              </Text>
              <Text style={[styles.badgeValue, { color: theme.colors.text }]}>
                {parseFloat(selectedEmp.longitude || '0').toFixed(6)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
  },
  mapLoader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 250, 252, 0.85)',
  },
  loaderText: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  floatingActionRow: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  floatingPillText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 5,
  },
  selectorContainer: {
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  selectorScroll: {
    paddingHorizontal: 14,
  },
  empPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  empPillText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  hudCard: {
    margin: 14,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  hudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  driverMeta: {
    flex: 1,
    marginLeft: 12,
  },
  driverName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  driverSO: {
    fontSize: 12,
    marginTop: 1,
  },
  driverCode: {
    fontSize: 11,
    marginTop: 1,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  timeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    paddingTop: 8,
    marginBottom: 10,
  },
  locText: {
    flex: 1,
    marginLeft: 6,
    fontSize: 12,
    lineHeight: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeLabel: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  badgeValue: {
    fontSize: 10,
    fontWeight: '700',
  },
});

export default LiveTrackingMapScreen;
