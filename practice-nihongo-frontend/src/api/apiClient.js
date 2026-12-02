import axios from 'axios';

import { API_BASE_URL } from '../config.js';
import { refreshSession } from './authSession.js';

const baseURL = API_BASE_URL;

const apiClient = axios.create({
  baseURL: baseURL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add Token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('nihongo_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);
// Response interceptor to handle token expiration and automatic refreshing
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry
        && !originalRequest.url?.includes('/auth/')) {
      originalRequest._retry = true;
      const failedToken = originalRequest.headers?.Authorization?.replace(/^Bearer /, '');
      const token = await refreshSession(failedToken);
      originalRequest.headers.Authorization = `Bearer ${token}`;
      return apiClient(originalRequest);
    }

    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export default apiClient;
