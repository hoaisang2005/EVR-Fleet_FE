// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

// Route Paths
export const ROUTES = {
  // Public
  LOGIN: '/login',
  REGISTER: '/register',
  STATIONS: '/stations',
  STATIONS_NEARBY: '/stations/nearby',
  STATION_CHARGING_PORTS: '/stations/:id/charging-ports',
  VEHICLES_AVAILABLE: '/vehicles/available',
  VEHICLES_DETAILS: '/vehicles/:id',
  VEHICLES_SEARCH: '/vehicles/search',

  // Customer — Vehicle Rental Contracts (Direct)
  CUSTOMER_DASHBOARD: '/dashboard',
  PROFILE: '/profile',
  PROFILE_EDIT: '/profile/edit',
  CONTRACTS_CREATE: '/contracts/create',
  CONTRACTS_DETAILS: '/contracts/:id',
  CONTRACTS_HISTORY: '/contracts/history',
  CONTRACTS_MODIFY: '/contracts/:id/modify',
  CONTRACTS_SETTLEMENT: '/contracts/:id/settlement',

  // Customer — Charging Station Bookings
  BOOKINGS_CREATE: '/bookings/create',
  BOOKINGS_DETAILS: '/bookings/:id',
  BOOKINGS_HISTORY: '/bookings/history',

  // Staff
  STAFF_DASHBOARD: '/staff/dashboard',
  STAFF_CHECKIN_QUEUE: '/staff/contracts/check-in',
  STAFF_CHECKIN: '/staff/contracts/:id/checkin',
  STAFF_RETURN_QUEUE: '/staff/contracts/return',
  STAFF_RETURN: '/staff/contracts/:id/return',
  STAFF_CONTRACTS: '/staff/contracts',
  STAFF_CHARGING_QUEUE: '/staff/bookings',
  STAFF_MAINTENANCE: '/staff/maintenance',
  STAFF_MAINTENANCE_CREATE: '/staff/maintenance/create',

  // Admin
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_USERS: '/admin/users',
  ADMIN_STATIONS: '/admin/stations',
  ADMIN_STATIONS_CREATE: '/admin/stations/create',
  ADMIN_STATIONS_EDIT: '/admin/stations/:id/edit',
  ADMIN_CHARGING_PORTS: '/admin/charging-ports',
  ADMIN_VEHICLES: '/admin/vehicles',
  ADMIN_VEHICLES_CREATE: '/admin/vehicles/create',
  ADMIN_VEHICLES_EDIT: '/admin/vehicles/:id/edit',
  ADMIN_STAFF: '/admin/staff',
  ADMIN_STAFF_CREATE: '/admin/staff/create',
  ADMIN_STAFF_EDIT: '/admin/staff/:id/edit',
  ADMIN_PAYMENTS: '/admin/payments',
  ADMIN_CHARGING_REPORT: '/admin/reports/charging',
};

// User Roles
export const USER_ROLES = {
  CUSTOMER: 'Customer',
  STAFF: 'Staff',
  ADMIN: 'Admin',
};

// Vehicle Rental Contract Status
export const CONTRACT_STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  DENIED: 'DENIED',
  VIOLATED: 'VIOLATED',
};

// Charging Station Booking Status
export const BOOKING_STATUS = {
  PENDING: 'PENDING',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  CHECKED_IN: 'CHECKED_IN',
  CHARGING: 'CHARGING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
  NO_SHOW: 'NO_SHOW',
  EXPIRED: 'EXPIRED',
};

// Vehicle Status
export const VEHICLE_STATUS = {
  AVAILABLE: 'AVAILABLE',
  RENTED: 'RENTED',
  MAINTENANCE: 'MAINTENANCE',
};

// Charging Port Status
export const CHARGING_PORT_STATUS = {
  AVAILABLE: 'AVAILABLE',
  RESERVED: 'RESERVED',
  OCCUPIED: 'OCCUPIED',
  MAINTENANCE: 'MAINTENANCE',
  REPAIRING: 'REPAIRING',
  SUSPENDED: 'SUSPENDED',
  OFFLINE: 'OFFLINE',
};

export const CHARGER_TYPE_LABELS = {
  AC_STANDARD: 'AC Standard',
  DC_FAST: 'DC Fast',
  DC_ULTRA_FAST: 'DC Ultra-Fast',
};

export const CHARGING_PORT_STATUS_LABELS = {
  AVAILABLE: 'Sẵn sàng',
  RESERVED: 'Đã được đăng ký',
  OCCUPIED: 'Đang sử dụng',
  MAINTENANCE: 'Đang bảo trì',
  REPAIRING: 'Đang sửa chữa',
  SUSPENDED: 'Tạm ngừng hoạt động',
  OFFLINE: 'Tạm ngừng hoạt động',
};

export const BOOKING_STATUS_LABELS = {
  PENDING: 'Chờ xác nhận',
  PENDING_PAYMENT: 'Chờ thanh toán (giữ slot 5p)',
  CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã Check-in',
  CHARGING: 'Đang sử dụng',
  IN_PROGRESS: 'Đang sử dụng',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  NO_SHOW: 'Không đến (No-show)',
  EXPIRED: 'Hết hạn giữ slot',
  DENIED: 'Đã từ chối',
};

export const CHARGING_SESSION_STATUS_LABELS = {
  NOT_STARTED: 'Chưa bắt đầu',
  CHARGING: 'Đang sạc',
  COMPLETED: 'Hoàn tất',
  INTERRUPTED: 'Gián đoạn / Đóng cưỡng chế',
  PENDING_VERIFICATION: 'Chờ xác minh',
};

export const CHARGING_PAYMENT_STATUS_LABELS = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán (Demo)',
  PARTIALLY_REFUNDED: 'Hoàn một phần',
  REFUNDED: 'Đã hoàn tiền',
  PARTIALLY_DEDUCTED: 'Khấu trừ một phần cọc',
  FULLY_DEDUCTED: 'Khấu trừ toàn bộ cọc',
  FAILED: 'Thanh toán thất bại',
};

export const CONTRACT_STATUS_LABELS = {
  PENDING: 'Chờ nhận xe',
  ACTIVE: 'Đang thuê',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DENIED: 'Đã từ chối',
  VIOLATED: 'Vi phạm',
};

export const PAYMENT_TYPE_LABELS = {
  RENTAL_CONTRACT: 'Thuê xe',
  CHARGING_BOOKING: 'Trạm sạc',
  DEPOSIT: 'Tiền cọc',
};

export const FEEDBACK_TYPE_LABELS = {
  REVIEW: 'Đánh giá',
  COMPLAINT: 'Khiếu nại',
};
