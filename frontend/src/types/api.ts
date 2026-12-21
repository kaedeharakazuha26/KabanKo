export type UserRole = 'CUSTOMER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'DISABLED';

export interface UserProfileDto {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  accountNumber: string | null;
  balance: number | string | null;
  accountStatus: AccountStatus | null;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  tokenType: 'Bearer' | string;
  user: UserProfileDto;
  message: string;
  wittyMessage: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
}

export interface LogoutResponse {
  message: string;
  wittyMessage: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  wittyMessage?: string;
  fieldErrors?: Record<string, string>;
}

export interface ExtractedApiError {
  message: string;
  wittyMessage?: string;
  status?: number;
  fieldErrors?: Record<string, string>;
}
