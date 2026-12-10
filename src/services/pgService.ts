import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  ASSETS,
  Booking,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  GenderCategory,
  MonthlyRent,
  NotificationType,
  Payment,
  PaymentMethod,
  PaymentStatus,
  PgNotification,
  PgSettings,
  Room,
  Student,
  UserProfile,
} from '../types';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

// ============================================================================
// Reactive Isomorphic PG Store (Zero Example Names or Fake Resident Records)
// ============================================================================
export interface LocalPgStoreState {
  users: Record<string, UserProfile>;
  pgSettings: PgSettings;
  rooms: Room[];
  students: Student[];
  bookings: Booking[];
  rents: MonthlyRent[];
  payments: Payment[];
  expenses: Expense[];
  complaints: Complaint[];
  notifications: PgNotification[];
}

const LOCAL_PG_STORE_KEY = 'royal_pg_clean_store_v3';
const LEGACY_PURGE_FLAG_KEY = 'royal_pg_firestore_legacy_examples_purged_v3';
const storeListeners = new Set<(state: LocalPgStoreState) => void>();

// Remove old v1 store containing example records
try {
  localStorage.removeItem('royal_pg_isomorphic_store_v1');
} catch {
  // ignore
}

function buildDefaultInitialStore(ownerUid = 'owner_default'): LocalPgStoreState {
  const pgSettings: PgSettings = {
    id: 'default',
    pgName: 'Royal PG',
    ownerName: auth.currentUser?.displayName || '',
    ownerMobile: '',
    ownerEmail: auth.currentUser?.email || '',
    upiId: '',
    totalRoomsTarget: 20,
    boysRoomsTarget: 15,
    girlsRoomsTarget: 5,
    defaultDueDay: 5,
    updatedBy: ownerUid,
  };

  // Initial PG configuration: 20 Total Rooms (15 Boys Rooms + 5 Girls Rooms), all starting with 0 occupied beds
  const rooms: Room[] = [];
  for (let i = 1; i <= 15; i++) {
    const floor = Math.ceil(i / 5);
    const roomNum = `${floor}0${((i - 1) % 5) + 1}B`;
    const capacity = 2;
    rooms.push({
      id: `room_boys_${i}`,
      roomNumber: roomNum,
      floorNumber: floor,
      category: 'Boys',
      bedCapacity: capacity,
      occupiedBeds: 0,
      availableBeds: capacity,
      monthlyRent: 8000,
      status: 'Available',
      ownerId: ownerUid,
    });
  }

  for (let g = 1; g <= 5; g++) {
    const floor = 4;
    const roomNum = `40${g}G`;
    const capacity = 2;
    rooms.push({
      id: `room_girls_${g}`,
      roomNumber: roomNum,
      floorNumber: floor,
      category: 'Girls',
      bedCapacity: capacity,
      occupiedBeds: 0,
      availableBeds: capacity,
      monthlyRent: 8500,
      status: 'Available',
      ownerId: ownerUid,
    });
  }

  return {
    users: {},
    pgSettings,
    rooms,
    students: [],
    bookings: [],
    rents: [],
    payments: [],
    expenses: [],
    complaints: [],
    notifications: [],
  };
}

