/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bell,
  Building2,
  CreditCard,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  ShieldCheck,
  TrendingDown,
  UserCheck,
  Users,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OwnerPortalViews } from './components/OwnerPortalViews';
import { RazorpayCheckoutModal } from './components/RazorpayCheckoutModal';
import { StudentPortalView } from './components/StudentPortalView';
import {
  auth,
  connectGoogleWorkspace,
  db,
  getStoredCredentialSession,
  googleSignIn,
  initAuth,
  logout,
  registerWithEmailOrMobileCredential,
  resetCredentialPassword,
  SessionUser,
  setStoredCredentialSession,
  signInWithEmailOrMobileCredential,
} from './firebase';
import {
  ensurePgSettings,
  ensureUserProfile,
  recordVerifiedRentPayment,
  seedInitialRoyalPgData,
  subscribeLocalPgStore,
} from './services/pgService';
import {
  ASSETS,
  Complaint,
  Expense,
  MonthlyRent,
  OwnerNavTab,
  Payment,
  PgNotification,
  PgSettings,
  Room,
  Student,
  UserProfile,
  UserRole,
} from './types';
import { downloadDigitalReceiptPDF } from './utils/exportUtils';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(() =>
    getStoredCredentialSession()
  );
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeRoleView, setActiveRoleView] = useState<UserRole>('owner');

  // Login Form State (Empty inputs, no pre-filled example credentials)
  const [loginRoleTab, setLoginRoleTab] = useState<UserRole>('owner');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [fullNameInput, setFullNameInput] = useState('');
  const [mobileOrEmailInput, setMobileOrEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  // Navigation Tabs
  const [ownerTab, setOwnerTab] = useState<OwnerNavTab>('dashboard');
  const [studentTab, setStudentTab] = useState<
    'overview' | 'rent' | 'complaints' | 'notifications' | 'profile'
  >('overview');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  // PG Collections State
  const [pgSettings, setPgSettings] = useState<PgSettings | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rents, setRents] = useState<MonthlyRent[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<PgNotification[]>([]);
  const [bootstrappingData, setBootstrappingData] = useState(false);

  // Active Razorpay Checkout Modal
  const [checkoutRent, setCheckoutRent] = useState<MonthlyRent | null>(null);

  const handleSelectLoginTab = (role: UserRole) => {
    setLoginRoleTab(role);
    setAuthError('');
    setAuthSuccessMsg('');
  };

  const bootstrapAuthenticatedSession = async (activeSession: SessionUser) => {
    setBootstrappingData(true);
    try {
      const profile = await ensureUserProfile({
        uid: activeSession.uid,
        name: activeSession.displayName || fullNameInput || 'User',
        email: activeSession.email || mobileOrEmailInput || 'user@royalpg.in',
        mobile: activeSession.mobile || '',
        preferredRole: activeSession.role,
      });
      setUserProfile(profile);

      const isOwnerAccount =
        activeSession.role === 'owner' ||
        activeSession.email?.toLowerCase() === 'reddytest39@gmail.com' ||
        profile.role === 'owner';

      if (isOwnerAccount) {
        await seedInitialRoyalPgData(activeSession.uid);
        const settings = await ensurePgSettings(activeSession.uid);
        setPgSettings(settings);
        setActiveRoleView(activeSession.role);
      } else {
        setActiveRoleView('student');
      }
    } catch (err) {
      console.error('Bootstrap error:', err);
    } finally {
      setBootstrappingData(false);
    }
  };

  // 1. Initialize Auth Listener
  useEffect(() => {
    const stored = getStoredCredentialSession();
    if (stored) {
      setSessionUser(stored);
      setActiveRoleView(stored.role);
      setAuthReady(true);
      bootstrapAuthenticatedSession(stored);
    }

    const unsubscribe = initAuth(
      async (user, token) => {
        if (token) setWorkspaceToken(token);
        const existingStored = getStoredCredentialSession();
        const emailLower = user.email?.toLowerCase() || '';
        const resolvedRole: UserRole =
          existingStored?.role ||
          (emailLower === 'reddytest39@gmail.com' || loginRoleTab === 'owner'
            ? 'owner'
            : 'student');

        const fbSession: SessionUser = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          role: resolvedRole,
          isFirebaseBacked: true,
        };
        setStoredCredentialSession(fbSession);
        setSessionUser(fbSession);
        setAuthReady(true);
        await bootstrapAuthenticatedSession(fbSession);
      },
      () => {
        const currentStored = getStoredCredentialSession();
        if (!currentStored) {
          setSessionUser(null);
          setWorkspaceToken(null);
          setUserProfile(null);
        }
        setAuthReady(true);
      }
    );
    const handleWebViewGoogleBlocked = () => {
      setAuthLoading(false);
      setAuthError(
        'Google Sign-In was blocked by Google’s embedded browser security policy on this Android WebView. Please sign in or create your account above using your Email or Mobile Number and Password.'
      );
    };
    window.addEventListener('royalpg-google-webview-blocked', handleWebViewGoogleBlocked);

    return () => {
      window.removeEventListener('royalpg-google-webview-blocked', handleWebViewGoogleBlocked);
      unsubscribe();
    };
  }, []);

  // 2. Attach Reactive Data Store & Live Firestore Listeners
  const uid = sessionUser?.uid;
  const userEmail = sessionUser?.email?.toLowerCase() || '';
  const isOwnerPrivilege =
    sessionUser?.role === 'owner' ||
    userEmail === 'reddytest39@gmail.com' ||
    userProfile?.role === 'owner';

  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubLocal = subscribeLocalPgStore((state) => {
      setPgSettings(state.pgSettings);
      setRooms(state.rooms);
      setStudents(state.students);
      if (
        state.students.length > 0 &&
        !state.students.some((s) => s.id === selectedStudentId)
      ) {
        setSelectedStudentId(state.students[0].id);
      }
      setRents(
        [...state.rents].sort((a, b) => b.paymentMonth.localeCompare(a.paymentMonth))
      );
      setPayments(
        [...state.payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      );
      setExpenses(
        [...state.expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      );
      setComplaints(state.complaints);
      setNotifications(state.notifications);
    });

    const canListenFirestore = Boolean(
      auth.currentUser &&
        auth.currentUser.email?.toLowerCase() === 'reddytest39@gmail.com'
    );

    if (!canListenFirestore) {
      return () => {
        unsubLocal();
      };
    }

    const unsubSettings = onSnapshot(
      query(collection(db, 'pg_settings'), where('id', '==', 'default'), limit(1)),
      (snap) => {
        if (!snap.empty) {
          setPgSettings(snap.docs[0].data() as PgSettings);
        }
      },
      () => {}
    );

    const unsubRooms = onSnapshot(
      query(collection(db, 'rooms'), where('category', 'in', ['Boys', 'Girls']), limit(100)),
      (snap) => {
        setRooms(snap.docs.map((d) => d.data() as Room));
      },
      () => {}
    );

    const unsubStudents = onSnapshot(
      query(collection(db, 'students'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Student);
        setStudents(list);
        if (list.length > 0 && !list.some((s) => s.id === selectedStudentId)) {
          setSelectedStudentId(list[0].id);
        }
      },
      () => {}
    );

    const unsubRents = onSnapshot(
      query(collection(db, 'monthly_rent'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MonthlyRent)
          .sort((a, b) => b.paymentMonth.localeCompare(a.paymentMonth));
        setRents(list);
      },
      () => {}
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Payment)
          .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
        setPayments(list);
      },
      () => {}
    );

    const unsubExpenses = onSnapshot(
      query(collection(db, 'expenses'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Expense)
          .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
        setExpenses(list);
      },
      () => {}
    );

    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), limit(100)),
      (snap) => {
        setComplaints(snap.docs.map((d) => d.data() as Complaint));
      },
      () => {}
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), limit(100)),
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as PgNotification));
      },
      () => {}
    );

    return () => {
      unsubLocal();
      unsubSettings();
      unsubRooms();
      unsubStudents();
      unsubRents();
      unsubPayments();
      unsubExpenses();
      unsubComplaints();
      unsubNotifications();
    };
  }, [authReady, uid, isOwnerPrivilege]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await googleSignIn();
      if (res) {
        const fbSession: SessionUser = {
          uid: res.user.uid,
          email: res.user.email,
          displayName: res.user.displayName || res.user.email?.split('@')[0] || 'User',
          role: loginRoleTab,
          isFirebaseBacked: true,
        };
        setStoredCredentialSession(fbSession);
        setSessionUser(fbSession);
        if (res.accessToken) setWorkspaceToken(res.accessToken);
        setActiveRoleView(loginRoleTab);
        await bootstrapAuthenticatedSession(fbSession);
      }
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      if (rawMessage.includes('auth/popup-closed-by-user')) {
        setAuthError(
          'Google Sign-In window was closed before completing login. Please try again or sign in with your Email / Mobile Number above.'
        );
      } else if (rawMessage.includes('auth/unauthorized-domain') || rawMessage.includes('auth/bad-request')) {
        setAuthError(
          'This domain is not authorized for Google Sign-In. Please sign in with your Email / Mobile Number above.'
        );
      } else if (rawMessage.includes('auth/popup-blocked')) {
        setAuthError(
          'Sign-In popup was blocked. Please allow popups or sign in with your Email / Mobile Number above.'
        );
      } else {
        setAuthError(
          rawMessage || 'Google Sign-In was cancelled or blocked by popup rules.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleConnectWorkspaceOAuth = async () => {
    try {
      const res = await connectGoogleWorkspace();
      if (res) {
        setWorkspaceToken(res.accessToken);
      }
    } catch (err) {
      console.error('Workspace OAuth connection cancelled:', err);
    }
  };

  const handleEmailOrMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccessMsg('');
    setAuthLoading(true);

    try {
      if (authMode === 'forgot') {
        const msg = await resetCredentialPassword({
          identifier: mobileOrEmailInput,
          newPassword: passwordInput.length >= 6 ? passwordInput : undefined,
        });
        setAuthSuccessMsg(msg);
      } else if (authMode === 'register') {
        const newSession = await registerWithEmailOrMobileCredential({
          fullName: fullNameInput,
          identifier: mobileOrEmailInput,
          password: passwordInput,
          role: loginRoleTab,
        });
        setSessionUser(newSession);
        setActiveRoleView(newSession.role);
        await bootstrapAuthenticatedSession(newSession);
      } else {
        const loggedInSession = await signInWithEmailOrMobileCredential({
          identifier: mobileOrEmailInput,
          password: passwordInput,
          preferredRole: loginRoleTab,
        });
        setSessionUser(loggedInSession);
        setActiveRoleView(loggedInSession.role);
        await bootstrapAuthenticatedSession(loggedInSession);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setSessionUser(null);
    setWorkspaceToken(null);
    setUserProfile(null);
  };

  const activeStudentRecord =
    students.find((s) => s.id === selectedStudentId) ||
    students.find(
      (s) =>
        sessionUser?.email &&
        s.email.toLowerCase() === sessionUser.email.toLowerCase()
    ) ||
    students[0] ||
    null;
  const studentIsolatedRents = activeStudentRecord
    ? rents.filter((r) => r.studentId === activeStudentRecord.id)
    : [];
  const studentIsolatedPayments = activeStudentRecord
    ? payments.filter((p) => p.studentId === activeStudentRecord.id)
    : [];
  const studentIsolatedComplaints = activeStudentRecord
    ? complaints.filter((c) => c.studentId === activeStudentRecord.id)
    : [];
  const studentIsolatedNotifications = activeStudentRecord
    ? notifications.filter((n) => n.studentId === activeStudentRecord.id)
    : [];

  // =========================================================================
  // AUTH GATE (When user is not logged in)
  // =========================================================================
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-3 border-blue-950 border-t-amber-500 rounded-full animate-spin mx-auto" />
          <div className="text-sm font-semibold font-display text-slate-700">
            Initializing Royal PG...
          </div>
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        {/* Top Bar Contract (3 zones separated by gap-8) */}
        <header className="flex items-center justify-between gap-8 px-6 py-4 bg-white border-b border-slate-200">
          <a
            href="#top"
            className="text-xl font-bold font-display tracking-tight text-blue-950 whitespace-nowrap shrink-0"
          >
            Royal PG
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                handleSelectLoginTab('owner');
              }}
              className="hover:text-blue-950 transition-colors whitespace-nowrap shrink-0"
            >
              Owner Portal
            </a>
            <a
              href="#student"
              onClick={(e) => {
                e.preventDefault();
                handleSelectLoginTab('student');
              }}
              className="hover:text-blue-950 transition-colors whitespace-nowrap shrink-0"
            >
              Student Portal
            </a>
            <a
              href="#rooms"
              onClick={(e) => {
                e.preventDefault();
                handleSelectLoginTab('owner');
              }}
              className="hover:text-blue-950 transition-colors whitespace-nowrap shrink-0"
            >
              Boys &amp; Girls Suites
            </a>
            <a
              href="#payments"
              onClick={(e) => {
                e.preventDefault();
                handleSelectLoginTab('student');
              }}
              className="hover:text-blue-950 transition-colors whitespace-nowrap shrink-0"
            >
              Online Rent Pay
            </a>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthError('');
                setAuthSuccessMsg('');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-950 rounded-xl hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              {authMode === 'login' ? 'Create Account' : 'Sign In'}
            </button>
          </div>
        </header>

        {/* Main 2-Column Login & Brand Showcase */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Hero Visual & PG Highlights */}
          <div className="lg:col-span-7 bg-blue-950 text-white rounded-3xl overflow-hidden flex flex-col justify-between border border-blue-900 shadow-lg">
            <div className="h-64 sm:h-72 relative bg-slate-900">
              <img
                src={ASSETS.HERO_EXTERIOR}
                alt="Royal PG Boys and Girls Luxury Co-Living Building"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-blue-950 via-blue-950/40 to-transparent flex items-end p-6">
                <div>
                  <div className="text-xs font-semibold text-amber-400 mb-1">
                    Boys &amp; Girls PG Management Platform
                  </div>
                  <h1
                    className="text-2xl sm:text-4xl font-bold font-display tracking-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    Royal PG — Smart Co-Living, Automated Rent &amp; Digital Receipts
                  </h1>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <p className="text-sm text-slate-300 leading-relaxed">
                Designed for PG Owners and Student Residents. Manage 20 configurable Boys &amp; Girls
                rooms, track individual monthly rent balances automatically, collect online UPI/Card
                payments via Razorpay, dispatch due-date alerts, and sync with Google Calendar.
              </p>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-blue-900 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-amber-400 font-bold text-lg">20 Rooms</div>
                  <div className="text-slate-300 font-sans">15 Boys · 5 Girls Editable</div>
                </div>
                <div>
                  <div className="text-amber-400 font-bold text-lg">Razorpay</div>
                  <div className="text-slate-300 font-sans">UPI, Cards &amp; NetBanking</div>
                </div>
                <div>
                  <div className="text-amber-400 font-bold text-lg">PDF + XLSX</div>
                  <div className="text-slate-300 font-sans">Instant Digital Receipts</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Role-Based Login & Registration Card */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-sm">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-blue-900 uppercase tracking-wider">
                  Secure Access Gateway
                </div>
                <h2 className="text-2xl font-bold font-display text-slate-900 mt-1">
                  {authMode === 'register'
                    ? loginRoleTab === 'owner'
                      ? 'Register Owner / Admin Account'
                      : 'Register Resident Student Account'
                    : authMode === 'forgot'
                    ? 'Reset Password'
                    : loginRoleTab === 'owner'
                    ? 'Owner / Admin Portal Access'
                    : 'Resident Student Portal Access'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {loginRoleTab === 'owner'
                    ? 'Dedicated administrative access for PG owners, wardens, and property managers.'
                    : 'Dedicated resident student access for room dues, digital receipts, and complaints.'}
                </p>
              </div>

              {/* Two Distinct Portal Access Selection Cards */}
              <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => handleSelectLoginTab('owner')}
                  className={`min-h-[56px] p-3 rounded-xl text-left flex flex-col justify-between transition-all ${
                    loginRoleTab === 'owner'
                      ? 'bg-blue-950 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        loginRoleTab === 'owner' ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        loginRoleTab === 'owner'
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      Admin
                    </span>
                  </div>
                  <div className="mt-1">
                    <div className="text-xs font-bold leading-tight">Owner / Admin</div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 ${
                        loginRoleTab === 'owner' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Rooms, Rent &amp; Expenses
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectLoginTab('student')}
                  className={`min-h-[56px] p-3 rounded-xl text-left flex flex-col justify-between transition-all ${
                    loginRoleTab === 'student'
                      ? 'bg-blue-950 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <UserCheck
                      className={`w-4 h-4 ${
                        loginRoleTab === 'student' ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        loginRoleTab === 'student'
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      Resident
                    </span>
                  </div>
                  <div className="mt-1">
                    <div className="text-xs font-bold leading-tight">Student Resident</div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 ${
                        loginRoleTab === 'student' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Rent, Receipts &amp; Dues
                    </div>
                  </div>
                </button>
              </div>

              {/* Mobile / Email + Password Form */}
              <form onSubmit={handleEmailOrMobileSubmit} className="space-y-3.5">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {loginRoleTab === 'owner' ? 'Owner / Admin Full Name' : 'Student Resident Full Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      placeholder="Enter full name"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {loginRoleTab === 'owner'
                      ? 'Owner Email or Mobile Number'
                      : 'Student Mobile Number or Email'}
                  </label>
                  <input
                    type="text"
                    required
                    value={mobileOrEmailInput}
                    onChange={(e) => setMobileOrEmailInput(e.target.value)}
                    placeholder={
                      loginRoleTab === 'owner'
                        ? 'Enter owner email address or mobile'
                        : 'Enter registered mobile number or email'
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      {authMode === 'forgot' ? 'New Password' : 'Password'}
                    </label>
                    {authMode !== 'forgot' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('forgot');
                          setAuthError('');
                          setAuthSuccessMsg('');
                        }}
                        className="text-xs text-blue-900 font-semibold hover:underline"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                {authError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 leading-relaxed">
                    {authError}
                  </div>
                )}

                {authSuccessMsg && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                    {authSuccessMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[46px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
                >
                  {authMode === 'login'
                    ? `Login as ${loginRoleTab === 'owner' ? 'Owner / Admin' : 'Student'}`
                    : authMode === 'register'
                    ? `Register ${loginRoleTab === 'owner' ? 'Owner / Admin' : 'Student'} Account`
                    : 'Reset Password'}
                </button>
              </form>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="flex-shrink mx-3 text-xs text-slate-400">
                  Or Google Sign-In
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleLogin}
                  className="gsi-material-button w-full min-h-[46px] px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl font-semibold text-xs text-slate-800 flex items-center justify-center gap-3 shadow-xs transition-colors"
                >
                  <div className="gsi-material-button-icon w-4 h-4 shrink-0">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    Sign in with Google ({loginRoleTab === 'owner' ? 'Owner / Admin' : 'Student'})
                  </span>
                </button>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              {authMode === 'login' ? (
                <>
                  <span>New to Royal PG?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError('');
                      setAuthSuccessMsg('');
                    }}
                    className="font-bold text-blue-950 hover:underline"
                  >
                    Create Account
                  </button>
                </>
              ) : (
                <>
                  <span>Already registered?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setAuthSuccessMsg('');
                    }}
                    className="font-bold text-blue-950 hover:underline"
                  >
                    Back to Login
                  </button>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED APPLICATION SHELL (Owner & Student Portals + Mobile Bottom Bar)
  // =========================================================================
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 pb-24">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-4 sm:px-6 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (activeRoleView === 'owner') setOwnerTab('dashboard');
              else setStudentTab('overview');
            }}
            className="text-lg font-bold font-display tracking-tight text-blue-950 whitespace-nowrap shrink-0"
          >
            Royal PG
          </a>

          {activeRoleView === 'owner' ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setOwnerTab('dashboard')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'dashboard' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('rooms')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'rooms' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Rooms
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('students')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'students' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Students
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('rent')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'rent' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Rent Ledger
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('expenses')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'expenses' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Expenses Ledger
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('reports')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'reports' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Reports &amp; Workspace
              </button>
              <button
                type="button"
                onClick={() => setOwnerTab('profile')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'profile' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Admin Profile
              </button>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setStudentTab('overview')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  studentTab === 'overview' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                My Dashboard
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('rent')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  studentTab === 'rent' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Rent &amp; Receipts
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('complaints')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  studentTab === 'complaints'
                    ? 'text-blue-950 font-bold underline underline-offset-8'
                    : ''
                }`}
              >
                Complaints
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('notifications')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  studentTab === 'notifications'
                    ? 'text-blue-950 font-bold underline underline-offset-8'
                    : ''
                }`}
              >
                Reminders
              </button>
              <button
                type="button"
                onClick={() => setStudentTab('profile')}
                className={`hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 ${
                  studentTab === 'profile' ? 'text-blue-950 font-bold underline underline-offset-8' : ''
                }`}
              >
                Profile
              </button>
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {activeRoleView === 'owner' && isOwnerPrivilege && (
              <button
                type="button"
                onClick={() => setOwnerTab('profile')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  ownerTab === 'profile'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-blue-950" />
                <span className="hidden sm:inline">Admin Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-950 rounded-xl hover:bg-blue-900 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-400" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Signed in as <strong className="text-slate-900">{sessionUser.email}</strong> · Active
              Portal:{' '}
              <strong className="text-blue-950">
                {activeRoleView === 'owner' ? 'Owner / Admin Portal' : 'Resident Student Portal'}
              </strong>
            </div>

            {isOwnerPrivilege && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveRoleView('owner')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeRoleView === 'owner'
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Owner / Admin View
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRoleView('student')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeRoleView === 'student'
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Student Dashboard View
                </button>
              </div>
            )}
          </div>
        </div>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {bootstrappingData ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-blue-950 border-t-amber-500 rounded-full animate-spin mx-auto" />
              <div className="text-sm font-semibold text-slate-700">
                Loading Royal PG...
              </div>
            </div>
          ) : activeRoleView === 'owner' && isOwnerPrivilege ? (
            <OwnerPortalViews
              ownerUid={sessionUser.uid}
              activeTab={ownerTab}
              onChangeTab={setOwnerTab}
              pgSettings={pgSettings}
              rooms={rooms}
              students={students}
              rents={rents}
              payments={payments}
              expenses={expenses}
              complaints={complaints}
              onOpenPayModal={(r) => setCheckoutRent(r)}
              hasWorkspaceToken={Boolean(workspaceToken)}
              onConnectWorkspace={handleConnectWorkspaceOAuth}
              sessionEmail={sessionUser.email || undefined}
              sessionDisplayName={sessionUser.displayName || undefined}
            />
          ) : (
            <StudentPortalView
              currentUserProfile={
                userProfile || {
                  uid: sessionUser.uid,
                  name: sessionUser.displayName || 'Student',
                  email: sessionUser.email || '',
                  mobile: sessionUser.mobile || '',
                  role: 'student',
                  gender: 'Boys',
                  photoUrl: '',
                  studentId: selectedStudentId,
                }
              }
              allStudents={students}
              selectedStudent={activeStudentRecord}
              onSelectStudentId={setSelectedStudentId}
              studentRents={studentIsolatedRents}
              studentPayments={studentIsolatedPayments}
              studentComplaints={studentIsolatedComplaints}
              studentNotifications={studentIsolatedNotifications}
              pgSettings={pgSettings}
              onOpenPayModal={(r) => setCheckoutRent(r)}
              activeSubTab={studentTab}
              onChangeSubTab={setStudentTab}
            />
          )}
        </main>

        <nav
          aria-label="Mobile Bottom Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-16 px-1.5"
        >
          {activeRoleView === 'owner' && isOwnerPrivilege ? (
            <div className="max-w-xl mx-auto grid grid-cols-7 items-center h-full">
              {(
                [
                  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
                  { id: 'rooms', label: 'Rooms', icon: Building2 },
                  { id: 'students', label: 'Residents', icon: Users },
                  { id: 'rent', label: 'Rent', icon: CreditCard },
                  { id: 'expenses', label: 'Expenses', icon: TrendingDown },
                  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
                  { id: 'profile', label: 'Profile', icon: UserCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = ownerTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setOwnerTab(item.id)}
                    className={`min-h-[44px] flex flex-col items-center justify-center transition-colors ${
                      active ? 'text-blue-950 font-bold' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${active ? 'text-amber-500' : ''}`} />
                    <span className="text-[9px] sm:text-[10px] tracking-tight mt-0.5 whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="max-w-lg mx-auto grid grid-cols-5 items-center h-full">
              {(
                [
                  { id: 'overview', label: 'Home', icon: LayoutDashboard },
                  { id: 'rent', label: 'Pay Rent', icon: CreditCard },
                  { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning },
                  { id: 'notifications', label: 'Alerts', icon: Bell },
                  { id: 'profile', label: 'Profile', icon: UserCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = studentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStudentTab(item.id)}
                    className={`min-h-[44px] flex flex-col items-center justify-center transition-colors ${
                      active ? 'text-blue-950 font-bold' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-amber-500' : ''}`} />
                    <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        {checkoutRent && (
          <RazorpayCheckoutModal
            rent={checkoutRent}
            upiId={pgSettings?.upiId || ''}
            allowCashDesk={activeRoleView === 'owner' && isOwnerPrivilege}
            onClose={() => setCheckoutRent(null)}
            onConfirmGatewayPayment={(params) =>
              recordVerifiedRentPayment({
                rent: checkoutRent,
                payAmount: params.payAmount,
                paymentMethod: params.paymentMethod,
                gatewayProvider: params.gatewayProvider,
                transactionId: params.transactionId,
                gatewayOrderId: params.gatewayOrderId,
                gatewaySignature: params.gatewaySignature,
                recordedByUid: sessionUser.uid,
                existingPayments: payments,
              })
            }
            onDownloadReceipt={(payment) => downloadDigitalReceiptPDF(payment, pgSettings?.pgName)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
