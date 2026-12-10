import { Timestamp } from 'firebase/firestore';

export type UserRole = 'owner' | 'student';
export type GenderCategory = 'Boys' | 'Girls';
export type RoomStatus = 'Available' | 'Full' | 'Maintenance';
export type StudentStatus = 'Active' | 'Notice Period' | 'Vacated';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Pending';
export type PaymentMethod = 'UPI' | 'Credit Card' | 'Debit Card' | 'Net Banking' | 'Cash';
export type ComplaintCategory =
  | 'Plumbing & Water'
  | 'Electrical & AC'
  | 'Wi-Fi & Internet'
  | 'Food & Mess'
  | 'Housekeeping'
  | 'Security & Other';
export type ComplaintStatus = 'Open' | 'In Progress' | 'Resolved';
export type NotificationType =
  | 'Before Due Date'
  | 'On Due Date'
  | 'Overdue Alert'
  | 'Payment Confirmation'
  | 'Complaint Update';

export type ExpenseCategory =
  | 'Electricity Bill'
  | 'Water & Tanker'
  | 'Wi-Fi & Internet'
  | 'Staff Salary'
  | 'Property Maintenance'
  | 'Groceries & Mess'
  | 'Security & CCTV'
  | 'Other Operating Cost';

export type ExpensePaymentMethod = 'UPI' | 'Bank Transfer' | 'Cash' | 'Credit Card' | 'Cheque';

export type OwnerNavTab =
  | 'dashboard'
  | 'rooms'
  | 'students'
  | 'rent'
  | 'expenses'
  | 'reports'
  | 'profile';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  gender: 'Boys' | 'Girls' | 'Other';
  photoUrl: string;
  studentId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PgSettings {
  id: string;
  pgName: string;
  ownerName: string;
  ownerMobile: string;
  ownerEmail: string;
  upiId: string;
  totalRoomsTarget: number;
  boysRoomsTarget: number;
  girlsRoomsTarget: number;
  defaultDueDay: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Room {
  id: string;
  roomNumber: string;
  floorNumber: number;
  category: GenderCategory;
  bedCapacity: number;
  occupiedBeds: number;
  availableBeds: number;
  monthlyRent: number;
  status: RoomStatus;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  userId: string;
  fullName: string;
  mobile: string;
  email: string;
  photoUrl: string;
  gender: GenderCategory;
  roomId: string;
  roomNumber: string;
  bedNumber: string;
  joiningDate: string;
  monthlyRent: number;
  advanceAmount: number;
  rentDueDate: string;
  status: StudentStatus;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Booking {
  id: string;
  studentId: string;
  userId: string;
  studentName: string;
  roomId: string;
  roomNumber: string;
  bedNumber: string;
  category: GenderCategory;
  joiningDate: string;
  monthlyRent: number;
  advancePaid: number;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MonthlyRent {
  id: string;
  studentId: string;
  userId: string;
  studentName: string;
  roomNumber: string;
  gender: GenderCategory;
  paymentMonth: string; // YYYY-MM
  monthLabel: string;   // e.g. December 2026
  dueDate: string;      // YYYY-MM-DD
  monthlyRent: number;
  amountPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  lastPaymentDate: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Payment {
  id: string;
  rentId: string;
  studentId: string;
  userId: string;
  studentName: string;
  roomNumber: string;
  paymentMonth: string;
  amount: number;
  paymentMethod: PaymentMethod;
  gatewayProvider: 'Razorpay' | 'Owner Cash Desk';
  transactionId: string;
  gatewayOrderId: string;
  gatewaySignature: string;
  status: 'Success' | 'Failed' | 'Pending';
  paymentDate: string;
  receiptNumber: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  expenseMonth: string; // YYYY-MM
  paymentMethod: ExpensePaymentMethod;
  vendorName: string; // Vendor or staff name
  receiptNumber?: string;
  notes?: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Complaint {
  id: string;
  studentId: string;
  userId: string;
  studentName: string;
  roomNumber: string;
  title: string;
  category: ComplaintCategory;
  description: string;
  photoUrl: string;
  complaintDate: string;
  status: ComplaintStatus;
  ownerResolutionNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PgNotification {
  id: string;
  studentId: string;
  userId: string;
  studentName: string;
  roomNumber: string;
  type: NotificationType;
  title: string;
  message: string;
  paymentMonth: string;
  isRead: boolean;
  sentBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const ASSETS = {
  HERO_EXTERIOR: '/src/assets/images/royal_pg_exterior_1796879533377.jpg',
  ROOM_BOYS: '/src/assets/images/room_boys_suite_1796879536109.jpg',
  ROOM_GIRLS: '/src/assets/images/room_girls_suite_1796879534494.jpg',
  OWNER_AVATAR: '/src/assets/images/owner_avatar_1796879535806.jpg',
};
