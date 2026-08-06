import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '@config/useTheme';

const CustomAlertModal = ({
  visible,
  title,
  message,
  onClose,
  isError = true,
  confirmText = 'OK',
  onConfirm,
  cancelText,
  onCancel,
  showCancel = false,
  iconName,
}) => {
  const { theme } = useTheme();

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    } else if (onClose) {
      onClose();
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    } else if (onClose) {
      onClose();
    }
  };

  const resolvedIcon =
    iconName || (isError ? 'alert-circle' : 'information-circle');
  const iconBgColor = isError
    ? theme.colors.error + '20'
    : theme.colors.primary + '20';
  const iconColor = isError ? theme.colors.error : theme.colors.primary;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <View
            style={[styles.iconContainer, { backgroundColor: iconBgColor }]}
          >
            <Icon name={resolvedIcon} size={40} color={iconColor} />
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>
            {title || 'Notice'}
          </Text>
          <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
            {message}
          </Text>

          <View style={styles.buttonRow}>
            {showCancel && (
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.cancelButton,
                  { borderColor: theme.colors.border },
                ]}
                onPress={handleCancel}
              >
                <Text
                  style={[
                    styles.buttonText,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {cancelText || 'Cancel'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.button,
                showCancel ? styles.flexButton : styles.fullButton,
                { backgroundColor: theme.colors.primary },
              ]}
              onPress={handleConfirm}
            >
              <Text style={styles.buttonText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '82%',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    gap: 10,
  },
  button: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullButton: {
    width: '100%',
  },
  flexButton: {
    flex: 1,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});

export default CustomAlertModal;

