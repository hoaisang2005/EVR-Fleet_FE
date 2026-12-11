// API Endpoints (Revised Domain Logic:
//   Vehicle Rental   -> /contracts/** & /staff/contracts/**
//   Charging Station -> /charging-ports/** & /bookings/** & /staff/bookings/queue
//   Unified Payments -> /admin/payments (RENTAL_CONTRACT | CHARGING_BOOKING))
export const ENDPOINTS = {
  // Auth
  REGISTER: '/users/register',
  LOGIN: '/users/login',
  VERIFY_OTP: '/users/verify-otp',
  RESEND_OTP: '/users/resend-otp',
  GET_USER: (id) => `/users/${id}`,
  UPDATE_USER: (id) => `/users/${id}`,
  CHANGE_PASSWORD: (id) => `/users/${id}/password`,
  VERIFY_USER: (id) => `/users/${id}/verify`,
  GET_ALL_USERS: '/users',
  GET_RISK_USERS: '/users/risk',
  UPDATE_USER_STATUS: (id) => `/users/${id}/status`,

  // Stations
  GET_STATIONS: '/stations',
  GET_NEARBY_STATIONS: '/stations/nearby',
  CREATE_STATION: '/stations',
  UPDATE_STATION: (id) => `/stations/${id}`,
  DELETE_STATION: (id) => `/stations/${id}`,

  // Vehicles
  GET_AVAILABLE_VEHICLES: '/vehicles/available',
  GET_VEHICLE: (id) => `/vehicles/${id}`,
  GET_VEHICLES: '/vehicles',
  REPORT_VEHICLE_ISSUE: (id) => `/vehicles/${id}/report`,
  CREATE_VEHICLE: '/vehicles',
  UPDATE_VEHICLE: (id) => `/vehicles/${id}`,
  DELETE_VEHICLE: (id) => `/vehicles/${id}`,

  // Vehicle Rental Contracts (Direct — no vehicle booking)
  CREATE_CONTRACT: '/contracts',
  GET_CONTRACT: (id) => `/contracts/${id}`,
  GET_CONTRACT_DETAILS: (id) => `/contracts/${id}/details`,
  GET_USER_CONTRACTS: '/contracts/user',
  GET_USER_CONTRACTS_ADVANCED: (userId) => `/contracts/user/${userId}`,
  MODIFY_CONTRACT: (id) => `/contracts/${id}`,
  CANCEL_CONTRACT: (id) => `/contracts/${id}`,
  CHECKIN_CONTRACT: (id) => `/contracts/${id}/checkin`,
  RETURN_CONTRACT: (id) => `/contracts/${id}/return`,
  DENY_CONTRACT: (id) => `/contracts/${id}/deny`,
  SETTLE_CONTRACT: (id) => `/contracts/${id}/settlement`,
  RETURN_INSPECTION: (id) => `/contracts/${id}/return-inspection`,
  GET_VEHICLE_BOOKED_SLOTS: (vehicleId) => `/contracts/vehicle/${vehicleId}/booked-slots`,

  // Staff Contract Queues & Management
  STAFF_CHECKIN_QUEUE: '/staff/contracts/checkin-queue',
  STAFF_RETURN_QUEUE: '/staff/contracts/return-queue',
  STAFF_CONTRACTS: '/staff/contracts',
  STAFF_CONTRACT_DETAILS: (contractId) => `/staff/contracts/${contractId}`,

  // Charging Ports
  GET_CHARGING_PORTS: '/charging-ports',
  GET_STATION_CHARGING_PORTS: (stationId) => `/stations/${stationId}/charging-ports`,
  GET_CHARGING_PORT: (portId) => `/charging-ports/${portId}`,
  GET_PORT_BOOKED_SLOTS: (portId) => `/charging-ports/${portId}/booked-slots`,
  CREATE_CHARGING_PORT: '/charging-ports',
  UPDATE_CHARGING_PORT: (portId) => `/charging-ports/${portId}`,
  DELETE_CHARGING_PORT: (portId) => `/charging-ports/${portId}`,

  // Charging Station Bookings (Booking is dedicated to charging stations)
  CREATE_BOOKING: '/bookings',
  GET_BOOKING: (id) => `/bookings/${id}`,
  GET_USER_BOOKINGS: '/bookings/user',
  GET_USER_BOOKINGS_ADVANCED: (userId) => `/bookings/user/${userId}`,
  CANCEL_BOOKING: (id) => `/bookings/${id}`,
  STAFF_CHARGING_QUEUE: '/staff/bookings/queue',
  START_CHARGING_BOOKING: (id) => `/bookings/${id}/start`,
  COMPLETE_CHARGING_BOOKING: (id) => `/bookings/${id}/complete`,
  NO_SHOW_CHARGING_BOOKING: (id) => `/bookings/${id}/no-show`,

  // Analytics
  GET_USER_ANALYTICS: '/analytics/user',
  GET_ADVANCED_ANALYTICS: '/analytics/user/advanced',

  // Admin
  GET_FLEET_SUMMARY: '/admin/fleet/summary',
  DISPATCH_VEHICLE: '/admin/fleet/dispatch',
  GET_CUSTOMERS: '/admin/customers',
  FLAG_CUSTOMER: (id) => `/admin/customers/${id}/flag`,
  UPDATE_CUSTOMER_STATUS: (id) => `/admin/customers/${id}/status`,
  GET_COMPLAINTS: '/admin/complaints',
  GET_COMPLAINT_BY_ID: (id) => `/admin/complaints/${id}`,
  RESPOND_TO_COMPLAINT: (id) => `/admin/complaints/${id}/respond`,
  GET_ADMIN_STAFF: '/admin/staff',
  GET_STAFF_PERFORMANCE: (id) => `/admin/staff/${id}/performance`,
  CREATE_STAFF_SCHEDULE: '/admin/staff/schedule',
  GET_REVENUE_REPORT: '/admin/reports/revenue',
  GET_CHARGING_REPORT: '/admin/reports/charging',
  GET_UTILIZATION_REPORT: '/admin/reports/utilization',
  GET_PEAK_HOURS: '/admin/reports/peaks',
  GET_DEMAND_FORECAST: '/admin/reports/forecast',
  GET_ADMIN_PAYMENTS: '/admin/payments',
  GET_ADMIN_CONTRACTS: '/admin/contracts',
  GET_ADMIN_CONTRACT_DETAILS: (contractId) => `/admin/contracts/${contractId}`,

  // Staff
  CREATE_STAFF: '/staff',
  GET_STAFF: '/staff',
  UPDATE_STAFF: (id) => `/staff/${id}`,
  DELETE_STAFF: (id) => `/staff/${id}`,

  // Station Staff
  CREATE_HANDOVER: '/staff/handover',
  GET_CONTRACT_HANDOVERS: (contractId) => `/staff/handover/contract/${contractId}`,
  SIGN_CONTRACT: '/staff/contracts/sign',
  CREATE_MAINTENANCE: '/staff/maintenance',
  UPDATE_MAINTENANCE: (id) => `/staff/maintenance/${id}`,
  LIST_MAINTENANCE: '/staff/maintenance',

  // Feedback
  CREATE_FEEDBACK: '/feedback',
  GET_USER_FEEDBACK: '/feedback/user',
  GET_CONTRACT_FEEDBACK: (contractId) => `/feedback/contract/${contractId}`,

  // Complaints
  CREATE_COMPLAINT: '/complaints',
  GET_USER_COMPLAINTS: '/complaints/user',
  GET_COMPLAINT: (id) => `/complaints/${id}`,
};
