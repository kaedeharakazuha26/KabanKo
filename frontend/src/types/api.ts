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

export type TransactionType = 'CASH_IN' | 'TRANSFER';
export type TransactionStatus = 'COMPLETED' | 'FAILED';
export type TransactionDirection = 'CASH_IN' | 'INCOMING' | 'OUTGOING';
export type TransactionFilter = 'ALL' | 'CASH_IN' | 'INCOMING' | 'OUTGOING';

export type SecurityEventType =
  | 'REGISTER'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_ACTIVATED'
  | 'ACCOUNT_DEACTIVATED';

export interface TransactionHistoryItemDto {
  referenceNumber: string;
  type: TransactionType;
  direction: TransactionDirection;
  amount: number | string;
  balanceAfter: number | string;
  counterpartyAccountNumber: string | null;
  counterpartyName: string;
  note: string | null;
  status: TransactionStatus;
  createdAt: string;
}

export interface DashboardResponse {
  accountNumber: string;
  balance: number | string;
  accountStatus: AccountStatus;
  totalCashIn: number | string;
  totalTransferredOut: number | string;
  totalReceivedIn: number | string;
  recentTransactions: TransactionHistoryItemDto[];
}

export interface RecipientLookupResponse {
  accountNumber: string;
  recipientName: string;
}

export interface TransactionReceipt {
  referenceNumber: string;
  type: TransactionType;
  amount: number | string;
  balanceAfter: number | string;
  counterpartyAccountNumber: string | null;
  counterpartyName: string | null;
  note: string | null;
  status: TransactionStatus;
  createdAt: string;
  wittyMessage: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface SecurityLogDto {
  id: number;
  eventType: SecurityEventType;
  usernameAttempted: string;
  ipAddress: string | null;
  details: string | null;
  createdAt: string;
}

export interface CashInPayload {
  amount: string;
  note?: string;
}

export interface TransferPayload {
  recipientAccountNumber: string;
  amount: string;
  note?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
