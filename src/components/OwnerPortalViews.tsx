import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BellRing,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Plus,
  Receipt,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingDown,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { resetCredentialPassword } from '../firebase';
import {
  createCalendarRentReminderEvent,
  createRoomInspectionCalendarEvent,
  createStudentCheckInCalendarEvent,
} from '../services/workspaceService';
import {
  deleteExpenseRecord,
  deleteRoomRecord,
  deleteStudentRecord,
  generateMonthlyRentCycleForActiveStudents,
  saveExpenseRecord,
  saveRoomRecord,
  saveStudentWithBookingAndRent,
  triggerAutomaticRentReminders,
  updateComplaintStatusByOwner,
  updatePgSettingsRecord,
} from '../services/pgService';
import {
  ASSETS,
  Complaint,
  ComplaintStatus,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  GenderCategory,
  MonthlyRent,
  OwnerNavTab,
  Payment,
  PgSettings,
  Room,
  Student,
} from '../types';
import {
  buildAllReportData,
  downloadDigitalReceiptPDF,
  exportReportToExcel,
  exportReportToPDF,
  formatINR,
} from '../utils/exportUtils';
import { WorkspaceHubPanel } from './WorkspaceHubPanel';

interface OwnerPortalViewsProps {
  ownerUid: string;
  activeTab: OwnerNavTab;
  onChangeTab: (tab: OwnerNavTab) => void;
  pgSettings: PgSettings | null;
  rooms: Room[];
  students: Student[];
  rents: MonthlyRent[];
  payments: Payment[];
  expenses: Expense[];
  complaints: Complaint[];
  onOpenPayModal: (rent: MonthlyRent) => void;
  hasWorkspaceToken: boolean;
  onConnectWorkspace: () => Promise<void>;
  sessionEmail?: string;
  sessionDisplayName?: string;
}

