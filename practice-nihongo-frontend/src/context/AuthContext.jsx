import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { message } from 'antd';

import { API_BASE_URL } from '../config';
import { clearSession, refreshSession, SESSION_CHANGED } from '../api/authSession';

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

const parseJwt = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
};


export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [messageApi, contextHolder] = message.useMessage();

  const API_URL = `${API_BASE_URL}/auth`;

  useEffect(() => {
    const userStr = localStorage.getItem('nihongo_user');
    const token = localStorage.getItem('nihongo_token');

    if (userStr && token) {
      try {
        const user = JSON.parse(userStr);
        // Giải mã Token để lấy quyền thực sự từ Server, tránh việc user tự sửa localStorage
        const decodedToken = parseJwt(token);
        if (decodedToken && decodedToken.role) {
          user.role = decodedToken.role;
        }
        setCurrentUser(user);
      } catch (e) {
        console.error("Lỗi parse user data", e);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const syncSession = () => {
      try {
        const saved = localStorage.getItem('nihongo_user');
        setCurrentUser(saved && localStorage.getItem('nihongo_token') ? JSON.parse(saved) : null);
      } catch {
        setCurrentUser(null);
      }
    };
    const handleStorage = (event) => {
      if (event.key === null || event.key === 'nihongo_user') syncSession();
    };
    window.addEventListener(SESSION_CHANGED, syncSession);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(SESSION_CHANGED, syncSession);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Đăng nhập thất bại');
      }

      const data = await response.json();
      const user = { id: data.id, name: data.name, email: data.email, role: data.role, jlptLevel: data.jlptLevel || 'N3' };

      setCurrentUser(user);
      localStorage.setItem('nihongo_user', JSON.stringify(user));
      localStorage.setItem('nihongo_token', data.token);
      localStorage.setItem('nihongo_refresh_token', data.refreshToken);

      messageApi.success({
        content: `Chào mừng trở lại, ${user.name}!`,
        duration: 3,
        style: { marginTop: '10vh' }
      });
      return user;
    } catch (error) {
      throw error;
    }
  };

  const register = async (name, email, password, jlptLevel = 'N3') => {
    try {
      const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, jlptLevel }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Đăng ký thất bại');
      }

      const data = await response.json();
      
      if (data.requiresVerification) {
        messageApi.success({
          content: data.message || 'Vui lòng kiểm tra email để nhận mã xác thực.',
          duration: 3,
          style: { marginTop: '10vh' }
        });
        return data; // Return data so frontend can show OTP screen
      }
      
      // Fallback for old behavior (if no email verification)
      const user = { id: data.id, name: data.name, email: data.email, role: data.role, jlptLevel: data.jlptLevel || 'N3' };

      setCurrentUser(user);
      localStorage.setItem('nihongo_user', JSON.stringify(user));
      localStorage.setItem('nihongo_token', data.token);
      localStorage.setItem('nihongo_refresh_token', data.refreshToken);

      messageApi.success({
        content: `Đăng ký thành công! Chào ${user.name}`,
        duration: 3,
        style: { marginTop: '10vh' }
      });
      return user;
    } catch (error) {
      throw error;
    }
  };

  const verifyEmail = async (email, otp) => {
    try {
      const response = await fetch(`${API_URL}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Xác thực thất bại');
      }

      const data = await response.json();
      const user = { id: data.id, name: data.name, email: data.email, role: data.role, jlptLevel: data.jlptLevel || 'N3' };

      setCurrentUser(user);
      localStorage.setItem('nihongo_user', JSON.stringify(user));
      localStorage.setItem('nihongo_token', data.token);
      localStorage.setItem('nihongo_refresh_token', data.refreshToken);

      messageApi.success({
        content: `Xác thực thành công! Chào mừng ${user.name}`,
        duration: 3,
        style: { marginTop: '10vh' }
      });
      return user;
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    clearSession();
    messageApi.info({
      content: 'Bạn đã đăng xuất.',
      duration: 2,
      style: { marginTop: '10vh' }
    });
  };

  const forgotPassword = async (email) => {
    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Yêu cầu khôi phục mật khẩu thất bại');
      }
      const data = await response.json();
      messageApi.success(data.message || 'OTP đã được gửi');
      return true;
    } catch (error) {
      throw error;
    }
  };

  const resetPassword = async (email, otp, newPassword) => {
    try {
      const response = await fetch(`${API_URL}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword }),
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Đặt lại mật khẩu thất bại');
      }
      const data = await response.json();
      messageApi.success(data.message || 'Đặt lại mật khẩu thành công');
      return true;
    } catch (error) {
      throw error;
    }
  };

  const updateProfile = async (name, password, jlptLevel) => {
    try {
      const token = localStorage.getItem('nihongo_token');
      const response = await fetchWithAuth(`${API_BASE_URL}/users/${currentUser.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name,
          password,
          email: currentUser.email,
          role: currentUser.role,
          jlptLevel
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Cập nhật thông tin thất bại');
      }

      const data = await response.json();
      const updatedUser = {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        jlptLevel: data.jlptLevel || 'N3'
      };

      setCurrentUser(updatedUser);
      localStorage.setItem('nihongo_user', JSON.stringify(updatedUser));

      messageApi.success({
        content: 'Cập nhật thông tin hồ sơ thành công!',
        duration: 3,
        style: { marginTop: '10vh' }
      });
      return updatedUser;
    } catch (error) {
      throw error;
    }
  };

  const deleteAccount = async () => {
    try {
      const token = localStorage.getItem('nihongo_token');
      const response = await fetchWithAuth(`${API_BASE_URL}/users/${currentUser.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Xóa tài khoản thất bại');
      }

      // Clear local authentication state
      clearSession();

      messageApi.success({
        content: 'Tài khoản của bạn đã được xóa hoàn toàn.',
        duration: 3,
        style: { marginTop: '10vh' }
      });
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const fetchWithAuth = useCallback(async (url, options = {}) => {
    let token = localStorage.getItem('nihongo_token');

    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`
    };

    let response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      try {
        token = await refreshSession(token);
        headers['Authorization'] = `Bearer ${token}`;
        response = await fetch(url, { ...options, headers });
      } catch (err) {
        // Surface temporary errors without treating them as an invalid session.
        throw err;
      }
    }

      if (response.status === 429) {
        try {
          const errorText = await response.clone().text();
          messageApi.error({
            content: errorText || 'Bạn đã vượt quá giới hạn sử dụng AI hôm nay!',
            duration: 5,
            style: { marginTop: '10vh' }
          });
        } catch (err) {}
      }

      return response;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = {
    currentUser,
    login,
    register,
    verifyEmail,
    logout,
    forgotPassword,
    resetPassword,
    updateProfile,
    fetchWithAuth
  };

  return (
    <AuthContext.Provider value={value}>
      {contextHolder}
      {!loading && children}
    </AuthContext.Provider>
  );
};
