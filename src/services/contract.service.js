import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

/**
 * Direct Vehicle Rental Contract Service (replaces old vehicle booking step).
 */
export const contractService = {
  createContract: async (contractData, userId, depositMethod = 'E_WALLET') => {
    const params = { userId };
    if (depositMethod) params.depositMethod = depositMethod;
    return apiClient.post(ENDPOINTS.CREATE_CONTRACT, contractData, { params });
  },

  getContract: async (id) => {
    return apiClient.get(ENDPOINTS.GET_CONTRACT(id));
  },

  getContractDetails: async (id) => {
    return apiClient.get(ENDPOINTS.GET_CONTRACT_DETAILS(id));
  },

  getUserContracts: async (userId) => {
    return apiClient.get(ENDPOINTS.GET_USER_CONTRACTS, {
      params: { userId },
    });
  },

  getUserContractsAdvanced: async (userId, status = null, fromDate = null, toDate = null, page = 0, size = 10) => {
    const params = { page, size };
    if (status) params.status = status;
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    return apiClient.get(ENDPOINTS.GET_USER_CONTRACTS_ADVANCED(userId), { params });
  },

  modifyContract: async (id, updates, userId) => {
    return apiClient.put(ENDPOINTS.MODIFY_CONTRACT(id), updates, {
      params: { userId },
    });
  },

  cancelContract: async (id, userId) => {
    return apiClient.delete(ENDPOINTS.CANCEL_CONTRACT(id), {
      params: { userId },
    });
  },

  checkIn: async (id, userId, staff = null) => {
    return apiClient.put(ENDPOINTS.CHECKIN_CONTRACT(id), staff, {
      params: { userId },
    });
  },

  returnVehicle: async (id, userId, returnData = {}) => {
    return apiClient.put(ENDPOINTS.RETURN_CONTRACT(id), returnData, {
      params: { userId },
    });
  },

  denyContract: async (id, staffId, reason = null) => {
    return apiClient.put(ENDPOINTS.DENY_CONTRACT(id), reason ? { reason } : null, {
      params: { staffId },
    });
  },

  settleContract: async (id, userId, paymentMethod = 'E_WALLET', applyDeposit = true) => {
    return apiClient.post(ENDPOINTS.SETTLE_CONTRACT(id), { paymentMethod, applyDeposit }, {
      params: { userId },
    });
  },

  returnInspection: async (id, userId, batteryLevel = null, damageDescription = '', photos = []) => {
    const formData = new FormData();
    if (batteryLevel !== null && batteryLevel !== '') {
      formData.append('batteryLevel', batteryLevel);
    }
    if (damageDescription) {
      formData.append('damageDescription', damageDescription);
    }
    if (Array.isArray(photos)) {
      photos.forEach((photo) => {
        if (photo) formData.append('photos', photo);
      });
    }
    return apiClient.post(ENDPOINTS.RETURN_INSPECTION(id), formData, {
      params: { userId },
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getVehicleBookedSlots: async (vehicleId) => {
    return apiClient.get(ENDPOINTS.GET_VEHICLE_BOOKED_SLOTS(vehicleId));
  },

  getStaffCheckInQueue: async (staffId) => {
    return apiClient.get(ENDPOINTS.STAFF_CHECKIN_QUEUE, {
      params: { staffId },
    });
  },

  getStaffReturnQueue: async (staffId) => {
    return apiClient.get(ENDPOINTS.STAFF_RETURN_QUEUE, {
      params: { staffId },
    });
  },

  getStaffContracts: async (staffId) => {
    return apiClient.get(ENDPOINTS.STAFF_CONTRACTS, {
      params: { staffId },
    });
  },

  getStaffContractDetails: async (contractId) => {
    return apiClient.get(ENDPOINTS.STAFF_CONTRACT_DETAILS(contractId));
  },

  getAdminContracts: async (stationId = null, status = null) => {
    const params = {};
    if (stationId) params.stationId = stationId;
    if (status) params.status = status;
    return apiClient.get(ENDPOINTS.GET_ADMIN_CONTRACTS, { params });
  },

  getAdminContractDetails: async (contractId) => {
    return apiClient.get(ENDPOINTS.GET_ADMIN_CONTRACT_DETAILS(contractId));
  },

  getUserAnalytics: async (userId) => {
    return apiClient.get(ENDPOINTS.GET_USER_ANALYTICS, {
      params: { userId },
    });
  },

  getAdvancedAnalytics: async (userId) => {
    return apiClient.get(ENDPOINTS.GET_ADVANCED_ANALYTICS, {
      params: { userId },
    });
  },
};