export const OwnerPortalViews: React.FC<OwnerPortalViewsProps> = ({
  ownerUid,
  activeTab,
  onChangeTab,
  pgSettings,
  rooms,
  students,
  rents,
  payments,
  expenses,
  complaints,
  onOpenPayModal,
  hasWorkspaceToken,
  onConnectWorkspace,
  sessionEmail,
  sessionDisplayName,
}) => {
  const [toastMsg, setToastMsg] = useState<string>('');
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // =========================================================================
  // Owner & Admin Profile State
  // =========================================================================
  const [ownerProfileName, setOwnerProfileName] = useState(
    () => pgSettings?.ownerName || sessionDisplayName || 'PG Administrator'
  );
  const [ownerProfileEmail, setOwnerProfileEmail] = useState(
    () => pgSettings?.ownerEmail || sessionEmail || ''
  );
  const [ownerProfileMobile, setOwnerProfileMobile] = useState(
    () => pgSettings?.ownerMobile || ''
  );
  const [ownerProfileUpi, setOwnerProfileUpi] = useState(
    () => pgSettings?.upiId || ''
  );
  const [ownerProfilePgName, setOwnerProfilePgName] = useState(
    () => pgSettings?.pgName || 'Royal PG – Boys & Girls Luxury Co-Living'
  );
  const [ownerProfileDueDay, setOwnerProfileDueDay] = useState(
    () => pgSettings?.defaultDueDay || 5
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [showPasswordResetModal, setShowPasswordResetModal] = useState(false);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [passwordResetSuccess, setPasswordResetSuccess] = useState('');

  // =========================================================================
  // PG Configuration Modal State (Editable 20 Total / 15 Boys / 5 Girls)
  // =========================================================================
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [cfgPgName, setCfgPgName] = useState(() => pgSettings?.pgName || 'Royal PG');
  const [cfgOwnerName, setCfgOwnerName] = useState(
    () => (pgSettings?.ownerName === 'PG Owner' ? '' : pgSettings?.ownerName || '')
  );
  const [cfgOwnerMobile, setCfgOwnerMobile] = useState(
    () => (pgSettings?.ownerMobile === '+91 00000 00000' ? '' : pgSettings?.ownerMobile || '')
  );
  const [cfgOwnerEmail, setCfgOwnerEmail] = useState(() => pgSettings?.ownerEmail || '');
  const [cfgUpiId, setCfgUpiId] = useState(
    () => (pgSettings?.upiId === 'royalpg@upi' ? '' : pgSettings?.upiId || '')
  );
  const [cfgBoysRooms, setCfgBoysRooms] = useState(() => pgSettings?.boysRoomsTarget ?? 15);
  const [cfgGirlsRooms, setCfgGirlsRooms] = useState(() => pgSettings?.girlsRoomsTarget ?? 5);
  const [cfgDueDay, setCfgDueDay] = useState(() => pgSettings?.defaultDueDay ?? 5);

  const openSettingsModal = () => {
    if (pgSettings) {
      setCfgPgName(pgSettings.pgName || 'Royal PG');
      setCfgOwnerName(pgSettings.ownerName === 'PG Owner' ? '' : pgSettings.ownerName || '');
      setCfgOwnerMobile(
        pgSettings.ownerMobile === '+91 00000 00000' ? '' : pgSettings.ownerMobile || ''
      );
      setCfgOwnerEmail(pgSettings.ownerEmail || '');
      setCfgUpiId(pgSettings.upiId === 'royalpg@upi' ? '' : pgSettings.upiId || '');
      setCfgBoysRooms(pgSettings.boysRoomsTarget ?? 15);
      setCfgGirlsRooms(pgSettings.girlsRoomsTarget ?? 5);
      setCfgDueDay(pgSettings.defaultDueDay ?? 5);
    }
    setShowSettingsModal(true);
  };

  // =========================================================================
  // Room Management State
  // =========================================================================
  const [roomCategoryFilter, setRoomCategoryFilter] = useState<'ALL' | 'Boys' | 'Girls'>('ALL');
  const [roomStatusFilter, setRoomStatusFilter] = useState<'ALL' | 'Available' | 'Full'>('ALL');
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [rmNumber, setRmNumber] = useState('');
  const [rmFloor, setRmFloor] = useState(1);
  const [rmCategory, setRmCategory] = useState<GenderCategory>('Boys');
  const [rmCapacity, setRmCapacity] = useState(2);
  const [rmOccupied, setRmOccupied] = useState(0);
  const [rmRent, setRmRent] = useState(9500);
  const [rmStatus, setRmStatus] = useState<'Available' | 'Full' | 'Maintenance'>('Available');

  // =========================================================================
  // Student Management State
  // =========================================================================
  const [studentSearch, setStudentSearch] = useState('');
  const [studentGenderFilter, setStudentGenderFilter] = useState<'ALL' | 'Boys' | 'Girls'>('ALL');
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [stuName, setStuName] = useState('');
  const [stuMobile, setStuMobile] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuGender, setStuGender] = useState<GenderCategory>('Boys');
  const [stuRoomId, setStuRoomId] = useState('');
  const [stuBed, setStuBed] = useState('Bed-A');
  const [stuJoinDate, setStuJoinDate] = useState('2026-12-01');
  const [stuRent, setStuRent] = useState(9500);
  const [stuAdvance, setStuAdvance] = useState(19000);
  const [stuDueDate, setStuDueDate] = useState('2026-12-05');
  const [stuStatus, setStuStatus] = useState<'Active' | 'Notice Period' | 'Vacated'>('Active');

  // =========================================================================
  // Monthly Rent & Reminders State
  // =========================================================================
  const [rentMonthFilter, setRentMonthFilter] = useState<string>('2026-12');
  const [rentStatusFilter, setRentStatusFilter] = useState<'ALL' | 'Paid' | 'Partially Paid' | 'Pending'>('ALL');
  const [showNewCycleModal, setShowNewCycleModal] = useState(false);
  const [newCycleMonth, setNewCycleMonth] = useState('2027-01');
  const [newCycleLabel, setNewCycleLabel] = useState('January 2027');
  const [newCycleDue, setNewCycleDue] = useState('2027-01-05');

  // =========================================================================
  // Expense Management State (Utility Bills, Maintenance, Staff Salaries)
  // =========================================================================
  const [expenseMonthFilter, setExpenseMonthFilter] = useState<string>('2026-12');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Electricity Bill');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expDate, setExpDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [expMethod, setExpMethod] = useState<ExpensePaymentMethod>('UPI');
  const [expVendor, setExpVendor] = useState('');
  const [expReceipt, setExpReceipt] = useState('');
  const [expNotes, setExpNotes] = useState('');

  const openExpenseModalForCreate = () => {
    setEditingExpense(null);
    setExpTitle('');
    setExpCategory('Electricity Bill');
    setExpAmount(0);
    setExpDate(new Date().toISOString().slice(0, 10));
    setExpMethod('UPI');
    setExpVendor('');
    setExpReceipt('');
    setExpNotes('');
    setShowExpenseModal(true);
  };

  const openExpenseModalForEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setExpTitle(exp.title);
    setExpCategory(exp.category);
    setExpAmount(exp.amount);
    setExpDate(exp.expenseDate);
    setExpMethod(exp.paymentMethod);
    setExpVendor(exp.vendorName || '');
    setExpReceipt(exp.receiptNumber || '');
    setExpNotes(exp.notes || '');
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || Number(expAmount) <= 0) {
      showToast('Please enter an expense title and an amount greater than 0.');
      return;
    }
    await saveExpenseRecord(
      ownerUid,
      {
        id: editingExpense?.id,
        title: expTitle,
        category: expCategory,
        amount: Number(expAmount),
        expenseDate: expDate,
        paymentMethod: expMethod,
        vendorName: expVendor,
        receiptNumber: expReceipt,
        notes: expNotes,
      },
      Boolean(editingExpense)
    );
    setShowExpenseModal(false);
    showToast(
      editingExpense
        ? `Updated expense: ${expTitle}.`
        : `Recorded expense: ${expTitle} (${formatINR(Number(expAmount))}).`
    );
  };

  const handleDeleteExpense = async (exp: Expense) => {
    await deleteExpenseRecord(exp.id);
    showToast(`Deleted expense entry: ${exp.title}.`);
  };

  // =========================================================================
  // Complaints, Reports & Google Calendar Auto-Sync Confirmation State
  // =========================================================================
  const [reportsSubView, setReportsSubView] = useState<'analytics' | 'complaints' | 'workspace'>('analytics');
  const [selectedReportType, setSelectedReportType] = useState<string>('monthly_rent');
  const [editingComplaint, setEditingComplaint] = useState<Complaint | null>(null);
  const [cmpNewStatus, setCmpNewStatus] = useState<ComplaintStatus>('In Progress');
  const [cmpResolutionNote, setCmpResolutionNote] = useState('');
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [calendarConfirmAction, setCalendarConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    execute: () => Promise<void>;
  } | null>(null);

  const triggerCalendarSyncWithConfirm = (action: {
    title: string;
    description: string;
    confirmLabel: string;
    execute: () => Promise<void>;
  }) => {
    if (!hasWorkspaceToken) {
      onConnectWorkspace();
      return;
    }
    setCalendarConfirmAction(action);
  };

  // =========================================================================
  // Dashboard KPI Calculations & Expense Analysis
  // =========================================================================
  const totalRoomsCount = rooms.length;
  const occupiedRoomsCount = rooms.filter((r) => r.occupiedBeds > 0).length;
  const availableRoomsCount = rooms.filter((r) => r.availableBeds > 0).length;
  const boysRoomsCount = rooms.filter((r) => r.category === 'Boys').length;
  const girlsRoomsCount = rooms.filter((r) => r.category === 'Girls').length;

  const activeStudents = students.filter((s) => s.status !== 'Vacated');
  const boysStudentsCount = activeStudents.filter((s) => s.gender === 'Boys').length;
  const girlsStudentsCount = activeStudents.filter((s) => s.gender === 'Girls').length;

  const currentMonthRents = rents.filter((r) => r.paymentMonth === '2026-12');
  const monthlyTotalRent = currentMonthRents.reduce((sum, r) => sum + r.monthlyRent, 0);
  const totalAmountReceived = currentMonthRents.reduce((sum, r) => sum + r.amountPaid, 0);
  const pendingRentAmount = currentMonthRents.reduce((sum, r) => sum + r.remainingBalance, 0);

  // Expense KPI and Net Profit Calculations
  const currentMonthExpenses = expenses.filter((e) => e.expenseMonth === '2026-12');
  const totalMonthlyExpenses = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const netMonthlyProfit = totalAmountReceived - totalMonthlyExpenses;

  // Filtered expenses for the Expenses Ledger view
  const filteredExpenses = expenses.filter((e) => {
    const matchMonth = expenseMonthFilter === 'ALL' || e.expenseMonth === expenseMonthFilter;
    const matchCat = expenseCategoryFilter === 'ALL' || e.category === expenseCategoryFilter;
    return matchMonth && matchCat;
  });

  const filteredExpensesTotal = filteredExpenses.reduce((s, e) => s + e.amount, 0);
  const utilityExpensesTotal = filteredExpenses
    .filter((e) => ['Electricity Bill', 'Water & Tanker', 'Wi-Fi & Internet'].includes(e.category))
    .reduce((s, e) => s + e.amount, 0);
  const staffSalaryTotal = filteredExpenses
    .filter((e) => e.category === 'Staff Salary')
    .reduce((s, e) => s + e.amount, 0);
  const maintenanceExpensesTotal = filteredExpenses
    .filter((e) => e.category === 'Property Maintenance')
    .reduce((s, e) => s + e.amount, 0);

  // Charts Data
  const wingRentChartData = [
    {
      wing: 'Boys Wing',
      Expected: currentMonthRents
        .filter((r) => r.gender === 'Boys')
        .reduce((s, r) => s + r.monthlyRent, 0),
      Received: currentMonthRents
        .filter((r) => r.gender === 'Boys')
        .reduce((s, r) => s + r.amountPaid, 0),
      Pending: currentMonthRents
        .filter((r) => r.gender === 'Boys')
        .reduce((s, r) => s + r.remainingBalance, 0),
    },
    {
      wing: 'Girls Wing',
      Expected: currentMonthRents
        .filter((r) => r.gender === 'Girls')
        .reduce((s, r) => s + r.monthlyRent, 0),
      Received: currentMonthRents
        .filter((r) => r.gender === 'Girls')
        .reduce((s, r) => s + r.amountPaid, 0),
      Pending: currentMonthRents
        .filter((r) => r.gender === 'Girls')
        .reduce((s, r) => s + r.remainingBalance, 0),
    },
  ];

  const occupancyPieData = [
    {
      name: 'Boys Occupied Beds',
      value: rooms
        .filter((r) => r.category === 'Boys')
        .reduce((s, r) => s + r.occupiedBeds, 0),
      color: '#0F2557',
    },
    {
      name: 'Boys Available Beds',
      value: rooms
        .filter((r) => r.category === 'Boys')
        .reduce((s, r) => s + r.availableBeds, 0),
      color: '#64748B',
    },
    {
      name: 'Girls Occupied Beds',
      value: rooms
        .filter((r) => r.category === 'Girls')
        .reduce((s, r) => s + r.occupiedBeds, 0),
      color: '#D99B26',
    },
    {
      name: 'Girls Available Beds',
      value: rooms
        .filter((r) => r.category === 'Girls')
        .reduce((s, r) => s + r.availableBeds, 0),
      color: '#F59E0B',
    },
  ];

  // Dynamic KPI Metric Cards Configuration for Animated Dashboard
  const kpiMetricCards = [
    {
      id: 'total-rooms',
      label: 'Total Rooms',
      value: `${totalRoomsCount}`,
      subText: `/ ${pgSettings?.totalRoomsTarget ?? 20}`,
      caption: `${boysRoomsCount} Boys · ${girlsRoomsCount} Girls`,
      color: 'text-slate-900',
    },
    {
      id: 'occupied-rooms',
      label: 'Occupied Rooms',
      value: `${occupiedRoomsCount}`,
      caption: `${rooms.reduce((s, r) => s + r.occupiedBeds, 0)} beds occupied`,
      color: 'text-blue-950',
    },
    {
      id: 'available-rooms',
      label: 'Available Rooms',
      value: `${availableRoomsCount}`,
      caption: `${rooms.reduce((s, r) => s + r.availableBeds, 0)} vacant beds ready`,
      color: 'text-emerald-700',
    },
    {
      id: 'residents',
      label: 'Residents (B/G)',
      value: `${boysStudentsCount}B / ${girlsStudentsCount}G`,
      caption: `Total: ${boysStudentsCount + girlsStudentsCount} students`,
      color: 'text-slate-900',
    },
    {
      id: 'monthly-total-rent',
      label: 'Monthly Total Rent',
      value: formatINR(monthlyTotalRent),
      caption: `${currentMonthRents.length} active billing accounts`,
      color: 'text-slate-900',
    },
    {
      id: 'amount-received',
      label: 'Amount Received',
      value: formatINR(totalAmountReceived),
      caption: `Rate: ${monthlyTotalRent > 0 ? Math.round((totalAmountReceived / monthlyTotalRent) * 100) : 0}%`,
      color: 'text-emerald-700',
    },
    {
      id: 'pending-rent',
      label: 'Pending Rent Amount',
      value: formatINR(pendingRentAmount),
      caption: `${currentMonthRents.filter((r) => r.remainingBalance > 0).length} accounts pending`,
      color: 'text-amber-700',
    },
    {
      id: 'monthly-expenses',
      label: 'Monthly Expenses',
      value: formatINR(totalMonthlyExpenses),
      caption: 'Bills, salaries & maintenance',
      color: 'text-rose-700',
    },
    {
      id: 'net-profit',
      label: 'Net Operating Profit',
      value: formatINR(netMonthlyProfit),
      caption: 'Revenue received - expenses',
      color: netMonthlyProfit >= 0 ? 'text-emerald-700' : 'text-rose-700',
    },
    {
      id: 'open-complaints',
      label: 'Open Complaints',
      value: `${complaints.filter((c) => c.status !== 'Resolved').length}`,
      caption: `${complaints.filter((c) => c.status === 'Resolved').length} resolved`,
      color: 'text-slate-900',
    },
  ];

  const openRoomModalForCreate = () => {
    setEditingRoom(null);
    setRmNumber(`${rooms.length + 101}B`);
    setRmFloor(1);
    setRmCategory('Boys');
    setRmCapacity(2);
    setRmOccupied(0);
    setRmRent(9500);
    setRmStatus('Available');
    setShowRoomModal(true);
  };

  const openRoomModalForEdit = (rm: Room) => {
    setEditingRoom(rm);
    setRmNumber(rm.roomNumber);
    setRmFloor(rm.floorNumber);
    setRmCategory(rm.category);
    setRmCapacity(rm.bedCapacity);
    setRmOccupied(rm.occupiedBeds);
    setRmRent(rm.monthlyRent);
    setRmStatus(rm.status);
    setShowRoomModal(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRoomRecord(
      ownerUid,
      {
        id: editingRoom?.id,
        roomNumber: rmNumber,
        floorNumber: rmFloor,
        category: rmCategory,
        bedCapacity: rmCapacity,
        occupiedBeds: rmOccupied,
        monthlyRent: rmRent,
        status: rmStatus,
      },
      Boolean(editingRoom)
    );
    setShowRoomModal(false);
    showToast(editingRoom ? `Updated Room ${rmNumber}.` : `Added Room ${rmNumber} to inventory.`);
  };

  const openStudentModalForCreate = () => {
    setEditingStudent(null);
    const defaultRoom = rooms.find((r) => r.availableBeds > 0) || rooms[0];
    const initialRent = defaultRoom?.monthlyRent || 8000;
    const dueDay = pgSettings?.defaultDueDay || 5;
    const now = new Date();
    const dueStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`;

    setStuName('');
    setStuMobile('');
    setStuEmail('');
    setStuGender(defaultRoom?.category || 'Boys');
    setStuRoomId(defaultRoom?.id || '');
    setStuBed('Bed 1');
    setStuJoinDate(new Date().toISOString().slice(0, 10));
    setStuRent(initialRent);
    setStuAdvance(initialRent * 2);
    setStuDueDate(dueStr);
    setStuStatus('Active');
    setShowStudentModal(true);
  };

  const openStudentModalForEdit = (stu: Student) => {
    setEditingStudent(stu);
    setStuName(stu.fullName);
    setStuMobile(stu.mobile);
    setStuEmail(stu.email);
    setStuGender(stu.gender);
    setStuRoomId(stu.roomId);
    setStuBed(stu.bedNumber);
    setStuJoinDate(stu.joiningDate);
    setStuRent(stu.monthlyRent);
    setStuAdvance(stu.advanceAmount);
    setStuDueDate(stu.rentDueDate);
    setStuStatus(stu.status);
    setShowStudentModal(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom = rooms.find((r) => r.id === stuRoomId) || rooms[0];
    if (!targetRoom) {
      showToast('Please select or configure a PG room first.');
      return;
    }
    await saveStudentWithBookingAndRent(
      ownerUid,
      {
        id: editingStudent?.id,
        fullName: stuName,
        mobile: stuMobile,
        email: stuEmail,
        gender: targetRoom.category,
        room: targetRoom,
        bedNumber: stuBed,
        joiningDate: stuJoinDate,
        monthlyRent: stuRent,
        advanceAmount: stuAdvance,
        rentDueDate: stuDueDate,
        status: stuStatus,
      },
      Boolean(editingStudent)
    );
    setShowStudentModal(false);
    showToast(
      editingStudent
        ? `Updated student record for ${stuName}.`
        : `Enrolled ${stuName} in Room ${targetRoom.roomNumber} and created monthly rent ledger.`
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const boys = Number(cfgBoysRooms);
    const girls = Number(cfgGirlsRooms);
    await updatePgSettingsRecord(ownerUid, {
      pgName: cfgPgName,
      ownerName: cfgOwnerName,
      ownerMobile: cfgOwnerMobile,
      ownerEmail: cfgOwnerEmail,
      upiId: cfgUpiId,
      totalRoomsTarget: boys + girls,
      boysRoomsTarget: boys,
      girlsRoomsTarget: girls,
      defaultDueDay: Number(cfgDueDay),
    });
    setShowSettingsModal(false);
    showToast(
      `Updated PG Configuration (${boys + girls} Rooms: ${boys} Boys / ${girls} Girls).`
    );
  };

  const handleSaveOwnerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const boys = pgSettings?.boysRoomsTarget ?? 15;
      const girls = pgSettings?.girlsRoomsTarget ?? 5;
      await updatePgSettingsRecord(ownerUid, {
        ownerName: ownerProfileName.trim() || 'PG Administrator',
        ownerEmail: ownerProfileEmail.trim(),
        ownerMobile: ownerProfileMobile.trim(),
        upiId: ownerProfileUpi.trim(),
        pgName: ownerProfilePgName.trim() || 'Royal PG',
        totalRoomsTarget: pgSettings?.totalRoomsTarget ?? (boys + girls),
        boysRoomsTarget: boys,
        girlsRoomsTarget: girls,
        defaultDueDay: Number(ownerProfileDueDay) || 5,
      });
      showToast('Admin Profile & PG Business details updated successfully.');
    } catch (err) {
      showToast('Failed to update admin profile. Please try again.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminPassword || newAdminPassword.length < 6) {
      showToast('New password must be at least 6 characters.');
      return;
    }
    try {
      const email = ownerProfileEmail || sessionEmail || 'admin@royalpg.in';
      const msg = await resetCredentialPassword({
        identifier: email,
        newPassword: newAdminPassword,
      });
      setPasswordResetSuccess(msg);
      setNewAdminPassword('');
      showToast('Administrator password updated successfully.');
      setTimeout(() => {
        setShowPasswordResetModal(false);
        setPasswordResetSuccess('');
      }, 2000);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password reset failed.');
    }
  };

  const activeReportData = buildAllReportData(
    selectedReportType,
    rooms,
    students,
    rents,
    payments,
    expenses
  );

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: OWNER DASHBOARD */}
      {/* =================================================================== */}
      <AnimatePresence mode="wait">
        {activeTab === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
          {/* Hero 2-Column Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-blue-950 text-white rounded-2xl p-6 flex flex-col justify-between border border-blue-900">
              <div className="space-y-2">
                <div className="text-xs text-amber-300 font-medium">
                  Owner Administration Console · Boys &amp; Girls Accommodation
                </div>
                <h1
                  className="text-2xl sm:text-3xl font-bold font-display tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {pgSettings?.pgName || 'Royal PG – Boys & Girls Luxury Co-Living'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
                  Configured Capacity: {pgSettings?.totalRoomsTarget ?? 20} Total Rooms (
                  {pgSettings?.boysRoomsTarget ?? 15} Boys Wing · {pgSettings?.girlsRoomsTarget ?? 5}{' '}
                  Girls Wing) · Rent Due Day {pgSettings?.defaultDueDay ?? 5} of every month.
                </p>
              </div>

              <div className="mt-6 pt-5 border-t border-blue-900/80 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onChangeTab('rent')}
                  className="min-h-[44px] px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Open Monthly Rent Ledger</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTab('expenses')}
                  className="min-h-[44px] px-4 py-2.5 bg-amber-400/90 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <TrendingDown className="w-4 h-4 text-slate-950" />
                  <span>Open Expenses Ledger</span>
                </button>
                <button
                  type="button"
                  onClick={openSettingsModal}
                  className="min-h-[44px] px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-semibold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Settings className="w-4 h-4 text-amber-300" />
                  <span>Edit PG Configuration</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeTab('reports');
                    setReportsSubView('workspace');
                  }}
                  className="min-h-[44px] px-4 py-2.5 bg-blue-900/80 hover:bg-blue-800 text-white font-semibold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span>Google Calendar Auto-Sync</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900 border border-slate-200 rounded-2xl overflow-hidden relative min-h-[220px]">
              <img
                src={ASSETS.HERO_EXTERIOR}
                alt="Royal PG Exterior Campus"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end p-5">
                <div className="text-white space-y-0.5">
                  <div className="text-xs text-amber-300 font-medium">
                    Live Campus Inventory · Active Status
                  </div>
                  <div className="text-base font-bold font-display">
                    {boysRoomsCount} Boys Rooms · {girlsRoomsCount} Girls Rooms Active
                  </div>
                  <div className="text-xs text-slate-300 font-mono tabular-nums">
                    UPI: {pgSettings?.upiId || 'Not Configured'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 10 Required Owner Dashboard Metric Cards (Animated on Mount, Hover & Updates) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            {kpiMetricCards.map((card, index) => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -3, transition: { duration: 0.16 } }}
                transition={{
                  duration: 0.28,
                  delay: index * 0.025,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group cursor-default"
              >
                <div className="text-xs text-slate-500 font-medium">{card.label}</div>
                <div className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${card.color}`}>
                  <motion.span
                    key={card.value}
                    initial={{ opacity: 0.4, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="inline-block"
                  >
                    {card.value}
                  </motion.span>
                  {card.subText && (
                    <span className="text-xs font-normal text-slate-500 ml-1">
                      {card.subText}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 truncate">
                  {card.caption}
                </div>
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.div>
            ))}
          </div>

          {/* Interactive Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold font-display text-slate-900">
                    Monthly Rent Collection vs Pending (INR)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Boys Wing vs Girls Wing revenue breakdown for December 2026
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wingRentChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="wing" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(value: unknown) => formatINR(Number(value) || 0)}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Expected" fill="#0F2557" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Received" fill="#16A34A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Pending" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
              <h3 className="text-base font-bold font-display text-slate-900">
                Bed Capacity &amp; Wing Utilization
              </h3>
              <p className="text-xs text-slate-500 mb-2">
                Occupied vs Available beds across Boys &amp; Girls wings
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={occupancyPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {occupancyPieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Payments & Recent Student Registrations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Recent Verified Payments
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeTab('rent')}
                  className="text-xs font-semibold text-blue-900 hover:underline"
                >
                  All Payments
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {payments.slice(0, 5).map((pay) => (
                  <div key={pay.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {pay.studentName} · Room {pay.roomNumber}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {pay.receiptNumber} · {pay.paymentMethod} ({pay.gatewayProvider}) ·{' '}
                        {pay.paymentDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold tabular-nums text-emerald-700 text-sm">
                        {formatINR(pay.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadDigitalReceiptPDF(pay, pgSettings?.pgName)}
                        className="p-2 text-slate-500 hover:text-blue-950 rounded-lg"
                        title="Download PDF Receipt"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Recent Student Registrations
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeTab('students')}
                  className="text-xs font-semibold text-blue-900 hover:underline"
                >
                  Manage Students
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {students.slice(0, 5).map((stu) => (
                  <div key={stu.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{stu.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {stu.gender} Wing · Room {stu.roomNumber} ({stu.bedNumber}) · Joined{' '}
                        {stu.joiningDate}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs">
                      <div className="font-bold text-slate-900">{formatINR(stu.monthlyRent)}/mo</div>
                      <div className="text-slate-500">{stu.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ROOM MANAGEMENT */}
      {/* =================================================================== */}
      {activeTab === 'rooms' && (
        <motion.div
          key="rooms"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-blue-900 mb-1">
                Target Allocation: {pgSettings?.totalRoomsTarget ?? 20} Total Rooms (
                {pgSettings?.boysRoomsTarget ?? 15} Boys · {pgSettings?.girlsRoomsTarget ?? 5} Girls)
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900">
                PG Room Inventory &amp; Bed Allocation ({rooms.length} Active Rooms)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Interactive Filter Buttons */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(['ALL', 'Boys', 'Girls'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRoomCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      roomCategoryFilter === cat
                        ? 'bg-blue-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat === 'ALL' ? `All (${rooms.length})` : `${cat} (${rooms.filter((r) => r.category === cat).length})`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(['ALL', 'Available', 'Full'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRoomStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      roomStatusFilter === st
                        ? 'bg-blue-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openSettingsModal}
                className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl whitespace-nowrap"
              >
                Edit 20/15/5 Config
              </button>

              <button
                type="button"
                onClick={openRoomModalForCreate}
                className="min-h-[40px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add Room</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {rooms
              .filter((r) => roomCategoryFilter === 'ALL' || r.category === roomCategoryFilter)
              .filter((r) => roomStatusFilter === 'ALL' || r.status === roomStatusFilter)
              .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
              .map((room) => (
                <div
                  key={room.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">
                          Floor {room.floorNumber} · {room.category} Wing
                        </div>
                        <h3 className="text-lg font-bold font-display text-slate-900 mt-0.5">
                          Room {room.roomNumber}
                        </h3>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          room.status === 'Available'
                            ? 'text-emerald-700'
                            : room.status === 'Full'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {room.status}
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-slate-500 font-sans">Bed Capacity:</span>
                        <span className="font-semibold text-slate-900">{room.bedCapacity} Beds</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 font-sans">Occupied Beds:</span>
                        <span className="font-semibold text-blue-950">{room.occupiedBeds}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 font-sans">Available Beds:</span>
                        <span className="font-bold text-emerald-700">{room.availableBeds}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-slate-100">
                        <span className="text-slate-500 font-sans">Monthly Rent:</span>
                        <span className="font-bold text-slate-900">
                          {formatINR(room.monthlyRent)}/bed
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        triggerCalendarSyncWithConfirm({
                          title: `Schedule Room ${room.roomNumber} Inspection on Google Calendar?`,
                          description: `This will create a Room Inspection Reminder event for Room ${room.roomNumber} (Floor ${room.floorNumber} · ${room.category} Wing) on your primary Google Calendar.`,
                          confirmLabel: 'Sync Inspection Reminder',
                          execute: async () => {
                            const nextWeek = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
                              .toISOString()
                              .slice(0, 10);
                            await createRoomInspectionCalendarEvent({
                              roomNumber: room.roomNumber,
                              floorNumber: room.floorNumber,
                              category: room.category,
                              inspectionDate: nextWeek,
                              inspectionType: 'Monthly Safety, Hygiene & Maintenance Inspection',
                              checklistNotes: `Verify ${room.bedCapacity} beds, electrical sockets, geyser, and Wi-Fi signal in Room ${room.roomNumber}.`,
                            });
                            showToast(
                              `Synced Room ${room.roomNumber} inspection reminder (${nextWeek}) to Google Calendar.`
                            );
                          },
                        })
                      }
                      className="min-h-[36px] px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 text-xs font-semibold rounded-lg flex items-center gap-1 whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openRoomModalForEdit(room)}
                        className="min-h-[36px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteRoomRecord(room.id);
                          showToast(`Deleted Room ${room.roomNumber}.`);
                        }}
                        className="min-h-[36px] px-2.5 py-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        aria-label={`Delete Room ${room.roomNumber}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: STUDENT MANAGEMENT */}
      {/* =================================================================== */}
      {activeTab === 'students' && (
        <motion.div
          key="students"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-blue-900 mb-1">
                Boys &amp; Girls Resident Directory · Room &amp; Bed Assignment
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900">
                Student Management ({students.length} Residents)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search name, room, mobile..."
                  className="pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs w-56"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(['ALL', 'Boys', 'Girls'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setStudentGenderFilter(g)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      studentGenderFilter === g
                        ? 'bg-blue-950 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openStudentModalForCreate}
                className="min-h-[40px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Enroll New Student</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3.5 px-4 font-medium">Student Full Name</th>
                    <th className="py-3.5 px-3 font-medium">Wing / Room / Bed</th>
                    <th className="py-3.5 px-3 font-medium">Mobile &amp; Email</th>
                    <th className="py-3.5 px-3 font-medium">Joining Date</th>
                    <th className="py-3.5 px-3 font-medium text-right">Monthly Rent</th>
                    <th className="py-3.5 px-3 font-medium text-right">Advance</th>
                    <th className="py-3.5 px-3 font-medium">Due Date / Status</th>
                    <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {students
                    .filter(
                      (s) => studentGenderFilter === 'ALL' || s.gender === studentGenderFilter
                    )
                    .filter(
                      (s) =>
                        !studentSearch.trim() ||
                        s.fullName.toLowerCase().includes(studentSearch.toLowerCase()) ||
                        s.roomNumber.toLowerCase().includes(studentSearch.toLowerCase()) ||
                        s.mobile.includes(studentSearch)
                    )
                    .map((stu) => (
                      <tr key={stu.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{stu.fullName}</div>
                          <div className="text-slate-500 font-mono">ID: {stu.id}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-slate-900">
                            Room {stu.roomNumber} · {stu.bedNumber}
                          </div>
                          <div className="text-slate-500">{stu.gender} Wing</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-mono text-slate-800">{stu.mobile}</div>
                          <div className="text-slate-500">{stu.email}</div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-700">{stu.joiningDate}</td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatINR(stu.monthlyRent)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatINR(stu.advanceAmount)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-slate-900">{stu.status}</div>
                          <div className="text-slate-500 font-mono">Due: {stu.rentDueDate}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                triggerCalendarSyncWithConfirm({
                                  title: `Sync ${stu.fullName}'s Check-In Schedule to Google Calendar?`,
                                  description: `Add check-in & room onboarding event for ${stu.fullName} (Room ${stu.roomNumber} · ${stu.bedNumber}) on ${stu.joiningDate} to your Google Calendar?`,
                                  confirmLabel: 'Sync Check-In to Calendar',
                                  execute: async () => {
                                    await createStudentCheckInCalendarEvent({
                                      studentName: stu.fullName,
                                      roomNumber: stu.roomNumber,
                                      bedNumber: stu.bedNumber,
                                      gender: stu.gender,
                                      joiningDate: stu.joiningDate,
                                      monthlyRent: stu.monthlyRent,
                                      advanceAmount: stu.advanceAmount,
                                      mobile: stu.mobile,
                                      email: stu.email,
                                    });
                                    showToast(
                                      `Synced ${stu.fullName}'s check-in schedule (${stu.joiningDate}) to Google Calendar.`
                                    );
                                  },
                                })
                              }
                              className="px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                              title="Sync Check-In Schedule to Google Calendar"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              <span>Sync Check-In</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openStudentModalForEdit(stu)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const rm = rooms.find((r) => r.id === stu.roomId);
                                await deleteStudentRecord(stu, rm);
                                showToast(`Removed ${stu.fullName} from directory.`);
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                              aria-label={`Remove ${stu.fullName}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: MONTHLY RENT, ONLINE PAYMENTS & AUTOMATIC REMINDERS */}
      {/* =================================================================== */}
      {activeTab === 'rent' && (
        <motion.div
          key="rent"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Top Action & Automatic Rent Reminder Dispatch Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-blue-900 mb-1">
                  Automated Rent Ledger · Remaining Balance = Monthly Rent − Amount Paid
                </div>
                <h2 className="text-xl font-bold font-display text-slate-900">
                  Monthly Rent &amp; Online Payment Ledger
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={rentMonthFilter}
                  onChange={(e) => setRentMonthFilter(e.target.value)}
                  className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                >
                  <option value="2026-12">December 2026 (Current)</option>
                  <option value="2026-11">November 2026 (Previous)</option>
                  <option value="ALL">All Billing Months</option>
                </select>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {(['ALL', 'Paid', 'Partially Paid', 'Pending'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRentStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        rentStatusFilter === st
                          ? 'bg-blue-950 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewCycleModal(true)}
                  className="min-h-[40px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Generate Billing Cycle</span>
                </button>
              </div>
            </div>

            {/* Automatic Rent Reminders Bar */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <BellRing className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Automatic Rent Reminders:</strong> Notify all students with pending or
                  partially paid balances ({rents.filter((r) => r.remainingBalance > 0).length}{' '}
                  accounts):
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  ['Before Due Date', 'On Due Date', 'Overdue Alert'] as const
                ).map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    onClick={async () => {
                      const targetRents = rents.filter(
                        (r) =>
                          r.remainingBalance > 0 &&
                          (rentMonthFilter === 'ALL' || r.paymentMonth === rentMonthFilter)
                      );
                      const sent = await triggerAutomaticRentReminders(ownerUid, stage, targetRents);
                      showToast(`Dispatched ${sent} "${stage}" rent reminder notification(s).`);
                    }}
                    className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 text-xs font-semibold rounded-lg whitespace-nowrap"
                  >
                    Send {stage} Alert
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Monthly Rent Ledger Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3.5 px-4 font-medium">Student &amp; Room</th>
                    <th className="py-3.5 px-3 font-medium">Billing Month</th>
                    <th className="py-3.5 px-3 font-medium">Due Date</th>
                    <th className="py-3.5 px-3 font-medium text-right">Monthly Rent</th>
                    <th className="py-3.5 px-3 font-medium text-right">Amount Paid</th>
                    <th className="py-3.5 px-3 font-medium text-right">Remaining Balance</th>
                    <th className="py-3.5 px-3 font-medium">Status</th>
                    <th className="py-3.5 px-4 font-medium text-right">Record / Collect Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {rents
                    .filter(
                      (r) => rentMonthFilter === 'ALL' || r.paymentMonth === rentMonthFilter
                    )
                    .filter(
                      (r) => rentStatusFilter === 'ALL' || r.paymentStatus === rentStatusFilter
                    )
                    .map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{r.studentName}</div>
                          <div className="text-slate-500">
                            Room {r.roomNumber} · {r.gender} Wing
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-800">{r.monthLabel}</td>
                        <td className="py-3.5 px-3 font-mono text-slate-600">{r.dueDate}</td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatINR(r.monthlyRent)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatINR(r.amountPaid)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-amber-700">
                          {formatINR(r.remainingBalance)}
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`font-bold ${
                              r.paymentStatus === 'Paid'
                                ? 'text-emerald-700'
                                : r.paymentStatus === 'Partially Paid'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }`}
                          >
                            {r.paymentStatus}
                          </span>
                          {r.lastPaymentDate && (
                            <div className="text-[11px] text-slate-400 font-mono">
                              Paid {r.lastPaymentDate}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {r.remainingBalance > 0 ? (
                            <button
                              type="button"
                              onClick={() => onOpenPayModal(r)}
                              className="px-3.5 py-2 bg-blue-950 hover:bg-blue-900 text-white font-semibold rounded-xl whitespace-nowrap"
                            >
                              Collect / Cash Desk ({formatINR(r.remainingBalance)})
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-semibold">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Complete Verified Payment History Table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-base font-bold font-display text-slate-900 mb-4">
              Verified Payment Gateway &amp; Cash Desk Transactions
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-3 pr-3 font-medium">Receipt No</th>
                    <th className="py-3 px-3 font-medium">Student / Room</th>
                    <th className="py-3 px-3 font-medium">Month</th>
                    <th className="py-3 px-3 font-medium">Payment Method</th>
                    <th className="py-3 px-3 font-medium">Transaction ID</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium text-right">Amount</th>
                    <th className="py-3 pl-3 font-medium text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono font-semibold text-slate-900">
                        {p.receiptNumber}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-900">{p.studentName}</span> · Room{' '}
                        {p.roomNumber}
                      </td>
                      <td className="py-3 px-3 font-mono">{p.paymentMonth}</td>
                      <td className="py-3 px-3">
                        {p.paymentMethod} ({p.gatewayProvider})
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">{p.transactionId}</td>
                      <td className="py-3 px-3 font-mono text-slate-500">{p.paymentDate}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatINR(p.amount)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => downloadDigitalReceiptPDF(p, pgSettings?.pgName)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: OPERATING EXPENSES LEDGER (Utility bills, staff salaries, maintenance) */}
      {/* =================================================================== */}
      {activeTab === 'expenses' && (
        <motion.div
          key="expenses"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Header Action Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
                Operating Cost Control &amp; Ledger
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 mt-0.5">
                Expense Management Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Track utility bills, staff salaries, property repairs, Wi-Fi, and mess costs alongside rent revenue
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openExpenseModalForCreate}
                className="min-h-[44px] px-4 py-2.5 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Record New Expense</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const expData = buildAllReportData('expenses', rooms, students, rents, payments, expenses);
                  exportReportToPDF(
                    expData.title,
                    expData.subtitle,
                    expData.headers,
                    expData.rows,
                    'RoyalPG_Expenses_Ledger'
                  );
                }}
                className="min-h-[44px] px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const expData = buildAllReportData('expenses', rooms, students, rents, payments, expenses);
                  exportReportToExcel(expData.title, expData.excelRows, 'RoyalPG_Expenses_Ledger');
                }}
                className="min-h-[44px] px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Expense Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-medium">Total Expenses</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                {formatINR(filteredExpensesTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {filteredExpenses.length} transaction(s) recorded
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-medium">Utility Bills</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatINR(utilityExpensesTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Electricity, Water &amp; Wi-Fi
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-medium">Staff Salaries</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-blue-950 mt-1">
                {formatINR(staffSalaryTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Wardens, Cooks &amp; Cleaners
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-medium">Maintenance Costs</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {formatINR(maintenanceExpensesTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Plumbing, AC &amp; Repairs
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 font-medium">Net Cash Flow</div>
              <div
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
                  totalAmountReceived - filteredExpensesTotal >= 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {formatINR(totalAmountReceived - filteredExpensesTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Collected rent minus expenses
              </div>
            </div>
          </div>

          {/* Filter Bar: Month & Category Pills */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">Billing Month:</span>
                <select
                  value={expenseMonthFilter}
                  onChange={(e) => setExpenseMonthFilter(e.target.value)}
                  className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">All Months</option>
                  <option value="2026-12">December 2026 (Active)</option>
                  <option value="2026-11">November 2026</option>
                  <option value="2026-10">October 2026</option>
                </select>
              </div>

              <div className="text-xs text-slate-500 font-mono">
                Showing {filteredExpenses.length} expense record(s)
              </div>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
              {(
                [
                  'ALL',
                  'Electricity Bill',
                  'Water & Tanker',
                  'Wi-Fi & Internet',
                  'Staff Salary',
                  'Property Maintenance',
                  'Groceries & Mess',
                  'Security & CCTV',
                  'Other Operating Cost',
                ] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setExpenseCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    expenseCategoryFilter === cat
                      ? 'bg-blue-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'All Categories' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Expense Records Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3.5 px-4 font-medium">Expense Title &amp; Details</th>
                    <th className="py-3.5 px-3 font-medium">Category</th>
                    <th className="py-3.5 px-3 font-medium">Date</th>
                    <th className="py-3.5 px-3 font-medium">Paid To / Vendor</th>
                    <th className="py-3.5 px-3 font-medium">Method</th>
                    <th className="py-3.5 px-3 font-medium">Receipt / Ref #</th>
                    <th className="py-3.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        <div className="max-w-xs mx-auto space-y-2">
                          <TrendingDown className="w-8 h-8 text-slate-300 mx-auto" />
                          <div className="font-semibold text-slate-700">No Expenses Recorded</div>
                          <p className="text-xs text-slate-500">
                            No expense records found for the selected month and category.
                          </p>
                          <button
                            type="button"
                            onClick={openExpenseModalForCreate}
                            className="mt-2 px-4 py-2 bg-blue-950 text-white text-xs font-semibold rounded-xl hover:bg-blue-900 inline-block"
                          >
                            Record First Expense
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{exp.title}</div>
                          {exp.notes && (
                            <div className="text-[11px] text-slate-500 max-w-xs truncate">
                              {exp.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              exp.category.includes('Electricity') || exp.category.includes('Water')
                                ? 'bg-amber-100 text-amber-800'
                                : exp.category === 'Staff Salary'
                                ? 'bg-blue-100 text-blue-800'
                                : exp.category === 'Property Maintenance'
                                ? 'bg-orange-100 text-orange-800'
                                : exp.category === 'Groceries & Mess'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                          {exp.expenseDate}
                        </td>
                        <td className="py-3.5 px-3 text-slate-800 font-medium">
                          {exp.vendorName || '—'}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-slate-700">
                          {exp.paymentMethod}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-500">
                          {exp.receiptNumber || '—'}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700 whitespace-nowrap">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openExpenseModalForEdit(exp)}
                              className="p-1.5 text-slate-500 hover:text-blue-950 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Edit Expense"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp)}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: COMPLAINTS, REPORTS (PDF & EXCEL) & GOOGLE WORKSPACE */}
      {/* =================================================================== */}
      {activeTab === 'reports' && (
        <motion.div
          key="reports"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Sub-section Selector */}
          <div className="flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-xl w-fit overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setReportsSubView('analytics')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                reportsSubView === 'analytics'
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Reports &amp; Analytics (PDF / Excel)
            </button>
            <button
              type="button"
              onClick={() => setReportsSubView('complaints')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                reportsSubView === 'complaints'
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Complaints Desk ({complaints.length})
            </button>
            <button
              type="button"
              onClick={() => setReportsSubView('workspace')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                reportsSubView === 'workspace'
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Google Workspace (Calendar · Tasks · Forms · Chat)
            </button>
          </div>

          {reportsSubView === 'analytics' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-blue-900 mb-1">
                    Financial &amp; Occupancy Reporting Engine
                  </div>
                  <h2 className="text-xl font-bold font-display text-slate-900">
                    {activeReportData.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{activeReportData.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={selectedReportType}
                    onChange={(e) => setSelectedReportType(e.target.value)}
                    className="px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                  >
                    <option value="daily_payments">1. Daily Payment Transactions Report</option>
                    <option value="monthly_rent">2. Monthly Rent Ledger Report</option>
                    <option value="student_wise">3. Student-Wise Payment Report</option>
                    <option value="pending_rent">4. Pending Rent Dues Report</option>
                    <option value="total_income">5. Total Monthly Income Report</option>
                    <option value="room_occupancy">6. Room Occupancy &amp; Capacity Report</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      exportReportToPDF(
                        activeReportData.title,
                        activeReportData.subtitle,
                        activeReportData.headers,
                        activeReportData.rows,
                        `RoyalPG_${selectedReportType}`
                      )
                    }
                    className="min-h-[42px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 text-amber-400" />
                    <span>Export PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      exportReportToExcel(
                        activeReportData.title,
                        activeReportData.excelRows,
                        `RoyalPG_${selectedReportType}`
                      )
                    }
                    className="min-h-[42px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Export Excel (.xlsx)</span>
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        {activeReportData.headers.map((h, i) => (
                          <th key={i} className="py-3.5 px-4 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                      {activeReportData.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-3 px-4 text-slate-800">
                              {typeof cell === 'number' &&
                              activeReportData.headers[cIdx]
                                ?.toLowerCase()
                                .match(/rent|paid|balance|amount|income|expected|collected|pending/)
                                ? formatINR(cell)
                                : cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {reportsSubView === 'complaints' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold font-display text-slate-900">
                  Student Complaints &amp; Maintenance Requests
                </h2>
                <p className="text-xs text-slate-500">
                  Review resident complaints, view attached photos, and update resolution status.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {complaints.map((cmp) => (
                  <div
                    key={cmp.id}
                    className="p-5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">
                            Room {cmp.roomNumber} · {cmp.studentName} · {cmp.complaintDate}
                          </div>
                          <h3 className="text-base font-bold font-display text-slate-900 mt-0.5">
                            {cmp.title}
                          </h3>
                        </div>
                        <span
                          className={`text-xs font-bold ${
                            cmp.status === 'Resolved'
                              ? 'text-emerald-700'
                              : cmp.status === 'In Progress'
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }`}
                        >
                          {cmp.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{cmp.description}</p>

                      {cmp.photoUrl && (
                        <div className="h-32 w-52 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                          <img
                            src={cmp.photoUrl}
                            alt={cmp.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                        <strong>Current Resolution Note:</strong> {cmp.ownerResolutionNote}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingComplaint(cmp);
                          setCmpNewStatus(cmp.status);
                          setCmpResolutionNote(cmp.ownerResolutionNote);
                        }}
                        className="min-h-[38px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl"
                      >
                        Update Status &amp; Resolution
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reportsSubView === 'workspace' && (
            <WorkspaceHubPanel
              hasWorkspaceToken={hasWorkspaceToken}
              onConnectWorkspace={onConnectWorkspace}
              rooms={rooms}
              students={students}
              rents={rents}
              complaints={complaints}
            />
          )}
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* TAB 7: OWNER & ADMIN PROFILE MANAGEMENT */}
      {/* =================================================================== */}
      {activeTab === 'profile' && (
        <motion.div
          key="profile"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Header Card */}
          <div className="bg-blue-950 text-white rounded-2xl p-6 sm:p-8 border border-blue-900 shadow-sm relative overflow-hidden">
            <div className="absolute right-0 top-0 w-96 h-96 bg-amber-400/5 rounded-full blur-3xl pointer-events-none" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 font-bold text-2xl font-display flex items-center justify-center shrink-0 shadow-md">
                  {(ownerProfileName || 'Admin').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 bg-amber-400/20 text-amber-300 rounded-full border border-amber-400/30">
                      Super Administrator
                    </span>
                    <span className="text-xs text-slate-300">· Full Access</span>
                  </div>
                  <h2 className="text-2xl font-bold font-display text-white mt-1">
                    {ownerProfileName}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {ownerProfilePgName} · {ownerProfileEmail || sessionEmail || 'Administrator'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPasswordResetModal(true)}
                  className="min-h-[42px] px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-semibold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs"
                >
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>Change Password</span>
                </button>

                <button
                  type="button"
                  onClick={openSettingsModal}
                  className="min-h-[42px] px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs"
                >
                  <Settings className="w-4 h-4" />
                  <span>PG Configuration</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Split: Form + Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Columns: Administrator Identity & Business Details Form */}
            <form
              onSubmit={handleSaveOwnerProfile}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold font-display text-slate-900">
                    Administrator Details &amp; Business Profile
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your official contact credentials and PG hostel parameters
                  </p>
                </div>
                <UserCheck className="w-5 h-5 text-blue-950" />
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Administrator Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerProfileName}
                    onChange={(e) => setOwnerProfileName(e.target.value)}
                    placeholder="Enter admin full name"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Admin Email <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={ownerProfileEmail}
                        onChange={(e) => setOwnerProfileEmail(e.target.value)}
                        placeholder="Enter email address"
                        className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                      <input
                        type="tel"
                        required
                        value={ownerProfileMobile}
                        onChange={(e) => setOwnerProfileMobile(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PG Property / Hostel Business Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerProfilePgName}
                    onChange={(e) => setOwnerProfilePgName(e.target.value)}
                    placeholder="e.g. Royal PG – Boys & Girls Luxury Co-Living"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      UPI ID for Rent Collection <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerProfileUpi}
                      onChange={(e) => setOwnerProfileUpi(e.target.value)}
                      placeholder="e.g. name@okhdfcbank"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Shared on digital receipts and QR payment desks
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Monthly Rent Due Day <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      required
                      value={ownerProfileDueDay}
                      onChange={(e) => setOwnerProfileDueDay(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Day of each month when rent reminders trigger (e.g. 5)
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="min-h-[44px] px-6 py-2.5 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>{profileSaving ? 'Saving Changes...' : 'Save Profile & Business Settings'}</span>
                </button>
              </div>
            </form>

            {/* Right 5 Columns: Security, Privileges & Property Card */}
            <div className="lg:col-span-5 space-y-4">
              {/* Security & Access Box */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-display">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Security &amp; Account Privileges</span>
                </div>
                <div className="text-xs text-slate-600 space-y-2">
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-500">Access Level:</span>
                    <strong className="text-blue-950">Super Administrator</strong>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-500">Login Identifier:</span>
                    <strong className="font-mono text-slate-800">
                      {sessionEmail || ownerProfileEmail || 'Protected'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-500">Password Status:</span>
                    <span className="font-mono text-emerald-700 font-semibold">Configured</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPasswordResetModal(true)}
                  className="w-full min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <Lock className="w-4 h-4 text-blue-950" />
                  <span>Update Password</span>
                </button>
              </div>

              {/* PG Configuration Summary Box */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-display">
                    <Building2 className="w-4 h-4 text-amber-500" />
                    <span>Campus Allocation Target</span>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    {pgSettings?.totalRoomsTarget ?? 20} Rooms
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100">
                    <div className="text-slate-500 font-medium">Boys Wing Target</div>
                    <div className="text-lg font-bold font-mono text-blue-950 mt-0.5">
                      {pgSettings?.boysRoomsTarget ?? 15} Rooms
                    </div>
                  </div>
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-100">
                    <div className="text-slate-500 font-medium">Girls Wing Target</div>
                    <div className="text-lg font-bold font-mono text-amber-800 mt-0.5">
                      {pgSettings?.girlsRoomsTarget ?? 5} Rooms
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-500 leading-relaxed">
                  Both wings support editable rooms, dynamic bed capacity, auto-calculated available beds, and gender segregation.
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>

      {/* Mandatory Confirmation Dialog for Inline Calendar Sync Actions */}
      {calendarConfirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h4 className="text-base font-bold font-display text-slate-900">
              {calendarConfirmAction.title}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {calendarConfirmAction.description}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={syncingCalendar}
                onClick={() => setCalendarConfirmAction(null)}
                className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={syncingCalendar}
                onClick={async () => {
                  const action = calendarConfirmAction;
                  setSyncingCalendar(true);
                  try {
                    await action.execute();
                    setCalendarConfirmAction(null);
                  } catch (err) {
                    showToast(
                      err instanceof Error
                        ? `Calendar sync error: ${err.message}`
                        : 'Google Calendar sync failed.'
                    );
                    setCalendarConfirmAction(null);
                  } finally {
                    setSyncingCalendar(false);
                  }
                }}
                className="min-h-[40px] px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl"
              >
                {syncingCalendar ? 'Syncing to Google Calendar...' : calendarConfirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: EDITABLE PG CONFIGURATION (20 Total / 15 Boys / 5 Girls) */}
      {/* =================================================================== */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full max-h-[88vh] flex flex-col shadow-2xl my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  Edit Royal PG Configuration
                </h3>
                <p className="text-xs text-slate-500">
                  Configure PG room targets, rent due day, and administrative contact
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PG Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgPgName}
                    onChange={(e) => setCfgPgName(e.target.value)}
                    placeholder="e.g. Royal PG"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Boys Wing Rooms Target <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    required
                    value={cfgBoysRooms}
                    onChange={(e) => setCfgBoysRooms(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Girls Wing Rooms Target <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    required
                    value={cfgGirlsRooms}
                    onChange={(e) => setCfgGirlsRooms(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Auto-Calculated Total Rooms
                  </label>
                  <input
                    type="text"
                    disabled
                    value={`${Number(cfgBoysRooms) + Number(cfgGirlsRooms)} Total Rooms`}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-blue-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Monthly Rent Due Day <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    required
                    value={cfgDueDay}
                    onChange={(e) => setCfgDueDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={cfgOwnerName}
                    onChange={(e) => setCfgOwnerName(e.target.value)}
                    placeholder="Enter owner / admin name"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Mobile
                  </label>
                  <input
                    type="text"
                    value={cfgOwnerMobile}
                    onChange={(e) => setCfgOwnerMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Merchant UPI ID (for Razorpay &amp; Direct Rent Collection)
                  </label>
                  <input
                    type="text"
                    value={cfgUpiId}
                    onChange={(e) => setCfgUpiId(e.target.value)}
                    placeholder="e.g. yourname@okhdfcbank"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 shrink-0 bg-slate-50/90">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Save PG Configuration
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: ADD / EDIT ROOM (Responsive, Mobile-friendly) */}
      {/* =================================================================== */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveRoom}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-2xl my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  {editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add New PG Room'}
                </h3>
                <p className="text-xs text-slate-500">
                  Configure room number, floor, category, capacity, and monthly rent
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Room Number <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={rmNumber}
                    onChange={(e) => setRmNumber(e.target.value)}
                    placeholder="e.g. 101B"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Floor Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={rmFloor}
                    onChange={(e) => setRmFloor(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Wing Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={rmCategory}
                    onChange={(e) => setRmCategory(e.target.value as GenderCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Boys">Boys</option>
                    <option value="Girls">Girls</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Rent (INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={500}
                    max={200000}
                    required
                    value={rmRent}
                    onChange={(e) => setRmRent(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bed Capacity <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={rmCapacity}
                    onChange={(e) => setRmCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Occupied Beds <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={rmCapacity}
                    required
                    value={rmOccupied}
                    onChange={(e) => setRmOccupied(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono">
                Auto-Calculated Available Beds:{' '}
                <strong className="text-blue-950 font-bold">{Math.max(0, Number(rmCapacity) - Number(rmOccupied))}</strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 shrink-0 bg-slate-50/90">
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                {editingRoom ? 'Update Room' : 'Add Room'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: ADD / EDIT STUDENT (Responsive, Mobile-friendly with sticky header & footer) */}
      {/* =================================================================== */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  {editingStudent ? `Update ${editingStudent.fullName}` : 'Enroll New PG Student'}
                </h3>
                <p className="text-xs text-slate-500">
                  Assign room, bed, joining date, and create monthly rent ledger account
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={10}
                    value={stuMobile}
                    onChange={(e) => setStuMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={stuEmail}
                    onChange={(e) => setStuEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign PG Room <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={stuRoomId}
                    onChange={(e) => {
                      const rm = rooms.find((r) => r.id === e.target.value);
                      setStuRoomId(e.target.value);
                      if (rm) {
                        setStuGender(rm.category);
                        setStuRent(rm.monthlyRent);
                        if (!editingStudent) {
                          setStuAdvance(rm.monthlyRent * 2);
                        }
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="" disabled>-- Select PG Room --</option>
                    {rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        Room {rm.roomNumber} ({rm.category} · {rm.availableBeds} beds available · ₹{rm.monthlyRent})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bed Allocation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={stuBed}
                    onChange={(e) => setStuBed(e.target.value)}
                    placeholder="e.g. Bed 1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Joining Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={stuJoinDate}
                    onChange={(e) => setStuJoinDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Rent (INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={stuRent || ''}
                    onChange={(e) => setStuRent(Number(e.target.value))}
                    placeholder="Enter monthly rent"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Security Advance (INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stuAdvance || ''}
                    onChange={(e) => setStuAdvance(Number(e.target.value))}
                    placeholder="Enter advance deposit"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Rent Due Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={stuDueDate}
                    onChange={(e) => setStuDueDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Resident Status
                  </label>
                  <select
                    value={stuStatus}
                    onChange={(e) =>
                      setStuStatus(e.target.value as 'Active' | 'Notice Period' | 'Vacated')
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Notice Period">Notice Period</option>
                    <option value="Vacated">Vacated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="min-h-[42px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                {editingStudent ? 'Save Changes' : 'Enroll & Create Rent Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: RECORD / EDIT OPERATING EXPENSE */}
      {/* =================================================================== */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveExpense}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  {editingExpense ? `Edit ${editingExpense.title}` : 'Record Operating Expense'}
                </h3>
                <p className="text-xs text-slate-500">
                  Log utility bills, staff salaries, repairs, and general operational costs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="e.g. BESCOM Electricity Bill Dec 2026"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Expense Category <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                    >
                      <option value="Electricity Bill">Electricity Bill</option>
                      <option value="Water & Tanker">Water &amp; Tanker</option>
                      <option value="Wi-Fi & Internet">Wi-Fi &amp; Internet</option>
                      <option value="Staff Salary">Staff Salary</option>
                      <option value="Property Maintenance">Property Maintenance</option>
                      <option value="Groceries & Mess">Groceries &amp; Mess</option>
                      <option value="Security & CCTV">Security &amp; CCTV</option>
                      <option value="Other Operating Cost">Other Operating Cost</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount (INR) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={expAmount || ''}
                      onChange={(e) => setExpAmount(Number(e.target.value))}
                      placeholder="Enter amount in ₹"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Expense Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Method <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={expMethod}
                      onChange={(e) => setExpMethod(e.target.value as ExpensePaymentMethod)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash">Cash</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Paid To / Vendor / Staff
                    </label>
                    <input
                      type="text"
                      value={expVendor}
                      onChange={(e) => setExpVendor(e.target.value)}
                      placeholder="e.g. Ramesh Kumar (Cook)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Receipt / Reference #
                    </label>
                    <input
                      type="text"
                      value={expReceipt}
                      onChange={(e) => setExpReceipt(e.target.value)}
                      placeholder="e.g. TXN-89421 or Bill #104"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notes / Description
                  </label>
                  <textarea
                    rows={2}
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    placeholder="Optional details about this expense item"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="min-h-[42px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 bg-blue-950 hover:bg-blue-900 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                {editingExpense ? 'Update Expense' : 'Save Expense Record'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: GENERATE NEW MONTHLY RENT BILLING CYCLE */}
      {/* =================================================================== */}
      {showNewCycleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-2xl my-auto overflow-hidden">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  Generate Monthly Rent Accounts
                </h3>
                <p className="text-xs text-slate-500">
                  Batch generate separate rent accounts for active residents
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCycleModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              <p className="text-xs text-slate-600 leading-relaxed">
                Automatically creates separate monthly rent ledger accounts for all active students
                while skipping any existing accounts for the selected month.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Billing Month Code (YYYY-MM)
                </label>
                <input
                  type="text"
                  value={newCycleMonth}
                  onChange={(e) => setNewCycleMonth(e.target.value)}
                  placeholder="2027-01"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Month Display Label
                </label>
                <input
                  type="text"
                  value={newCycleLabel}
                  onChange={(e) => setNewCycleLabel(e.target.value)}
                  placeholder="January 2027"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rent Due Date
                </label>
                <input
                  type="date"
                  value={newCycleDue}
                  onChange={(e) => setNewCycleDue(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 shrink-0 bg-slate-50/90">
              <button
                type="button"
                onClick={() => setShowNewCycleModal(false)}
                className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const created = await generateMonthlyRentCycleForActiveStudents(
                    ownerUid,
                    newCycleMonth,
                    newCycleLabel,
                    newCycleDue,
                    students,
                    rents
                  );
                  setShowNewCycleModal(false);
                  setRentMonthFilter(newCycleMonth);
                  showToast(`Generated ${created} monthly rent account(s) for ${newCycleLabel}.`);
                }}
                className="min-h-[42px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Generate Accounts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 5: UPDATE COMPLAINT STATUS */}
      {/* =================================================================== */}
      {editingComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-2xl my-auto overflow-hidden">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  Update Complaint Resolution
                </h3>
                <p className="text-xs text-slate-500">
                  Update status and send response to student
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingComplaint(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                <strong className="text-slate-900">{editingComplaint.title}</strong> · Room {editingComplaint.roomNumber} (
                {editingComplaint.studentName})
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Complaint Status
                </label>
                <select
                  value={cmpNewStatus}
                  onChange={(e) => setCmpNewStatus(e.target.value as ComplaintStatus)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Owner Resolution Note (Sent to Student)
                </label>
                <textarea
                  rows={3}
                  value={cmpResolutionNote}
                  onChange={(e) => setCmpResolutionNote(e.target.value)}
                  placeholder="Enter resolution notes for the resident..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 shrink-0 bg-slate-50/90">
              <button
                type="button"
                onClick={() => setEditingComplaint(null)}
                className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateComplaintStatusByOwner(
                    ownerUid,
                    editingComplaint,
                    cmpNewStatus,
                    cmpResolutionNote
                  );
                  setEditingComplaint(null);
                  showToast(`Updated complaint status to "${cmpNewStatus}" and notified student.`);
                }}
                className="min-h-[42px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Save &amp; Notify Student
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 6: ADMINISTRATOR PASSWORD UPDATE */}
      {/* =================================================================== */}
      {showPasswordResetModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleAdminPasswordReset}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-2xl my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-500" />
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900">
                  Update Admin Password
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPasswordResetModal(false);
                  setPasswordResetSuccess('');
                  setNewAdminPassword('');
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              <p className="text-xs text-slate-600 leading-relaxed">
                Set a new secure login password for administrator account{' '}
                <strong className="text-slate-900 font-mono">
                  {ownerProfileEmail || sessionEmail || 'Administrator'}
                </strong>
                .
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (Minimum 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Enter new administrator password"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              {passwordResetSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                  {passwordResetSuccess}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-100 shrink-0 bg-slate-50/90">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordResetModal(false);
                  setPasswordResetSuccess('');
                  setNewAdminPassword('');
                }}
                className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Save New Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
