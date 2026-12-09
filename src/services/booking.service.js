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
};
