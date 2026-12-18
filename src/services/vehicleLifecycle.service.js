import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

export const vehicleLifecycleService = {
  uploadMedia: async (files) => {
    const formData = new FormData();
    Array.from(files || []).forEach((file) => {
      if (file) formData.append('files', file);
    });
    return apiClient.post(ENDPOINTS.LIFECYCLE_UPLOAD_MEDIA, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  listVehicles: async (staffId = null, stationId = null) => {
    const params = {};
    if (staffId) params.staffId = staffId;
    if (stationId) params.stationId = stationId;
    return apiClient.get(ENDPOINTS.LIFECYCLE_VEHICLES, { params });
  },

  updateVehicleProfile: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_VEHICLE_PROFILE(vehicleId), payload, { params });
  },

  recordHandover: async (contractId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_HANDOVER(contractId), payload, { params });
  },

  recordReturnInspection: async (contractId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_RETURN_INSPECTION(contractId), payload, { params });
  },

  recordCleaning: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_CLEANING(vehicleId), payload, { params });
  },

  searchDamages: async (filters = {}) => {
    const params = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== '') params[k] = v;
    });
    return apiClient.get(ENDPOINTS.LIFECYCLE_DAMAGES, { params });
  },

  createDamage: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_CREATE_DAMAGE(vehicleId), payload, { params });
  },

  updateDamagePlan: async (damageId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_DAMAGE_PLAN(damageId), payload, { params });
  },

  startDamageRepair: async (damageId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_DAMAGE_REPAIR_START(damageId), payload, { params });
  },

  completeDamageRepair: async (damageId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_DAMAGE_REPAIR_COMPLETE(damageId), payload, { params });
  },

  updateMaintenanceSchedule: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_MAINTENANCE_SCHEDULE(vehicleId), payload, { params });
  },

  getMaintenanceOverview: async (staffId = null, stationId = null) => {
    const params = {};
    if (staffId) params.staffId = staffId;
    if (stationId) params.stationId = stationId;
    return apiClient.get(ENDPOINTS.LIFECYCLE_MAINTENANCE_OVERVIEW, { params });
  },

  createMaintenanceRecord: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_CREATE_MAINTENANCE(vehicleId), payload, { params });
  },

  completeMaintenanceRecord: async (maintenanceId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.put(ENDPOINTS.LIFECYCLE_COMPLETE_MAINTENANCE(maintenanceId), payload, { params });
  },

  getDispatchHistory: async (vehicleId = null) => {
    const params = vehicleId ? { vehicleId } : {};
    return apiClient.get(ENDPOINTS.LIFECYCLE_DISPATCHES, { params });
  },

  dispatchVehicle: async (vehicleId, payload, staffId = null) => {
    const params = staffId ? { staffId } : {};
    return apiClient.post(ENDPOINTS.LIFECYCLE_DISPATCH_VEHICLE(vehicleId), payload, { params });
  },

  getVehicleHistory: async (vehicleId) => {
    return apiClient.get(ENDPOINTS.LIFECYCLE_VEHICLE_HISTORY(vehicleId));
  },

  getCustomerHistory: async (customerId) => {
    return apiClient.get(ENDPOINTS.LIFECYCLE_CUSTOMER_HISTORY(customerId));
  },

  searchLifecycle: async (filters = {}) => {
    const params = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== '') params[k] = v;
    });
    return apiClient.get(ENDPOINTS.LIFECYCLE_SEARCH, { params });
  },

  getContractLifecycle: async (contractId) => {
    return apiClient.get(ENDPOINTS.GET_CONTRACT_LIFECYCLE(contractId));
  },
};
