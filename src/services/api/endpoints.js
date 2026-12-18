// API Endpoints (Revised Domain Logic:
//   Vehicle Rental   -> /contracts/** & /staff/contracts/**
//   Charging Station -> /charging-ports/** & /bookings/** & /staff/bookings/queue
//   Unified Payments -> /admin/payments (RENTAL_CONTRACT | CHARGING_BOOKING))
export const ENDPOINTS = {
  // Auth
  REGISTER: '/users/register',
  LOGIN: '/users/login',
  GOOGLE_CONFIG: '/users/google-config',
  GOOGLE_LOGIN: '/users/google-login',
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
  GET_VEHICLE_CONDITION: (id) => `/vehicles/${id}/condition`,
  GET_VEHICLES: '/vehicles',
  REPORT_VEHICLE_ISSUE: (id) => `/vehicles/${id}/report`,
  CREATE_VEHICLE: '/vehicles',
  UPDATE_VEHICLE: (id) => `/vehicles/${id}`,
  DELETE_VEHICLE: (id) => `/vehicles/${id}`,

  // Vehicle Rental Contracts (Direct — no vehicle booking)
  CREATE_CONTRACT: '/contracts',
  GET_CONTRACT: (id) => `/contracts/${id}`,
  GET_CONTRACT_DETAILS: (id) => `/contracts/${id}/details`,
  GET_CONTRACT_LIFECYCLE: (id) => `/contracts/${id}/lifecycle`,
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

  // EV Charging Workflow (Customer Self-Service, Estimation, 5-Min Hold, QR Check-in, Session, Reconciliation, Staff Monitor, Admin Policy)
  CHARGING_POLICY: '/charging/policy',
  CHARGING_STATION_PORTS_AVAILABILITY: (stationId) => `/charging/stations/${stationId}/ports-availability`,
  CHARGING_ELIGIBLE_VEHICLES: '/charging/eligible-vehicles',
  CHARGING_ESTIMATE: '/charging/estimate',
  CHARGING_CREATE_REGISTRATION: '/charging/registrations',
  CHARGING_PAY_REGISTRATION: (bookingId) => `/charging/registrations/${bookingId}/pay`,
  CHARGING_CHECKIN: '/charging/check-in',
  CHARGING_START_SESSION: (bookingId) => `/charging/registrations/${bookingId}/start`,
  CHARGING_EXTEND_SESSION: (bookingId) => `/charging/registrations/${bookingId}/extend`,
  CHARGING_END_SESSION: (bookingId) => `/charging/registrations/${bookingId}/end`,
  CHARGING_CANCEL_REGISTRATION: (bookingId) => `/charging/registrations/${bookingId}/cancel`,
  CHARGING_GET_REGISTRATION: (bookingId) => `/charging/registrations/${bookingId}`,
  CHARGING_CUSTOMER_HISTORY: '/charging/history/customer',
  CHARGING_VEHICLE_HISTORY: (vehicleId) => `/charging/vehicles/${vehicleId}/history`,
  CHARGING_STATION_HISTORY: (stationId) => `/charging/stations/${stationId}/history`,
  STAFF_CHARGING_MONITOR: '/staff/charging/monitor',
  STAFF_CHARGING_NO_SHOW: (bookingId) => `/staff/charging/registrations/${bookingId}/no-show`,
  STAFF_CHARGING_CLOSE_UNCLOSED: (bookingId) => `/staff/charging/registrations/${bookingId}/close-unclosed`,
  STAFF_CHARGING_EXPIRE_HOLDS: '/staff/charging/expire-holds',
  ADMIN_CHARGING_UPDATE_POLICY: '/admin/charging/policy',
  ADMIN_CHARGING_VIOLATIONS: '/admin/charging/violations',
  ADMIN_CHARGING_USER_RESTRICTION: (targetUserId) => `/admin/charging/users/${targetUserId}/restriction`,
  ADMIN_CHARGING_EXCEPTION_REFUND: (bookingId) => `/admin/charging/registrations/${bookingId}/exception-refund`,
  ADMIN_CHARGING_AUDIT_LOGS: '/admin/charging/audit-logs',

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

  // Vehicle Lifecycle (Condition, Cleaning, Damages, Repairs, Maintenance Schedules, History)
  LIFECYCLE_UPLOAD_MEDIA: '/staff/lifecycle/media/upload',
  LIFECYCLE_VEHICLES: '/staff/lifecycle/vehicles',
  LIFECYCLE_VEHICLE_PROFILE: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/profile`,
  LIFECYCLE_HANDOVER: (contractId) => `/staff/lifecycle/contracts/${contractId}/handover`,
  LIFECYCLE_RETURN_INSPECTION: (contractId) => `/staff/lifecycle/contracts/${contractId}/return-inspection`,
  LIFECYCLE_CLEANING: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/cleaning`,
  LIFECYCLE_DAMAGES: '/staff/lifecycle/damages',
  LIFECYCLE_CREATE_DAMAGE: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/damages`,
  LIFECYCLE_DAMAGE_PLAN: (damageId) => `/staff/lifecycle/damages/${damageId}/plan`,
  LIFECYCLE_DAMAGE_REPAIR_START: (damageId) => `/staff/lifecycle/damages/${damageId}/repair-start`,
  LIFECYCLE_DAMAGE_REPAIR_COMPLETE: (damageId) => `/staff/lifecycle/damages/${damageId}/repair-complete`,
  LIFECYCLE_MAINTENANCE_SCHEDULE: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/maintenance-schedule`,
  LIFECYCLE_MAINTENANCE_OVERVIEW: '/staff/lifecycle/maintenance/overview',
  LIFECYCLE_CREATE_MAINTENANCE: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/maintenance`,
  LIFECYCLE_COMPLETE_MAINTENANCE: (maintenanceId) => `/staff/lifecycle/maintenance/${maintenanceId}/complete`,
  LIFECYCLE_VEHICLE_HISTORY: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/history`,
  LIFECYCLE_CUSTOMER_HISTORY: (customerId) => `/staff/lifecycle/customers/${customerId}/history`,
  LIFECYCLE_SEARCH: '/staff/lifecycle/search',
  LIFECYCLE_DISPATCHES: '/staff/lifecycle/dispatches',
  LIFECYCLE_DISPATCH_VEHICLE: (vehicleId) => `/staff/lifecycle/vehicles/${vehicleId}/dispatch`,

  // Feedback
  CREATE_FEEDBACK: '/feedback',
  GET_USER_FEEDBACK: '/feedback/user',
  GET_CONTRACT_FEEDBACK: (contractId) => `/feedback/contract/${contractId}`,

  // Complaints
  CREATE_COMPLAINT: '/complaints',
  GET_USER_COMPLAINTS: '/complaints/user',
  GET_COMPLAINT: (id) => `/complaints/${id}`,

  // Traffic Fines (Phạt nguội)
  STAFF_TRAFFIC_FINES: '/staff/traffic-fines',
  STAFF_TRAFFIC_FINES_LOOKUP: '/staff/traffic-fines/lookup',
  STAFF_TRAFFIC_FINE_STATUS: (id) => `/staff/traffic-fines/${id}/status`,
  MY_TRAFFIC_FINES: '/traffic-fines/my',
  MY_TRAFFIC_FINES_SUMMARY: '/traffic-fines/my/summary',
  TRAFFIC_FINE_MARK_READ: (id) => `/traffic-fines/${id}/read`,
  TRAFFIC_FINE_PAY: (id) => `/traffic-fines/${id}/pay`,

  // Refund Requests (Customer -> Admin)
  CREATE_REFUND_REQUEST: '/refund-requests',
  GET_MY_REFUND_REQUESTS: '/refund-requests/my',
  GET_ADMIN_REFUND_REQUESTS: '/admin/refund-requests',
  APPROVE_REFUND_REQUEST: (id) => `/admin/refund-requests/${id}/approve`,
  REJECT_REFUND_REQUEST: (id) => `/admin/refund-requests/${id}/reject`,
};
