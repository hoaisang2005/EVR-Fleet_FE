import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

/**
 * Charging Station Booking & Charging Port Service.
 * Vehicle rentals use contractService; bookingService is dedicated exclusively to charging stations.
 */
export const bookingService = {
  // Charging Ports
  getAllPorts: async (stationId = null, status = null) => {
    const params = {};
    if (stationId) params.stationId = stationId;
    if (status) params.status = status;
    return apiClient.get(ENDPOINTS.GET_CHARGING_PORTS, { params });
  },

  getStationPorts: async (stationId, filters = {}) => {
    return apiClient.get(ENDPOINTS.GET_STATION_CHARGING_PORTS(stationId), { params: filters });
  },

  getPort: async (portId) => {
    return apiClient.get(ENDPOINTS.GET_CHARGING_PORT(portId));
  },

  getPortBookedSlots: async (portId) => {
    return apiClient.get(ENDPOINTS.GET_PORT_BOOKED_SLOTS(portId));
  },

  createPort: async (portData, stationId = null) => {
    return apiClient.post(ENDPOINTS.CREATE_CHARGING_PORT, portData, {
      params: stationId ? { stationId } : {},
    });
  },

  updatePort: async (portId, updates) => {
    return apiClient.put(ENDPOINTS.UPDATE_CHARGING_PORT(portId), updates);
  },

  deletePort: async (portId) => {
    return apiClient.delete(ENDPOINTS.DELETE_CHARGING_PORT(portId));
  },

  // Charging Bookings
  createChargingBooking: async (bookingData, userId) => {
    return apiClient.post(ENDPOINTS.CREATE_BOOKING, bookingData, {
      params: { userId },
    });
  },

  getBooking: async (id) => {
    return apiClient.get(ENDPOINTS.GET_BOOKING(id));
  },

  getUserBookings: async (userId) => {
    return apiClient.get(ENDPOINTS.GET_USER_BOOKINGS, {
      params: { userId },
    });
  },

  getUserBookingsAdvanced: async (userId, status = null, fromDate = null, toDate = null, page = 0, size = 10) => {
    const params = { page, size };
    if (status) params.status = status;
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    return apiClient.get(ENDPOINTS.GET_USER_BOOKINGS_ADVANCED(userId), { params });
  },

  cancelBooking: async (id, userId) => {
    return apiClient.delete(ENDPOINTS.CANCEL_BOOKING(id), {
      params: { userId },
    });
  },

  // Staff Charging Operations
  getStaffChargingQueue: async (staffId, status = null) => {
    const params = { staffId };
    if (status) params.status = status;
    return apiClient.get(ENDPOINTS.STAFF_CHARGING_QUEUE, { params });
  },

  startCharging: async (id, staffId, startBattery = null) => {
    return apiClient.put(
      ENDPOINTS.START_CHARGING_BOOKING(id),
      startBattery !== null && startBattery !== '' ? { startBattery: Number(startBattery) } : {},
      { params: { staffId } }
    );
  },

  completeCharging: async (id, staffId, payload) => {
    return apiClient.put(ENDPOINTS.COMPLETE_CHARGING_BOOKING(id), payload, {
      params: { staffId },
    });
  },

  markNoShow: async (id, staffId) => {
    return apiClient.put(ENDPOINTS.NO_SHOW_CHARGING_BOOKING(id), null, {
      params: { staffId },
    });
  },

  // Admin Reports & Unified Payments
  getChargingReport: async (stationId = null, from = null, to = null) => {
    const params = {};
    if (stationId) params.stationId = stationId;
    if (from) params.from = from;
    if (to) params.to = to;
    return apiClient.get(ENDPOINTS.GET_CHARGING_REPORT, { params });
  },

  getAdminPayments: async (paymentType = null) => {
    const params = paymentType ? { paymentType } : {};
    return apiClient.get(ENDPOINTS.GET_ADMIN_PAYMENTS, { params });
  },

  // ==================== NEW FULL CHARGING WORKFLOW APIs ====================
  getChargingPolicy: async () => apiClient.get(ENDPOINTS.CHARGING_POLICY),

  getStationPortsAvailability: async (stationId, startTime = null, endTime = null) => {
    const params = {};
    if (startTime) params.startTime = startTime;
    if (endTime) params.endTime = endTime;
    return apiClient.get(ENDPOINTS.CHARGING_STATION_PORTS_AVAILABILITY(stationId), { params });
  },

  getEligibleChargingVehicles: async (userId) =>
    apiClient.get(ENDPOINTS.CHARGING_ELIGIBLE_VEHICLES, { params: { userId } }),

  estimateCharging: async (userId, payload) =>
    apiClient.post(ENDPOINTS.CHARGING_ESTIMATE, payload, { params: { userId } }),

  createChargingRegistration: async (userId, payload) =>
    apiClient.post(ENDPOINTS.CHARGING_CREATE_REGISTRATION, payload, { params: { userId } }),

  payChargingRegistration: async (bookingId, userId, payload = {}) =>
    apiClient.post(ENDPOINTS.CHARGING_PAY_REGISTRATION(bookingId), payload, { params: { userId } }),

  checkInCharging: async (userId, payload) =>
    apiClient.post(ENDPOINTS.CHARGING_CHECKIN, payload, { params: { userId } }),

  startCustomerChargingSession: async (bookingId, userId, payload = {}) =>
    apiClient.post(ENDPOINTS.CHARGING_START_SESSION(bookingId), payload, { params: { userId } }),

  extendCustomerChargingSession: async (bookingId, userId, additionalMinutes) =>
    apiClient.post(ENDPOINTS.CHARGING_EXTEND_SESSION(bookingId), { additionalMinutes }, { params: { userId } }),

  endCustomerChargingSession: async (bookingId, userId, payload) =>
    apiClient.post(ENDPOINTS.CHARGING_END_SESSION(bookingId), payload, { params: { userId } }),

  cancelChargingRegistration: async (bookingId, userId, reason) =>
    apiClient.post(ENDPOINTS.CHARGING_CANCEL_REGISTRATION(bookingId), { reason }, { params: { userId } }),

  getChargingRegistrationDetail: async (bookingId, userId = null) =>
    apiClient.get(ENDPOINTS.CHARGING_GET_REGISTRATION(bookingId), { params: userId ? { userId } : {} }),

  getCustomerChargingHistory: async (userId) =>
    apiClient.get(ENDPOINTS.CHARGING_CUSTOMER_HISTORY, { params: { userId } }),

  getVehicleChargingHistory: async (vehicleId) =>
    apiClient.get(ENDPOINTS.CHARGING_VEHICLE_HISTORY(vehicleId)),

  getStationChargingHistory: async (stationId) =>
    apiClient.get(ENDPOINTS.CHARGING_STATION_HISTORY(stationId)),

  // Staff Monitoring
  getStaffChargingMonitor: async (staffId, stationId = null, status = null) => {
    const params = { staffId };
    if (stationId) params.stationId = stationId;
    if (status) params.status = status;
    return apiClient.get(ENDPOINTS.STAFF_CHARGING_MONITOR, { params });
  },

  staffProcessNoShow: async (bookingId, staffId, reason = '') =>
    apiClient.post(ENDPOINTS.STAFF_CHARGING_NO_SHOW(bookingId), { reason }, { params: { staffId } }),

  staffCloseUnclosedSession: async (bookingId, staffId, payload = {}) =>
    apiClient.post(ENDPOINTS.STAFF_CHARGING_CLOSE_UNCLOSED(bookingId), payload, { params: { staffId } }),

  staffExpireStaleHolds: async () =>
    apiClient.post(ENDPOINTS.STAFF_CHARGING_EXPIRE_HOLDS),

  // Admin Policy, Violations, Exception Refunds & Audit
  adminUpdateChargingPolicy: async (adminId, payload) =>
    apiClient.put(ENDPOINTS.ADMIN_CHARGING_UPDATE_POLICY, payload, { params: { adminId } }),

  adminGetChargingViolations: async () =>
    apiClient.get(ENDPOINTS.ADMIN_CHARGING_VIOLATIONS),

  adminUpdateCustomerRestriction: async (adminId, targetUserId, action, reason) =>
    apiClient.post(
      ENDPOINTS.ADMIN_CHARGING_USER_RESTRICTION(targetUserId),
      { action, reason },
      { params: { adminId } }
    ),

  adminResolveExceptionRefund: async (adminId, bookingId, payload) =>
    apiClient.post(ENDPOINTS.ADMIN_CHARGING_EXCEPTION_REFUND(bookingId), payload, { params: { adminId } }),

  adminGetChargingAuditLogs: async (entityType = null, entityId = null) => {
    const params = {};
    if (entityType) params.entityType = entityType;
    if (entityId) params.entityId = entityId;
    return apiClient.get(ENDPOINTS.ADMIN_CHARGING_AUDIT_LOGS, { params });
  },
};
