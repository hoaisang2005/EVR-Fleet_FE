import apiClient from './api/axios';
import { ENDPOINTS } from './api/endpoints';

export const authService = {
  register: async (userData, personalIdImage, licenseImage) => {
    const formData = new FormData();
    Object.keys(userData).forEach((key) => {
      if (userData[key] !== undefined && userData[key] !== null) {
        formData.append(key, userData[key]);
      }
    });
    if (personalIdImage) formData.append('personalIdImage', personalIdImage);
    if (licenseImage) formData.append('licenseImage', licenseImage);

    return apiClient.post(ENDPOINTS.REGISTER, formData);
  },

  login: async (email, password) => {
    const response = await apiClient.post(ENDPOINTS.LOGIN, { email, password });
    if (response.token) {
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));
    }
    return response;
  },

  getMe: async () => {
    return apiClient.get(ENDPOINTS.GET_ME);
  },

  resendVerification: async (email) => {
    return apiClient.post(ENDPOINTS.RESEND_VERIFICATION, { email });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      return null;
    }
  },

  isAuthenticated: () => {
    return !!localStorage.getItem('token');
  },
};

