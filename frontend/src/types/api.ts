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
  avatarId?: string;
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
  email: string;
  password: string;
  mobileNumber: string;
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

export type TransactionType = 'CASH_IN' | 'TRANSFER' | 'REVERSAL';
export type TransactionStatus = 'COMPLETED' | 'FAILED';
export type TransactionDirection = 'CASH_IN' | 'INCOMING' | 'OUTGOING' | 'REVERSAL';
export type TransactionFilter = 'ALL' | 'CASH_IN' | 'INCOMING' | 'OUTGOING';

export type SecurityEventType =
  | 'REGISTER'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_ACTIVATED'
  | 'ACCOUNT_DEACTIVATED'
  | 'TRANSACTION_REVERSED';

export type ReportCategory =
  | 'WRONG_TRANSFER'
  | 'DUPLICATE_DEDUCTION'
  | 'MISSING_CASH_IN'
  | 'UNAUTHORIZED_ACTIVITY'
  | 'LOGIN_OR_SECURITY'
  | 'OTHER';

export type ReportStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
export type AdminReportStatusFilter = 'ALL' | ReportStatus;

export interface CreateProblemReportPayload {
  category: ReportCategory;
  title: string;
  description: string;
  transactionReference?: string;
}

export interface ProblemReportDto {
  id: number;
  category: ReportCategory;
  title: string;
  description: string;
  transactionReference: string | null;
  status: ReportStatus;
  adminNote: string | null;
  resolvedByUsername?: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AdminNotificationType = 'NEW_REPORT' | 'NEW_USER';

export interface AdminNotificationDto {
  id: number;
  type: AdminNotificationType;
  title: string;
  message: string;
  referenceId: string | null;
  read: boolean;
  createdAt: string;
}

export interface AdminNotificationsResponse {
  unreadCount: number;
  items: AdminNotificationDto[];
}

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

export interface RecentContactDto {
  accountNumber: string;
  firstName: string;
  fullName: string;
  avatarId: string;
  lastTransactionAt: string;
  transactionCount: number;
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

export interface AdminDashboardResponse {
  totalUsers: number;
  activeUsers: number;
  disabledUsers: number;
  totalSystemBalance: number | string;
  totalCashInVolume: number | string;
  totalTransferVolume: number | string;
  totalTransactions: number;
}

export type AdminReportPeriod = 'daily' | 'monthly';

export interface ReportBucketDto {
  label: string;
  transactionCount: number;
  cashInVolume: number | string;
  transferVolume: number | string;
}

export interface AdminReportResponse {
  period: AdminReportPeriod;
  timezone: string;
  buckets: ReportBucketDto[];
}

export type AdminUserStatusFilter = 'ALL' | AccountStatus;

export interface AdminUserSummaryDto {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  accountNumber: string | null;
  balance: number | string | null;
  status: AccountStatus;
  createdAt: string;
}

export interface AdminUserDetailDto {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  accountNumber: string | null;
  balance: number | string | null;
  status: AccountStatus;
  createdAt: string;
  recentTransactions: TransactionHistoryItemDto[];
  recentSecurityLogs: SecurityLogDto[];
}

export interface UpdateUserStatusPayload {
  status: AccountStatus;
}

export type AdminTransactionTypeFilter = 'ALL' | TransactionType;

export interface AdminTransactionDto {
  referenceNumber: string;
  type: TransactionType;
  sourceAccountNumber: string | null;
  sourceOwnerName: string | null;
  destinationAccountNumber: string;
  destinationOwnerName: string;
  amount: number | string;
  status: TransactionStatus;
  note: string | null;
  createdAt: string;
  reversed: boolean;
  reversalReferenceNumber: string | null;
  reversedTransactionId: number | null;
  reversedReferenceNumber: string | null;
}

export interface ReverseTransactionPayload {
  reason?: string;
  reportId?: number;
}

export interface AdminProblemReportDto {
  id: number;
  reporterUserId: number;
  reporterName: string;
  reporterEmail: string;
  reporterAccountNumber: string | null;
  category: ReportCategory;
  title: string;
  description: string;
  transactionReference: string | null;
  attachedTransaction: AdminTransactionDto | null;
  status: ReportStatus;
  adminNote: string | null;
  resolvedByUsername: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProblemReportStatusPayload {
  status: ReportStatus;
  adminNote?: string;
}
