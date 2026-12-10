/**
 * Phase 0: Security Rules Dirty Dozen Verification Suite
 * Verifies that all 12 adversarial payloads in security_spec.md return PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Owner Privilege Escalation',
    collectionPath: '/users/attacker_1',
    operation: 'create',
    auth: { uid: 'attacker_1', email: 'student@example.com', email_verified: true },
    payload: {
      uid: 'attacker_1',
      name: 'Malicious Student',
      email: 'student@example.com',
      mobile: '9876543210',
      role: 'owner',
      gender: 'Boys',
      photoUrl: '',
      studentId: 'stu_1'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoofing',
    collectionPath: '/rooms/room_101',
    operation: 'create',
    auth: { uid: 'spoof_admin', email: 'reddytest39@gmail.com', email_verified: false },
    payload: {
      id: 'room_101',
      roomNumber: '101',
      floorNumber: 1,
      category: 'Boys',
      bedCapacity: 2,
      occupiedBeds: 0,
      availableBeds: 2,
      monthlyRent: 8500,
      status: 'Available',
      ownerId: 'spoof_admin'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Student Update',
    collectionPath: '/students/stu_1',
    operation: 'update',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      mobile: '9876543211',
      isVerified: true
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'PII Leak via Cross-Student Read',
    collectionPath: '/students/stu_2',
    operation: 'get',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Orphaned Payment Creation',
    collectionPath: '/payments/pay_999',
    operation: 'create',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      id: 'pay_999',
      rentId: 'non_existent_rent_id',
      studentId: 'non_existent_student_id',
      userId: 'user_stu_1',
      studentName: 'Arjun',
      roomNumber: '101',
      paymentMonth: '2026-12',
      amount: 8500,
      paymentMethod: 'UPI',
      gatewayProvider: 'Razorpay',
      transactionId: 'pay_RZP999',
      gatewayOrderId: 'order_999',
      gatewaySignature: 'sig_999',
      status: 'Success',
      paymentDate: '2026-12-09',
      receiptNumber: 'RPG-999',
      recordedBy: 'user_stu_1'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'Broken Rent Arithmetic Invariant (remainingBalance != monthlyRent - amountPaid)',
    collectionPath: '/monthly_rent/rent_1',
    operation: 'update',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      amountPaid: 4000,
      remainingBalance: 0,
      paymentStatus: 'Paid',
      lastPaymentDate: '2026-12-09'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'ID Poisoning Guard on Overlong ID',
    collectionPath: `/complaints/${'a'.repeat(160)}`,
    operation: 'create',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Value Poisoning on Whitelisted Update Field',
    collectionPath: '/students/stu_1',
    operation: 'update',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      photoUrl: 'https://example.com/' + 'x'.repeat(1000)
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Immortal Field Mutation (createdAt / userId)',
    collectionPath: '/complaints/cmp_1',
    operation: 'update',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      userId: 'other_user',
      title: 'Changed owner'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Terminal State Bypass on Resolved Complaint',
    collectionPath: '/complaints/cmp_resolved',
    operation: 'update',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      description: 'Re-opening resolved complaint without admin permission'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Forged Client Timestamp on Creation',
    collectionPath: '/complaints/cmp_forged_time',
    operation: 'create',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    payload: {
      createdAt: '2020-01-01T00:00:00Z'
    },
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Cross-Tenant List Scraping on Payments',
    collectionPath: '/payments',
    operation: 'list',
    auth: { uid: 'user_stu_1', email: 'stu1@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED'
  }
];
