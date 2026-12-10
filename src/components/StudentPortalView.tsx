import React, { useState } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Mail,
  MessageSquareWarning,
  Phone,
  Plus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  markNotificationRead,
  submitStudentComplaint,
  updateUserProfileRecord,
} from '../services/pgService';
import {
  ASSETS,
  Complaint,
  ComplaintCategory,
  MonthlyRent,
  Payment,
  PgNotification,
  PgSettings,
  Student,
  UserProfile,
} from '../types';
import { downloadDigitalReceiptPDF, formatINR } from '../utils/exportUtils';

interface StudentPortalViewProps {
  currentUserProfile: UserProfile;
  allStudents: Student[];
  selectedStudent: Student | null;
  onSelectStudentId: (studentId: string) => void;
  studentRents: MonthlyRent[];
  studentPayments: Payment[];
  studentComplaints: Complaint[];
  studentNotifications: PgNotification[];
  pgSettings: PgSettings | null;
  onOpenPayModal: (rent: MonthlyRent) => void;
  activeSubTab: 'overview' | 'rent' | 'complaints' | 'notifications' | 'profile';
  onChangeSubTab: (tab: 'overview' | 'rent' | 'complaints' | 'notifications' | 'profile') => void;
}

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({
  currentUserProfile,
  allStudents,
  selectedStudent,
  onSelectStudentId,
  studentRents,
  studentPayments,
  studentComplaints,
  studentNotifications,
  pgSettings,
  onOpenPayModal,
  activeSubTab,
  onChangeSubTab,
}) => {
  // Complaint Form State
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpCategory, setCmpCategory] = useState<ComplaintCategory>('Wi-Fi & Internet');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpPhoto, setCmpPhoto] = useState(ASSETS.ROOM_BOYS);
  const [submittingCmp, setSubmittingCmp] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Profile Edit State
  const [profileName, setProfileName] = useState(currentUserProfile.name);
  const [profileMobile, setProfileMobile] = useState(
    selectedStudent?.mobile || currentUserProfile.mobile
  );
  const [savingProfile, setSavingProfile] = useState(false);

  if (!selectedStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
        <h3 className="text-lg font-bold font-display text-slate-900">
          No Resident Student Record Linked
        </h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Your student profile has not been assigned a room yet. Please contact the Royal PG Owner or
          switch to the Owner Portal to allocate a room and bed.
        </p>
      </div>
    );
  }

  // Personal Rent Calculations (strictly isolated to selectedStudent)
  const currentMonthRent =
    studentRents.find((r) => r.paymentMonth === '2026-12') || studentRents[0] || null;
  const totalAmountPaidAllMonths = studentRents.reduce((sum, r) => sum + r.amountPaid, 0);
  const totalPendingAllMonths = studentRents.reduce((sum, r) => sum + r.remainingBalance, 0);
  const unreadNotifsCount = studentNotifications.filter((n) => !n.isRead).length;

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpTitle.trim() || !cmpDesc.trim()) return;
    setSubmittingCmp(true);
    try {
      await submitStudentComplaint({
        student: selectedStudent,
        title: cmpTitle,
        category: cmpCategory,
        description: cmpDesc,
        photoUrl: cmpPhoto,
      });
      setCmpTitle('');
      setCmpDesc('');
      setFeedbackBanner('Complaint registered and sent to the PG Owner.');
      setTimeout(() => setFeedbackBanner(''), 4000);
    } finally {
      setSubmittingCmp(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfileRecord(currentUserProfile.uid, {
        name: profileName,
        mobile: profileMobile,
        gender: selectedStudent.gender,
        photoUrl: currentUserProfile.photoUrl || '',
        studentId: selectedStudent.id,
      });
      setFeedbackBanner('Student profile updated.');
      setTimeout(() => setFeedbackBanner(''), 3500);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Resident Switcher Bar (for testing multiple student accounts seamlessly) */}
      {allStudents.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-900">Student Portal Privacy Isolation:</span>{' '}
            Viewing personal rent ledger &amp; payment history for{' '}
            <strong className="text-blue-950">{selectedStudent.fullName}</strong> (Room{' '}
            {selectedStudent.roomNumber} · {selectedStudent.bedNumber})
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Preview Resident:
            </label>
            <select
              value={selectedStudent.id}
              onChange={(e) => onSelectStudentId(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900"
            >
              {allStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} · Room {s.roomNumber} ({s.gender})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {feedbackBanner && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Student Portal Sub-Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'overview', label: 'My Dashboard' },
            { id: 'rent', label: 'Monthly Rent & Receipts' },
            { id: 'complaints', label: `Complaints (${studentComplaints.length})` },
            {
              id: 'notifications',
              label: `Reminders (${unreadNotifsCount > 0 ? `${unreadNotifsCount} New` : studentNotifications.length})`,
            },
            { id: 'profile', label: 'My Profile & Owner Contact' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeSubTab(tab.id)}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === tab.id
                ? 'bg-blue-950 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. STUDENT OVERVIEW TAB */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6">
          {/* Student Hero Profile & Current Month Action Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-blue-950 text-white rounded-2xl p-6 flex flex-col justify-between border border-blue-900">
              <div className="space-y-2">
                <div className="text-xs text-amber-300 font-medium">
                  Royal PG Resident Account · {selectedStudent.gender} Wing · {selectedStudent.status}
                </div>
                <h2 className="text-2xl font-bold font-display tracking-tight">
                  Welcome back, {selectedStudent.fullName}
                </h2>
                <div className="text-xs text-slate-300 font-mono tabular-nums">
                  Room {selectedStudent.roomNumber} · {selectedStudent.bedNumber} · Joined{' '}
                  {selectedStudent.joiningDate} · Monthly Rent {formatINR(selectedStudent.monthlyRent)}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-blue-900/80 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-300">
                    Current Cycle ({currentMonthRent?.monthLabel || 'December 2026'})
                  </div>
                  <div className="text-lg font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                    {currentMonthRent
                      ? `${currentMonthRent.paymentStatus} · Pending: ${formatINR(
                          currentMonthRent.remainingBalance
                        )}`
                      : 'All Dues Cleared'}
                  </div>
                </div>

                {currentMonthRent && currentMonthRent.remainingBalance > 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenPayModal(currentMonthRent)}
                    className="min-h-[44px] px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Pay Rent Online ({formatINR(currentMonthRent.remainingBalance)})</span>
                  </button>
                ) : (
                  <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Current Month Rent Paid in Full</span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="h-36 relative bg-slate-900 overflow-hidden">
                <img
                  src={selectedStudent.gender === 'Girls' ? ASSETS.ROOM_GIRLS : ASSETS.ROOM_BOYS}
                  alt={`Royal PG ${selectedStudent.gender} Suite Room ${selectedStudent.roomNumber}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end p-4">
                  <div className="text-white">
                    <div className="text-xs text-amber-300 font-medium">Assigned Accommodation</div>
                    <div className="text-base font-bold font-display">
                      Room {selectedStudent.roomNumber} · {selectedStudent.bedNumber}
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between text-xs text-slate-600 space-y-2">
                <div className="flex justify-between">
                  <span>Security Advance Paid:</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(selectedStudent.advanceAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Monthly Rent Due Date:</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedStudent.rentDueDate}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>PG Owner Contact:</span>
                  <span className="font-semibold text-blue-950">
                    {pgSettings?.ownerName || 'PG Owner'} ({pgSettings?.ownerMobile || 'Not configured'})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Key Personal Financial Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">Room &amp; Monthly Rent</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatINR(selectedStudent.monthlyRent)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Room {selectedStudent.roomNumber} · {selectedStudent.bedNumber}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">Current Month Status</div>
              <div
                className={`text-2xl font-bold font-display mt-1 ${
                  currentMonthRent?.paymentStatus === 'Paid'
                    ? 'text-emerald-700'
                    : currentMonthRent?.paymentStatus === 'Partially Paid'
                    ? 'text-amber-700'
                    : 'text-red-700'
                }`}
              >
                {currentMonthRent?.paymentStatus || 'Paid'}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Paid this month: {formatINR(currentMonthRent?.amountPaid || 0)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">Total Rent Paid (All Months)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatINR(totalAmountPaidAllMonths)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Across {studentRents.length} billing cycle(s)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">Total Pending Balance</div>
              <div
                className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                  totalPendingAllMonths > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {formatINR(totalPendingAllMonths)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Remaining = Monthly Rent − Paid
              </div>
            </div>
          </div>

          {/* Monthly Breakdown & Recent Receipts Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  My Monthly Rent Account Ledger
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('rent')}
                  className="text-xs font-semibold text-blue-900 hover:underline"
                >
                  View Full History
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-3 font-medium">Month</th>
                      <th className="py-2.5 px-3 font-medium text-right">Rent</th>
                      <th className="py-2.5 px-3 font-medium text-right">Paid</th>
                      <th className="py-2.5 px-3 font-medium text-right">Balance</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {studentRents.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-slate-900">{r.monthLabel}</div>
                          <div className="text-slate-500 font-mono">
                            {r.paymentStatus} · Due {r.dueDate}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatINR(r.monthlyRent)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {formatINR(r.amountPaid)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-amber-700">
                          {formatINR(r.remainingBalance)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {r.remainingBalance > 0 ? (
                            <button
                              type="button"
                              onClick={() => onOpenPayModal(r)}
                              className="px-3 py-1.5 bg-blue-950 hover:bg-blue-900 text-white font-semibold rounded-lg whitespace-nowrap"
                            >
                              Pay Now
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-semibold">Cleared</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Recent Digital Receipts
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {studentPayments.length} Verified
                </span>
              </div>
              {studentPayments.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  No verified payment transactions recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {studentPayments.slice(0, 4).map((pay) => (
                    <div key={pay.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                          {formatINR(pay.amount)} · {pay.paymentMethod}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {pay.receiptNumber} · {pay.paymentDate}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadDigitalReceiptPDF(pay, pgSettings?.pgName)}
                        className="min-h-[38px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. MONTHLY RENT & PAYMENT HISTORY TAB */}
      {activeSubTab === 'rent' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-base font-bold font-display text-slate-900 mb-1">
              Month-by-Month Rent Account Breakdown
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Every month calculates Remaining Balance = Monthly Rent − Amount Paid automatically.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-3 pr-3 font-medium">Billing Month</th>
                    <th className="py-3 px-3 font-medium">Due Date</th>
                    <th className="py-3 px-3 font-medium text-right">Monthly Rent</th>
                    <th className="py-3 px-3 font-medium text-right">Amount Paid</th>
                    <th className="py-3 px-3 font-medium text-right">Remaining Balance</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 pl-3 font-medium text-right">Online Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {studentRents.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3.5 pr-3 font-semibold text-slate-900">{r.monthLabel}</td>
                      <td className="py-3.5 px-3 font-mono text-slate-600">{r.dueDate}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {formatINR(r.monthlyRent)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {formatINR(r.amountPaid)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-amber-700">
                        {formatINR(r.remainingBalance)}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-slate-800">
                        {r.paymentStatus}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        {r.remainingBalance > 0 ? (
                          <button
                            type="button"
                            onClick={() => onOpenPayModal(r)}
                            className="px-3.5 py-2 bg-blue-950 hover:bg-blue-900 text-white font-semibold rounded-xl whitespace-nowrap"
                          >
                            Pay Balance ({formatINR(r.remainingBalance)})
                          </button>
                        ) : (
                          <span className="text-emerald-700 font-semibold">Paid in Full</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-base font-bold font-display text-slate-900 mb-4">
              Complete Payment Transaction History &amp; Digital Receipts
            </h3>
            {studentPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No payment transactions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-3 pr-3 font-medium">Receipt No</th>
                      <th className="py-3 px-3 font-medium">Payment Date</th>
                      <th className="py-3 px-3 font-medium">Month</th>
                      <th className="py-3 px-3 font-medium">Method / Gateway</th>
                      <th className="py-3 px-3 font-medium">Transaction ID</th>
                      <th className="py-3 px-3 font-medium text-right">Amount Paid</th>
                      <th className="py-3 pl-3 font-medium text-right">Digital Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {studentPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3.5 pr-3 font-mono font-semibold text-slate-900">
                          {p.receiptNumber}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-600">{p.paymentDate}</td>
                        <td className="py-3.5 px-3 font-mono text-slate-700">{p.paymentMonth}</td>
                        <td className="py-3.5 px-3 text-slate-700">
                          {p.paymentMethod} · {p.gatewayProvider}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-600">{p.transactionId}</td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                          {formatINR(p.amount)}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => downloadDigitalReceiptPDF(p, pgSettings?.pgName)}
                            className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download Receipt</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. COMPLAINTS REGISTRATION TAB */}
      {activeSubTab === 'complaints' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleComplaintSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-blue-950">
              <MessageSquareWarning className="w-5 h-5" />
              <h3 className="text-base font-bold font-display">Submit Maintenance Complaint</h3>
            </div>
            <p className="text-xs text-slate-600">
              Report an issue for Room {selectedStudent.roomNumber}. The PG Owner receives real-time
              alerts and updates the resolution status here.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Complaint Title
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={cmpTitle}
                onChange={(e) => setCmpTitle(e.target.value)}
                placeholder="e.g., Geyser heating issue or Wi-Fi signal drop"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={cmpCategory}
                onChange={(e) => setCmpCategory(e.target.value as ComplaintCategory)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="Wi-Fi & Internet">Wi-Fi &amp; Internet</option>
                <option value="Plumbing & Water">Plumbing &amp; Water</option>
                <option value="Electrical & AC">Electrical &amp; AC</option>
                <option value="Food & Mess">Food &amp; Mess</option>
                <option value="Housekeeping">Housekeeping</option>
                <option value="Security & Other">Security &amp; Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Detailed Description
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={1000}
                value={cmpDesc}
                onChange={(e) => setCmpDesc(e.target.value)}
                placeholder="Describe the location, timing, and details of the issue..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Photo Attachment Preset / URL
              </label>
              <select
                value={cmpPhoto}
                onChange={(e) => setCmpPhoto(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
              >
                <option value={ASSETS.ROOM_BOYS}>Attached Suite Photo (Boys Wing Room)</option>
                <option value={ASSETS.ROOM_GIRLS}>Attached Suite Photo (Girls Wing Room)</option>
                <option value={ASSETS.HERO_EXTERIOR}>Attached Building Courtyard Photo</option>
                <option value="">No Photo Attachment</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submittingCmp}
              className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{submittingCmp ? 'Submitting Complaint...' : 'Submit Complaint to Owner'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-base font-bold font-display text-slate-900 mb-4">
              My Submitted Complaints &amp; Owner Resolution Status
            </h3>
            {studentComplaints.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                You have not submitted any complaints yet.
              </p>
            ) : (
              <div className="space-y-4">
                {studentComplaints.map((cmp) => (
                  <div
                    key={cmp.id}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{cmp.title}</div>
                        <div className="text-xs text-slate-500">
                          {cmp.category} · Submitted {cmp.complaintDate} · Room {cmp.roomNumber}
                        </div>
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
                    <p className="text-xs text-slate-700">{cmp.description}</p>
                    {cmp.photoUrl && (
                      <div className="h-28 w-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-900">
                        <img
                          src={cmp.photoUrl}
                          alt={cmp.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                      <strong className="text-slate-900">Owner Resolution Note:</strong>{' '}
                      {cmp.ownerResolutionNote}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. NOTIFICATIONS & AUTOMATIC RENT REMINDERS TAB */}
      {activeSubTab === 'notifications' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                Rent Reminders &amp; Payment Notifications
              </h3>
              <p className="text-xs text-slate-500">
                Automatic reminders before due date, on due date, and after due date if rent is
                pending.
              </p>
            </div>
            <Bell className="w-5 h-5 text-blue-950" />
          </div>

          {studentNotifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No notifications or rent reminders for your account.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {studentNotifications.map((nf) => (
                <div
                  key={nf.id}
                  className={`py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                    !nf.isRead ? 'bg-blue-50/40 -mx-3 px-3 rounded-xl' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 font-medium">
                      {nf.type} · Cycle {nf.paymentMonth} · {nf.isRead ? 'Read' : 'New Alert'}
                    </div>
                    <div className="text-sm font-bold text-slate-900">{nf.title}</div>
                    <p className="text-xs text-slate-700 leading-relaxed">{nf.message}</p>
                  </div>
                  {!nf.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(nf.id)}
                      className="min-h-[38px] px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0"
                    >
                      Mark as Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. STUDENT PROFILE & OWNER CONTACT TAB */}
      {activeSubTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleProfileSave}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-blue-950">
              <UserCheck className="w-5 h-5" />
              <h3 className="text-base font-bold font-display">My Resident Profile</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="text"
                  value={profileMobile}
                  onChange={(e) => setProfileMobile(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="text"
                  disabled
                  value={selectedStudent.email}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Room &amp; Bed Assignment
                </label>
                <input
                  type="text"
                  disabled
                  value={`Room ${selectedStudent.roomNumber} (${selectedStudent.bedNumber}) · ${selectedStudent.gender}`}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-600 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl"
            >
              {savingProfile ? 'Saving Changes...' : 'Update Profile Details'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 bg-blue-950 shrink-0">
                <img
                  src={ASSETS.OWNER_AVATAR}
                  alt="Royal PG Owner"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="text-xs text-amber-700 font-semibold">
                  Royal PG Administration &amp; Helpline
                </div>
                <h3 className="text-lg font-bold font-display text-slate-900">
                  {pgSettings?.ownerName || 'PG Owner'}
                </h3>
                <div className="text-xs text-slate-500">
                  Owner &amp; Chief Warden · {pgSettings?.pgName || 'Royal PG'}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-blue-950" />
                  <span>24/7 Owner Mobile:</span>
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {pgSettings?.ownerMobile || 'Not configured'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-950" />
                  <span>Management Email:</span>
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {pgSettings?.ownerEmail || 'admin@royalpg.in'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-950" />
                  <span>Official Merchant UPI ID:</span>
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {pgSettings?.upiId || 'Configured by Admin'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-950" />
                  <span>Monthly Rent Due Day:</span>
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  Day {pgSettings?.defaultDueDay || 5} of Every Month
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
