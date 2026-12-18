import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

export const refundService = {
  createRefundRequest: async ({ userId, targetType, targetId, reason }) => {
    return apiClient.post(
      ENDPOINTS.CREATE_REFUND_REQUEST,
      { userId, targetType, targetId, reason },
      { params: userId ? { userId } : {} }
    );
  },

  getMyRefundRequests: async (userId) => {
    return apiClient.get(ENDPOINTS.GET_MY_REFUND_REQUESTS, {
      params: userId ? { userId } : {},
    });
  },

  getAdminRefundRequests: async (status = null) => {
    const params = status ? { status } : {};
    return apiClient.get(ENDPOINTS.GET_ADMIN_REFUND_REQUESTS, { params });
  },

  approveRefundRequest: async (requestId, { adminId, refundAmount, adminNote }) => {
    return apiClient.post(
      ENDPOINTS.APPROVE_REFUND_REQUEST(requestId),
      { adminId, refundAmount, adminNote },
      { params: adminId ? { adminId } : {} }
    );
  },

  rejectRefundRequest: async (requestId, { adminId, adminNote }) => {
    return apiClient.post(
      ENDPOINTS.REJECT_REFUND_REQUEST(requestId),
      { adminId, adminNote },
      { params: adminId ? { adminId } : {} }
    );
  },
};