export function getLocalPgStore(): LocalPgStoreState {
  try {
    const raw = localStorage.getItem(LOCAL_PG_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalPgStoreState;
      if (parsed && Array.isArray(parsed.rooms)) {
        if (!Array.isArray(parsed.expenses)) {
          parsed.expenses = [];
        }
        if (parsed.pgSettings) {
          if (parsed.pgSettings.ownerMobile === '+91 00000 00000') {
            parsed.pgSettings.ownerMobile = '';
          }
          if (parsed.pgSettings.upiId === 'royalpg@upi') {
            parsed.pgSettings.upiId = '';
          }
          if (
            parsed.pgSettings.ownerName === 'PG Owner' ||
            parsed.pgSettings.ownerName === 'Vikramaditya Reddy'
          ) {
            parsed.pgSettings.ownerName = auth.currentUser?.displayName || '';
          }
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const initial = buildDefaultInitialStore();
  try {
    localStorage.setItem(LOCAL_PG_STORE_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function updateLocalPgStore(updater: (prev: LocalPgStoreState) => LocalPgStoreState): LocalPgStoreState {
  const prev = getLocalPgStore();
  const next = updater(prev);
  try {
    localStorage.setItem(LOCAL_PG_STORE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  storeListeners.forEach((listener) => listener(next));
  return next;
}

export function subscribeLocalPgStore(
  listener: (state: LocalPgStoreState) => void
): () => void {
  storeListeners.add(listener);
  listener(getLocalPgStore());
  return () => {
    storeListeners.delete(listener);
  };
}

function canUseFirestoreAdmin(): boolean {
  return Boolean(
    auth.currentUser &&
      auth.currentUser.email &&
      auth.currentUser.email.toLowerCase() === 'reddytest39@gmail.com'
  );
}

// ============================================================================
// User Profile & PG Configuration
// ============================================================================
export async function ensureUserProfile(params: {
  uid: string;
  name: string;
  email: string;
  mobile?: string;
  preferredRole?: 'owner' | 'student';
}): Promise<UserProfile> {
  const path = 'users';
  const resolvedRole: 'owner' | 'student' = params.preferredRole || 'owner';

  const localStore = getLocalPgStore();
  const existingLocal = localStore.users[params.uid];

  const newProfile: UserProfile = existingLocal
    ? { ...existingLocal, role: resolvedRole }
    : {
        uid: params.uid,
        name: (params.name || params.email.split('@')[0] || 'User').slice(0, 100),
        email: (params.email || 'user@royalpg.in').slice(0, 160),
        mobile:
          params.mobile && params.mobile.length >= 10
            ? params.mobile.slice(0, 20)
            : '',
        role: resolvedRole,
        gender: 'Boys',
        photoUrl: resolvedRole === 'owner' ? ASSETS.OWNER_AVATAR : '',
        studentId: '',
      };

  updateLocalPgStore((prev) => ({
    ...prev,
    users: { ...prev.users, [params.uid]: newProfile },
  }));

  if (auth.currentUser && auth.currentUser.uid === params.uid) {
    try {
      const userRef = doc(db, path, params.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      await setDoc(userRef, {
        ...newProfile,
        role:
          auth.currentUser.email?.toLowerCase() === 'reddytest39@gmail.com'
            ? resolvedRole
            : 'student',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Fallback to local profile
    }
  }

  return newProfile;
}

export async function updateUserProfileRecord(
  uid: string,
  updates: {
    name: string;
    mobile: string;
    gender: 'Boys' | 'Girls' | 'Other';
    photoUrl: string;
    studentId: string;
  }
): Promise<void> {
  updateLocalPgStore((prev) => {
    const existing = prev.users[uid];
    if (!existing) return prev;
    return {
      ...prev,
      users: {
        ...prev.users,
        [uid]: {
          ...existing,
          name: updates.name.slice(0, 100),
          mobile: updates.mobile.slice(0, 20),
          gender: updates.gender,
          photoUrl: updates.photoUrl.slice(0, 500),
          studentId: updates.studentId.slice(0, 128),
        },
      },
    };
  });

  if (auth.currentUser && auth.currentUser.uid === uid) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        name: updates.name.slice(0, 100),
        mobile: updates.mobile.slice(0, 20),
        gender: updates.gender,
        photoUrl: updates.photoUrl.slice(0, 500),
        studentId: updates.studentId.slice(0, 128),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Handled by local store
    }
  }
}

export async function ensurePgSettings(ownerUid: string): Promise<PgSettings> {
  const localSettings = getLocalPgStore().pgSettings;
  if (canUseFirestoreAdmin()) {
    try {
      const ref = doc(db, 'pg_settings', 'default');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as PgSettings;
        // If legacy example ownerName is present in Firestore, replace it with clean settings
        if (data.ownerName === 'Vikramaditya Reddy' || data.ownerName === 'PG Owner') {
          const cleaned: PgSettings = {
            ...data,
            pgName: 'Royal PG',
            ownerName: auth.currentUser?.displayName || '',
            ownerMobile: data.ownerMobile === '+91 00000 00000' ? '' : (data.ownerMobile || ''),
            ownerEmail: auth.currentUser?.email || '',
            upiId: data.upiId === 'royalpg@upi' ? '' : (data.upiId || ''),
            updatedBy: auth.currentUser!.uid,
          };
          await updateDoc(ref, {
            pgName: cleaned.pgName,
            ownerName: cleaned.ownerName,
            ownerMobile: cleaned.ownerMobile,
            ownerEmail: cleaned.ownerEmail,
            upiId: cleaned.upiId,
            updatedBy: auth.currentUser!.uid,
            updatedAt: serverTimestamp(),
          });
          updateLocalPgStore((prev) => ({ ...prev, pgSettings: cleaned }));
          return cleaned;
        }
        updateLocalPgStore((prev) => ({ ...prev, pgSettings: data }));
        return data;
      }
      const initialSettings: PgSettings = {
        ...localSettings,
        ownerName: auth.currentUser?.displayName || 'PG Owner',
        ownerEmail: auth.currentUser?.email || 'owner@royalpg.in',
        updatedBy: auth.currentUser!.uid,
      };
      await setDoc(ref, {
        ...initialSettings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return initialSettings;
    } catch {
      return localSettings;
    }
  }
  return { ...localSettings, updatedBy: ownerUid };
}

export async function updatePgSettingsRecord(
  ownerUid: string,
  updates: Omit<PgSettings, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const boys = Number(updates.boysRoomsTarget);
  const girls = Number(updates.girlsRoomsTarget);
  const total = boys + girls;

  const updatedSettings: PgSettings = {
    id: 'default',
    pgName: updates.pgName.slice(0, 100),
    ownerName: updates.ownerName.slice(0, 100),
    ownerMobile: updates.ownerMobile.slice(0, 20),
    ownerEmail: updates.ownerEmail.slice(0, 160),
    upiId: updates.upiId.slice(0, 100),
    totalRoomsTarget: total,
    boysRoomsTarget: boys,
    girlsRoomsTarget: girls,
    defaultDueDay: Math.min(28, Math.max(1, Number(updates.defaultDueDay))),
    updatedBy: ownerUid,
  };

  updateLocalPgStore((prev) => ({
    ...prev,
    pgSettings: updatedSettings,
  }));

  if (canUseFirestoreAdmin()) {
    try {
      await updateDoc(doc(db, 'pg_settings', 'default'), {
        pgName: updatedSettings.pgName,
        ownerName: updatedSettings.ownerName,
        ownerMobile: updatedSettings.ownerMobile,
        ownerEmail: updatedSettings.ownerEmail,
        upiId: updatedSettings.upiId,
        totalRoomsTarget: updatedSettings.totalRoomsTarget,
        boysRoomsTarget: updatedSettings.boysRoomsTarget,
        girlsRoomsTarget: updatedSettings.girlsRoomsTarget,
        defaultDueDay: updatedSettings.defaultDueDay,
        updatedBy: auth.currentUser!.uid,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Synced locally
    }
  }
}

// ============================================================================
// Initial 20-Room PG Inventory (15 Boys + 5 Girls) & Legacy Example Data Purge
// ============================================================================
const LEGACY_EXAMPLE_STUDENT_IDS = [
  'stu_101',
  'stu_102',
  'stu_103',
  'stu_104',
  'stu_201',
  'stu_202',
];

export async function seedInitialRoyalPgData(ownerUid: string): Promise<void> {
  getLocalPgStore();

  if (!canUseFirestoreAdmin()) {
    return;
  }

  // 1. Purge any legacy example records that were seeded into Firestore in earlier versions
  try {
    const alreadyPurged = localStorage.getItem(LEGACY_PURGE_FLAG_KEY) === 'true';
    if (!alreadyPurged) {
      const legacyBatch = writeBatch(db);
      for (const stuId of LEGACY_EXAMPLE_STUDENT_IDS) {
        legacyBatch.delete(doc(db, 'students', stuId));
        legacyBatch.delete(doc(db, 'bookings', `bk_${stuId}`));
        legacyBatch.delete(doc(db, 'monthly_rent', `rent_${stuId}_2026_11`));
        legacyBatch.delete(doc(db, 'monthly_rent', `rent_${stuId}_2026_12`));
      }
      for (const payId of ['pay_dec_101', 'pay_dec_102', 'pay_dec_201', 'pay_nov_101']) {
        legacyBatch.delete(doc(db, 'payments', payId));
      }
      for (const cmpId of ['cmp_101', 'cmp_201']) {
        legacyBatch.delete(doc(db, 'complaints', cmpId));
      }
      for (const notifId of ['notif_101', 'notif_103', 'notif_201']) {
        legacyBatch.delete(doc(db, 'notifications', notifId));
      }
      await legacyBatch.commit();

      // Reset occupiedBeds on the initial 20 rooms to 0 if they still had legacy example occupancy
      const roomsSnap = await getDocs(
        query(collection(db, 'rooms'), where('category', 'in', ['Boys', 'Girls']), limit(50))
      );
      if (!roomsSnap.empty) {
        const roomResetBatch = writeBatch(db);
        roomsSnap.docs.forEach((rmDoc) => {
          const rm = rmDoc.data() as Room;
          if (rm.id.startsWith('room_boys_') || rm.id.startsWith('room_girls_')) {
            roomResetBatch.update(doc(db, 'rooms', rm.id), {
              occupiedBeds: 0,
              availableBeds: rm.bedCapacity,
              status: 'Available',
              updatedAt: serverTimestamp(),
            });
          }
        });
        await roomResetBatch.commit();
      }

      localStorage.setItem(LEGACY_PURGE_FLAG_KEY, 'true');
    }
  } catch {
    // Ignore if legacy docs already absent
  }

  // 2. Ensure the 20 empty PG rooms (15 Boys + 5 Girls) exist in Firestore
  try {
    const roomsCheck = await getDocs(
      query(collection(db, 'rooms'), where('category', 'in', ['Boys', 'Girls']), limit(1))
    );
    if (!roomsCheck.empty) {
      return;
    }

    const seedState = buildDefaultInitialStore(auth.currentUser!.uid);
    const batch1 = writeBatch(db);
    for (const rm of seedState.rooms) {
      batch1.set(doc(db, 'rooms', rm.id), {
        ...rm,
        ownerId: auth.currentUser!.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();
  } catch {
    // Handled in local store
  }
  void ownerUid;
}

// ============================================================================
// Room Management CRUD
// ============================================================================
export async function saveRoomRecord(
  ownerUid: string,
  roomData: {
    id?: string;
    roomNumber: string;
    floorNumber: number;
    category: GenderCategory;
    bedCapacity: number;
    occupiedBeds: number;
    monthlyRent: number;
    status?: 'Available' | 'Full' | 'Maintenance';
  },
  isEdit = false
): Promise<void> {
  const id = roomData.id
    ? sanitizeId(roomData.id)
    : sanitizeId(`room_${roomData.roomNumber}_${Date.now()}`);
  const capacity = Math.min(12, Math.max(1, Number(roomData.bedCapacity)));
  const occupied = Math.min(capacity, Math.max(0, Number(roomData.occupiedBeds)));
  const available = capacity - occupied;
  const resolvedStatus =
    roomData.status === 'Maintenance'
      ? 'Maintenance'
      : available === 0
      ? 'Full'
      : 'Available';

  const newRoomObj: Room = {
    id,
    roomNumber: roomData.roomNumber.trim().slice(0, 20),
    floorNumber: Math.min(50, Math.max(0, Number(roomData.floorNumber))),
    category: roomData.category,
    bedCapacity: capacity,
    occupiedBeds: occupied,
    availableBeds: available,
    monthlyRent: Math.min(200000, Math.max(500, Number(roomData.monthlyRent))),
    status: resolvedStatus,
    ownerId: ownerUid,
  };

  updateLocalPgStore((prev) => {
    const exists = prev.rooms.some((r) => r.id === id);
    const nextRooms = exists
      ? prev.rooms.map((r) => (r.id === id ? newRoomObj : r))
      : [...prev.rooms, newRoomObj];
    return { ...prev, rooms: nextRooms };
  });

  if (canUseFirestoreAdmin()) {
    try {
      if (isEdit && roomData.id) {
        await updateDoc(doc(db, 'rooms', id), {
          roomNumber: newRoomObj.roomNumber,
          floorNumber: newRoomObj.floorNumber,
          category: newRoomObj.category,
          bedCapacity: newRoomObj.bedCapacity,
          occupiedBeds: newRoomObj.occupiedBeds,
          availableBeds: newRoomObj.availableBeds,
          monthlyRent: newRoomObj.monthlyRent,
          status: newRoomObj.status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'rooms', id), {
          ...newRoomObj,
          ownerId: auth.currentUser!.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Handled in local store
    }
  }
}

export async function deleteRoomRecord(roomId: string): Promise<void> {
  updateLocalPgStore((prev) => ({
    ...prev,
    rooms: prev.rooms.filter((r) => r.id !== roomId),
  }));

  if (canUseFirestoreAdmin()) {
    try {
      await deleteDoc(doc(db, 'rooms', roomId));
    } catch {
      // Handled in local store
    }
  }
}

// ============================================================================
// Student Management CRUD + Automatic Room Bed Sync & Monthly Rent Account
// ============================================================================
export async function saveStudentWithBookingAndRent(
  ownerUid: string,
  studentInput: {
    id?: string;
    fullName: string;
    mobile: string;
    email: string;
    photoUrl?: string;
    gender: GenderCategory;
    room: Room;
    bedNumber: string;
    joiningDate: string;
    monthlyRent: number;
    advanceAmount: number;
    rentDueDate: string;
    status: 'Active' | 'Notice Period' | 'Vacated';
  },
  isEdit = false
): Promise<void> {
  const stuId = studentInput.id
    ? sanitizeId(studentInput.id)
    : sanitizeId(`stu_${Date.now()}`);

  const cleanMobile = studentInput.mobile.replace(/[^0-9+\-() ]/g, '').slice(0, 20);
  const validMobile = cleanMobile.trim();

  const newStudent: Student = {
    id: stuId,
    userId: ownerUid,
    fullName: studentInput.fullName.trim().slice(0, 100),
    mobile: validMobile,
    email: studentInput.email.trim().slice(0, 160),
    photoUrl: (studentInput.photoUrl || '').slice(0, 500),
    gender: studentInput.gender,
    roomId: studentInput.room.id,
    roomNumber: studentInput.room.roomNumber,
    bedNumber: studentInput.bedNumber.trim().slice(0, 20),
    joiningDate: studentInput.joiningDate.slice(0, 25),
    monthlyRent: Number(studentInput.monthlyRent),
    advanceAmount: Number(studentInput.advanceAmount),
    rentDueDate: studentInput.rentDueDate.slice(0, 25),
    status: studentInput.status,
    ownerId: ownerUid,
  };

  if (isEdit && studentInput.id) {
    updateLocalPgStore((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === stuId ? newStudent : s)),
    }));

    if (canUseFirestoreAdmin()) {
      try {
        await updateDoc(doc(db, 'students', stuId), {
          userId: auth.currentUser!.uid,
          fullName: newStudent.fullName,
          mobile: newStudent.mobile,
          email: newStudent.email,
          photoUrl: newStudent.photoUrl,
          gender: newStudent.gender,
          roomId: newStudent.roomId,
          roomNumber: newStudent.roomNumber,
          bedNumber: newStudent.bedNumber,
          joiningDate: newStudent.joiningDate,
          monthlyRent: newStudent.monthlyRent,
          advanceAmount: newStudent.advanceAmount,
          rentDueDate: newStudent.rentDueDate,
          status: newStudent.status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Handled in local store
      }
    }
    return;
  }

  const bookingId = sanitizeId(`bk_${stuId}`);
  const currentMonth = '2026-12';
  const rentId = sanitizeId(`rent_${stuId}_2026_12`);

  const newBooking: Booking = {
    id: bookingId,
    studentId: stuId,
    userId: ownerUid,
    studentName: newStudent.fullName,
    roomId: studentInput.room.id,
    roomNumber: studentInput.room.roomNumber,
    bedNumber: newStudent.bedNumber,
    category: newStudent.gender,
    joiningDate: newStudent.joiningDate,
    monthlyRent: newStudent.monthlyRent,
    advancePaid: newStudent.advanceAmount,
    status: 'Confirmed',
    ownerId: ownerUid,
  };

  const newRent: MonthlyRent = {
    id: rentId,
    studentId: stuId,
    userId: ownerUid,
    studentName: newStudent.fullName,
    roomNumber: studentInput.room.roomNumber,
    gender: newStudent.gender,
    paymentMonth: currentMonth,
    monthLabel: 'December 2026',
    dueDate: newStudent.rentDueDate,
    monthlyRent: newStudent.monthlyRent,
    amountPaid: 0,
    remainingBalance: newStudent.monthlyRent,
    paymentStatus: 'Pending',
    lastPaymentDate: '',
    ownerId: ownerUid,
  };

  updateLocalPgStore((prev) => {
    const nextRooms = prev.rooms.map((rm) => {
      if (rm.id !== studentInput.room.id) return rm;
      const nextOccupied = Math.min(rm.bedCapacity, rm.occupiedBeds + 1);
      const nextAvailable = rm.bedCapacity - nextOccupied;
      return {
        ...rm,
        occupiedBeds: nextOccupied,
        availableBeds: nextAvailable,
        status: (nextAvailable === 0 ? 'Full' : 'Available') as Room['status'],
      };
    });
    return {
      ...prev,
      rooms: nextRooms,
      students: [newStudent, ...prev.students],
      bookings: [newBooking, ...prev.bookings],
      rents: [newRent, ...prev.rents],
    };
  });

  if (canUseFirestoreAdmin()) {
    try {
      const fbUid = auth.currentUser!.uid;
      await setDoc(doc(db, 'students', stuId), {
        ...newStudent,
        userId: fbUid,
        ownerId: fbUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'bookings', bookingId), {
        ...newBooking,
        userId: fbUid,
        ownerId: fbUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'monthly_rent', rentId), {
        ...newRent,
        userId: fbUid,
        ownerId: fbUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (studentInput.room.availableBeds > 0) {
        const nextOccupied = Math.min(
          studentInput.room.bedCapacity,
          studentInput.room.occupiedBeds + 1
        );
        const nextAvailable = studentInput.room.bedCapacity - nextOccupied;
        await updateDoc(doc(db, 'rooms', studentInput.room.id), {
          occupiedBeds: nextOccupied,
          availableBeds: nextAvailable,
          status: nextAvailable === 0 ? 'Full' : 'Available',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Handled in local store
    }
  }
}

export async function deleteStudentRecord(student: Student, room?: Room): Promise<void> {
  updateLocalPgStore((prev) => {
    const nextRooms = room
      ? prev.rooms.map((rm) => {
          if (rm.id !== room.id) return rm;
          const nextOccupied = Math.max(0, rm.occupiedBeds - 1);
          const nextAvailable = rm.bedCapacity - nextOccupied;
          return {
            ...rm,
            occupiedBeds: nextOccupied,
            availableBeds: nextAvailable,
            status: (nextAvailable === 0 ? 'Full' : 'Available') as Room['status'],
          };
        })
      : prev.rooms;
    return {
      ...prev,
      rooms: nextRooms,
      students: prev.students.filter((s) => s.id !== student.id),
      rents: prev.rents.filter((r) => r.studentId !== student.id),
      payments: prev.payments.filter((p) => p.studentId !== student.id),
      complaints: prev.complaints.filter((c) => c.studentId !== student.id),
      notifications: prev.notifications.filter((n) => n.studentId !== student.id),
    };
  });

  if (canUseFirestoreAdmin()) {
    try {
      await deleteDoc(doc(db, 'students', student.id));
      if (room && room.occupiedBeds > 0) {
        const nextOccupied = Math.max(0, room.occupiedBeds - 1);
        const nextAvailable = room.bedCapacity - nextOccupied;
        await updateDoc(doc(db, 'rooms', room.id), {
          occupiedBeds: nextOccupied,
          availableBeds: nextAvailable,
          status: nextAvailable === 0 ? 'Full' : 'Available',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Handled in local store
    }
  }
}

// ============================================================================
// Monthly Rent & Verified Payment Recording (Razorpay Online + Owner Cash Desk)
// ============================================================================
export async function recordVerifiedRentPayment(params: {
  rent: MonthlyRent;
  payAmount: number;
  paymentMethod: PaymentMethod;
  gatewayProvider: 'Razorpay' | 'Owner Cash Desk';
  transactionId: string;
  gatewayOrderId: string;
  gatewaySignature: string;
  recordedByUid: string;
  existingPayments: Payment[];
}): Promise<Payment> {
  const duplicate = params.existingPayments.find(
    (p) =>
      p.transactionId === params.transactionId ||
      (p.rentId === params.rent.id &&
        p.status === 'Success' &&
        params.rent.remainingBalance === 0)
  );
  if (duplicate) {
    throw new Error(
      `Duplicate payment blocked: Transaction ${params.transactionId} or full payment for this billing cycle is already recorded.`
    );
  }

  const validAmount = Math.min(params.rent.remainingBalance, Math.max(1, Number(params.payAmount)));
  const newAmountPaid = params.rent.amountPaid + validAmount;
  const newRemainingBalance = params.rent.monthlyRent - newAmountPaid;
  const newStatus: PaymentStatus =
    newRemainingBalance === 0 ? 'Paid' : newAmountPaid > 0 ? 'Partially Paid' : 'Pending';

  const nowStr = new Date().toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateOnlyStr = new Date().toISOString().slice(0, 10);

  const paymentId = sanitizeId(`pay_${params.rent.studentId}_${Date.now()}`);
  const receiptNumber = `RPG-${params.rent.paymentMonth.replace('-', '')}-${String(
    params.existingPayments.length + 1
  ).padStart(3, '0')}`;

  const paymentDoc: Payment = {
    id: paymentId,
    rentId: params.rent.id,
    studentId: params.rent.studentId,
    userId: params.rent.userId,
    studentName: params.rent.studentName,
    roomNumber: params.rent.roomNumber,
    paymentMonth: params.rent.paymentMonth,
    amount: validAmount,
    paymentMethod: params.paymentMethod,
    gatewayProvider: params.gatewayProvider,
    transactionId: params.transactionId.slice(0, 100),
    gatewayOrderId: params.gatewayOrderId.slice(0, 100),
    gatewaySignature: params.gatewaySignature.slice(0, 256),
    status: 'Success',
    paymentDate: nowStr.slice(0, 35),
    receiptNumber,
    recordedBy: params.recordedByUid,
  };

  const notifId = sanitizeId(`notif_pay_${Date.now()}`);
  const newNotif: PgNotification = {
    id: notifId,
    studentId: params.rent.studentId,
    userId: params.rent.userId,
    studentName: params.rent.studentName,
    roomNumber: params.rent.roomNumber,
    type: 'Payment Confirmation',
    title: `Rent Payment Confirmed (Rs. ${validAmount.toLocaleString('en-IN')}) – ${receiptNumber}`,
    message: `Received Rs. ${validAmount.toLocaleString('en-IN')} via ${params.paymentMethod} (${params.gatewayProvider}) for ${params.rent.monthLabel}. Remaining Balance: Rs. ${newRemainingBalance.toLocaleString('en-IN')}.`,
    paymentMonth: params.rent.paymentMonth,
    isRead: false,
    sentBy: params.recordedByUid,
  };

  updateLocalPgStore((prev) => ({
    ...prev,
    payments: [paymentDoc, ...prev.payments],
    rents: prev.rents.map((r) =>
      r.id === params.rent.id
        ? {
            ...r,
            amountPaid: newAmountPaid,
            remainingBalance: newRemainingBalance,
            paymentStatus: newStatus,
            lastPaymentDate: dateOnlyStr,
          }
        : r
    ),
    notifications: [newNotif, ...prev.notifications],
  }));

  if (auth.currentUser) {
    try {
      const fbUid = auth.currentUser.uid;
      await setDoc(doc(db, 'payments', paymentId), {
        ...paymentDoc,
        recordedBy: fbUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'monthly_rent', params.rent.id), {
        amountPaid: newAmountPaid,
        remainingBalance: newRemainingBalance,
        paymentStatus: newStatus,
        lastPaymentDate: dateOnlyStr,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', notifId), {
        ...newNotif,
        sentBy: fbUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Handled in local store
    }
  }

  return paymentDoc;
}

export async function generateMonthlyRentCycleForActiveStudents(
  ownerUid: string,
  paymentMonth: string,
  monthLabel: string,
  dueDate: string,
  students: Student[],
  existingRents: MonthlyRent[]
): Promise<number> {
  const activeStudents = students.filter((s) => s.status !== 'Vacated');
  let createdCount = 0;
  const createdRents: MonthlyRent[] = [];

  for (const stu of activeStudents) {
    const alreadyExists = existingRents.some(
      (r) => r.studentId === stu.id && r.paymentMonth === paymentMonth
    );
    if (alreadyExists) continue;

    const rentId = sanitizeId(`rent_${stu.id}_${paymentMonth.replace('-', '_')}`);
    const newRent: MonthlyRent = {
      id: rentId,
      studentId: stu.id,
      userId: stu.userId,
      studentName: stu.fullName,
      roomNumber: stu.roomNumber,
      gender: stu.gender,
      paymentMonth,
      monthLabel: monthLabel.slice(0, 40),
      dueDate: dueDate.slice(0, 25),
      monthlyRent: stu.monthlyRent,
      amountPaid: 0,
      remainingBalance: stu.monthlyRent,
      paymentStatus: 'Pending',
      lastPaymentDate: '',
      ownerId: ownerUid,
    };
    createdRents.push(newRent);
    createdCount++;

    if (canUseFirestoreAdmin()) {
      try {
        await setDoc(doc(db, 'monthly_rent', rentId), {
          ...newRent,
          ownerId: auth.currentUser!.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Handled in local store
      }
    }
  }

  if (createdRents.length > 0) {
    updateLocalPgStore((prev) => ({
      ...prev,
      rents: [...createdRents, ...prev.rents],
    }));
  }

  return createdCount;
}

// ============================================================================
// Automatic Rent Reminders & Notifications
// ============================================================================
export async function triggerAutomaticRentReminders(
  senderUid: string,
  reminderStage: 'Before Due Date' | 'On Due Date' | 'Overdue Alert',
  pendingRents: MonthlyRent[]
): Promise<number> {
  let count = 0;
  const newNotifs: PgNotification[] = [];

  for (const rent of pendingRents) {
    if (rent.remainingBalance <= 0) continue;
    const notifId = sanitizeId(`notif_${rent.studentId}_${Date.now()}_${count}`);

    const stageTitle =
      reminderStage === 'Before Due Date'
        ? `Upcoming Rent Reminder: ${rent.monthLabel} Due on ${rent.dueDate}`
        : reminderStage === 'On Due Date'
        ? `Rent Due Today: ${rent.monthLabel} (Rs. ${rent.remainingBalance.toLocaleString('en-IN')})`
        : `Overdue Rent Alert: ${rent.monthLabel} Pending Balance Rs. ${rent.remainingBalance.toLocaleString('en-IN')}`;

    const stageMessage = `Hello ${rent.studentName} (Room ${rent.roomNumber}), your ${
      rent.monthLabel
    } monthly rent is Rs. ${rent.monthlyRent.toLocaleString(
      'en-IN'
    )} (Paid: Rs. ${rent.amountPaid.toLocaleString(
      'en-IN'
    )}, Remaining Balance: Rs. ${rent.remainingBalance.toLocaleString(
      'en-IN'
    )}). Due date: ${rent.dueDate}. Please pay online via UPI/Card on your Student Dashboard.`;

    const notifObj: PgNotification = {
      id: notifId,
      studentId: rent.studentId,
      userId: rent.userId,
      studentName: rent.studentName,
      roomNumber: rent.roomNumber,
      type: reminderStage as NotificationType,
      title: stageTitle.slice(0, 140),
      message: stageMessage.slice(0, 600),
      paymentMonth: rent.paymentMonth,
      isRead: false,
      sentBy: senderUid,
    };

    newNotifs.push(notifObj);
    count++;

    if (canUseFirestoreAdmin()) {
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          ...notifObj,
          sentBy: auth.currentUser!.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Handled in local store
      }
    }
  }

  if (newNotifs.length > 0) {
    updateLocalPgStore((prev) => ({
      ...prev,
      notifications: [...newNotifs, ...prev.notifications],
    }));
  }

  return count;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  updateLocalPgStore((prev) => ({
    ...prev,
    notifications: prev.notifications.map((n) =>
      n.id === notificationId ? { ...n, isRead: true } : n
    ),
  }));

  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Handled in local store
    }
  }
}

// ============================================================================
// Complaints Management
// ============================================================================
export async function submitStudentComplaint(params: {
  student: Student;
  title: string;
  category: ComplaintCategory;
  description: string;
  photoUrl: string;
}): Promise<void> {
  const cmpId = sanitizeId(`cmp_${params.student.id}_${Date.now()}`);
  const today = new Date().toISOString().slice(0, 10);

  const newCmp: Complaint = {
    id: cmpId,
    studentId: params.student.id,
    userId: params.student.userId,
    studentName: params.student.fullName,
    roomNumber: params.student.roomNumber,
    title: params.title.trim().slice(0, 120),
    category: params.category,
    description: params.description.trim().slice(0, 1000),
    photoUrl: (params.photoUrl || '').trim().slice(0, 500),
    complaintDate: today,
    status: 'Open',
    ownerResolutionNote: 'Submitted by resident. Awaiting owner review.',
  };

  updateLocalPgStore((prev) => ({
    ...prev,
    complaints: [newCmp, ...prev.complaints],
  }));

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'complaints', cmpId), {
        ...newCmp,
        userId: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Handled in local store
    }
  }
}

export async function updateComplaintStatusByOwner(
  ownerUid: string,
  complaint: Complaint,
  status: ComplaintStatus,
  ownerResolutionNote: string
): Promise<void> {
  const cleanNote = ownerResolutionNote.trim().slice(0, 500);
  const notifId = sanitizeId(`notif_cmp_${Date.now()}`);
  const newNotif: PgNotification = {
    id: notifId,
    studentId: complaint.studentId,
    userId: complaint.userId,
    studentName: complaint.studentName,
    roomNumber: complaint.roomNumber,
    type: 'Complaint Update',
    title: `Complaint Status Updated to ${status}: ${complaint.title}`.slice(0, 140),
    message: `Room ${complaint.roomNumber} update: "${cleanNote}"`.slice(0, 600),
    paymentMonth: '2026-12',
    isRead: false,
    sentBy: ownerUid,
  };

  updateLocalPgStore((prev) => ({
    ...prev,
    complaints: prev.complaints.map((c) =>
      c.id === complaint.id
        ? { ...c, status, ownerResolutionNote: cleanNote }
        : c
    ),
    notifications: [newNotif, ...prev.notifications],
  }));

  if (canUseFirestoreAdmin()) {
    try {
      await updateDoc(doc(db, 'complaints', complaint.id), {
        status,
        ownerResolutionNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', notifId), {
        ...newNotif,
        sentBy: auth.currentUser!.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Handled in local store
    }
  }
}

// ============================================================================
// Expense Management (Utility Bills, Maintenance, Staff Salaries, Mess, etc.)
// ============================================================================
export async function saveExpenseRecord(
  ownerUid: string,
  expenseInput: {
    id?: string;
    title: string;
    category: ExpenseCategory;
    amount: number;
    expenseDate: string;
    paymentMethod: ExpensePaymentMethod;
    vendorName?: string;
    receiptNumber?: string;
    notes?: string;
  },
  isEdit = false
): Promise<Expense> {
  const expenseId = expenseInput.id
    ? sanitizeId(expenseInput.id)
    : sanitizeId(`exp_${Date.now()}`);
  const cleanDate = expenseInput.expenseDate.slice(0, 10);
  const expenseMonth = cleanDate.slice(0, 7);

  const newExpense: Expense = {
    id: expenseId,
    title: expenseInput.title.trim().slice(0, 120),
    category: expenseInput.category,
    amount: Math.max(1, Number(expenseInput.amount)),
    expenseDate: cleanDate,
    expenseMonth,
    paymentMethod: expenseInput.paymentMethod,
    vendorName: (expenseInput.vendorName || '').trim().slice(0, 100),
    receiptNumber: (expenseInput.receiptNumber || '').trim().slice(0, 60),
    notes: (expenseInput.notes || '').trim().slice(0, 1000),
    recordedBy: ownerUid,
  };

  updateLocalPgStore((prev) => {
    const prevExpenses = prev.expenses || [];
    const nextExpenses = isEdit && expenseInput.id
      ? prevExpenses.map((e) => (e.id === expenseId ? newExpense : e))
      : [newExpense, ...prevExpenses];
    return {
      ...prev,
      expenses: nextExpenses,
    };
  });

  if (canUseFirestoreAdmin()) {
    try {
      const fbUid = auth.currentUser!.uid;
      if (isEdit && expenseInput.id) {
        await updateDoc(doc(db, 'expenses', expenseId), {
          title: newExpense.title,
          category: newExpense.category,
          amount: newExpense.amount,
          expenseDate: newExpense.expenseDate,
          expenseMonth: newExpense.expenseMonth,
          paymentMethod: newExpense.paymentMethod,
          vendorName: newExpense.vendorName,
          receiptNumber: newExpense.receiptNumber || '',
          notes: newExpense.notes || '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'expenses', expenseId), {
          ...newExpense,
          recordedBy: fbUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Handled in local store
    }
  }

  return newExpense;
}

export async function deleteExpenseRecord(expenseId: string): Promise<void> {
  updateLocalPgStore((prev) => ({
    ...prev,
    expenses: (prev.expenses || []).filter((e) => e.id !== expenseId),
  }));

  if (canUseFirestoreAdmin()) {
    try {
      await deleteDoc(doc(db, 'expenses', expenseId));
    } catch {
      // Handled in local store
    }
  }
}

