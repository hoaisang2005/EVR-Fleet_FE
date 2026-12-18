import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

export const trafficFineService = {
  getAllFines: async (status = null) => {
    const params = status && status !== 'ALL' ? { status } : {};
    return apiClient.get(ENDPOINTS.STAFF_TRAFFIC_FINES, { params });
  },

  lookupContract: async (plateNumber, violationTime) => {
    return apiClient.get(ENDPOINTS.STAFF_TRAFFIC_FINES_LOOKUP, {
      params: { plateNumber, violationTime },
    });
  },

  createFine: async (payload) => {
    return apiClient.post(ENDPOINTS.STAFF_TRAFFIC_FINES, payload);
  },

  updateFineStatus: async (id, payload) => {
    return apiClient.put(ENDPOINTS.STAFF_TRAFFIC_FINE_STATUS(id), payload);
  },

  getMyFines: async () => {
    return apiClient.get(ENDPOINTS.MY_TRAFFIC_FINES);
  },

  getMySummary: async () => {
    return apiClient.get(ENDPOINTS.MY_TRAFFIC_FINES_SUMMARY);
  },

  markAsRead: async (id) => {
    return apiClient.put(ENDPOINTS.TRAFFIC_FINE_MARK_READ(id));
  },

  payFine: async (id, paymentMethod = 'VNPAY') => {
    return apiClient.post(ENDPOINTS.TRAFFIC_FINE_PAY(id), { paymentMethod });
  },
};
