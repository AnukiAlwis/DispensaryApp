import apiClient from './apiClient';

// TypeScript interfaces matching backend DTOs
export interface LoginRequest {
  username: string;
  password: string;
  tenantCode: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface UserDto {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  roles: string[];
  permissions: string[];
  displayPosition?: string;
  doctorCharge?: number;
  tenantId?: string;
  createdAt?: string;
  updatedAt?: string;
  /** True: the user must choose a new password before using the app. */
  mustChangePassword?: boolean;
  /** Who last reset the password and when (only while a change is required after an admin reset). */
  passwordResetBy?: string;
  passwordResetAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

export const login = async (username: string, password: string, tenantCode: string): Promise<AuthResponse> => {
  // The login page shows the error itself, so no global snackbar
  const res = await apiClient.post('/api/auth/login', { username, password, tenantCode }, { suppressSnackbar: true });
  return res.data;
};

export const refresh = async (refreshToken: string): Promise<AuthResponse> => {
  const res = await apiClient.post('/api/auth/refresh', { refreshToken });
  return res.data;
};

export const logout = async (refreshToken: string): Promise<void> => {
  await apiClient.post('/api/auth/logout', { refreshToken });
};

export const getMe = async (): Promise<UserDto> => {
  const res = await apiClient.get('/api/auth/me');
  return res.data;
};

export const changePassword = async (currentPassword: string, newPassword: string): Promise<AuthResponse> => {
  const res = await apiClient.post('/api/auth/change-password', { currentPassword, newPassword });
  return res.data;
};

/** The Redux user details for a user returned by login, refresh, change-password or /me. */
export const toUserDetails = (user: UserDto) => ({
  id: user.id,
  username: user.username,
  fullName: user.fullName,
  email: user.email ?? '',
  phone: user.phone ?? '',
  roles: user.roles || [],
  permissions: user.permissions || [],
  displayPosition: user.displayPosition,
  doctorCharge: user.doctorCharge,
  tenantId: user.tenantId,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  mustChangePassword: Boolean(user.mustChangePassword),
  passwordResetBy: user.passwordResetBy,
  passwordResetAt: user.passwordResetAt,
});

/** Paths the backend sends to the refresh-on-401 logic never: a 401 there is the answer itself. */
export const AUTH_PATHS_WITHOUT_REFRESH = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'];
