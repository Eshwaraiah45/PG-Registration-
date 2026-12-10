import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckSquare,
  ExternalLink,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CalendarEventItem,
  createCalendarRentReminderEvent,
  createPgTask,
  createRoomInspectionCalendarEvent,
  createRoyalPgFeedbackForm,
  createStudentCheckInCalendarEvent,
  deleteCalendarEvent,
  deletePgTask,
  GOOGLE_CHAT_CONSOLE_CONFIG_URL,
  GoogleChatMessage,
  GoogleChatSpace,
  GoogleFormInfo,
  GoogleFormResponseItem,
  GoogleTaskItem,
  listGoogleChatMessages,
  listGoogleChatSpaces,
  listGoogleFormResponses,
  listPgCalendarEvents,
  listPgTasks,
  sendGoogleChatMessage,
  togglePgTaskStatus,
} from '../services/workspaceService';
import { Complaint, MonthlyRent, Room, Student } from '../types';
import { formatINR } from '../utils/exportUtils';

interface WorkspaceHubPanelProps {
  hasWorkspaceToken: boolean;
  onConnectWorkspace: () => Promise<void>;
  rooms: Room[];
  students: Student[];
  rents: MonthlyRent[];
  complaints: Complaint[];
}

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  isDestructive?: boolean;
  execute: () => Promise<void>;
}

export const WorkspaceHubPanel: React.FC<WorkspaceHubPanelProps> = ({
  hasWorkspaceToken,
  onConnectWorkspace,
  rooms,
  students,
  rents,
  complaints,
}) => {
  const [activeService, setActiveService] = useState<'calendar' | 'tasks' | 'forms' | 'chat'>('calendar');
  const [calendarSubMode, setCalendarSubMode] = useState<'rent' | 'checkin' | 'inspection'>('rent');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Confirmation modal state (Mandatory for all mutating/destructive Workspace calls)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  // 1A. Calendar Rent Due Date Sync State
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [newEventTitle, setNewEventTitle] = useState('Royal PG – Monthly Rent Due Date Reminder');
  const [newEventDate, setNewEventDate] = useState('2026-12-05');
  const [newEventDesc, setNewEventDesc] = useState(
    'Monthly PG rent collection deadline for Boys & Girls Wings.'
  );

  // 1B. Calendar Student Check-In Schedule Sync State
  const [selectedCheckInStudentId, setSelectedCheckInStudentId] = useState<string>(
    students[0]?.id || ''
  );
  const [checkInDateOverride, setCheckInDateOverride] = useState<string>(
    students[0]?.joiningDate || '2026-12-10'
  );

  // 1C. Calendar Room Inspection Reminder Sync State
  const [selectedInspectionRoomId, setSelectedInspectionRoomId] = useState<string>(
    rooms[0]?.id || 'ALL_BOYS'
  );
  const [inspectionDate, setInspectionDate] = useState<string>('2026-12-14');
  const [inspectionType, setInspectionType] = useState<string>(
    'Monthly Safety, Hygiene & Electrical Audit'
  );
  const [inspectionNotes, setInspectionNotes] = useState<string>(
    'Inspect geyser valves, AC filters, study desk lamps, Wi-Fi mesh signal, and bed locks.'
  );

  // 2. Tasks state
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('Inspect Floor 1 Wi-Fi Mesh Router (Room 101B)');
  const [newTaskNotes, setNewTaskNotes] = useState('Verify ACT Fibernet speed after 8 PM.');
  const [newTaskDue, setNewTaskDue] = useState('2026-12-12');

  // 3. Forms state
  const [activeForm, setActiveForm] = useState<GoogleFormInfo | null>(null);
  const [formResponses, setFormResponses] = useState<GoogleFormResponseItem[]>([]);
  const [formTitleInput, setFormTitleInput] = useState(
    'Royal PG Resident Onboarding & Maintenance Feedback Form'
  );
  const [existingFormIdInput, setExistingFormIdInput] = useState('');

  // 4. Chat state
  const [chatSpaces, setChatSpaces] = useState<GoogleChatSpace[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<GoogleChatMessage[]>([]);
  const [chatDraftText, setChatDraftText] = useState(
    'Royal PG Notice: Monthly rent for December 2026 is due. Please complete payment via UPI/Card on the Student Dashboard.'
  );

  const loadCalendarAndTasks = async () => {
    if (!hasWorkspaceToken) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const [evts, tsks] = await Promise.all([
        listPgCalendarEvents().catch(() => []),
        listPgTasks().catch(() => []),
      ]);
      setCalendarEvents(evts);
      setTasks(tsks);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to fetch Google Workspace data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasWorkspaceToken) {
      loadCalendarAndTasks();
    }
  }, [hasWorkspaceToken]);

  useEffect(() => {
    if (students.length > 0 && !selectedCheckInStudentId) {
      setSelectedCheckInStudentId(students[0].id);
      setCheckInDateOverride(students[0].joiningDate);
    }
  }, [students, selectedCheckInStudentId]);

  const requestConfirmation = (action: PendingConfirmAction) => {
    setPendingConfirm(action);
  };

  const handleLoadChatSpaces = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const spaces = await listGoogleChatSpaces();
      setChatSpaces(spaces);
      if (spaces.length > 0 && !selectedSpace) {
        setSelectedSpace(spaces[0].name);
        const msgs = await listGoogleChatMessages(spaces[0].name);
        setChatMessages(msgs);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to connect to Google Chat API.'
      );
    } finally {
      setLoading(false);
    }
  };

  const pendingRentAccounts = rents.filter((r) => r.remainingBalance > 0);
  const selectedStudentForCheckIn =
    students.find((s) => s.id === selectedCheckInStudentId) || students[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-blue-900 mb-1">
            Google Workspace Integration · Calendar Auto-Sync · Tasks · Forms · Chat
          </div>
          <h2 className="text-xl font-bold font-display text-slate-900">
            Royal PG Google Calendar &amp; Workspace Sync Center
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Automatically sync monthly rent due dates, student check-in schedules, and room
            inspection reminders directly with the owner&rsquo;s Google Calendar.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!hasWorkspaceToken ? (
            <button
              type="button"
              onClick={onConnectWorkspace}
              className="min-h-[44px] px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl font-semibold text-xs flex items-center gap-2.5 shadow-xs whitespace-nowrap shrink-0"
            >
              <svg className="w-4 h-4" viewBox="0 0 48 48">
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
              </svg>
              <span>Sign in with Google Workspace</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={loadCalendarAndTasks}
              className="min-h-[44px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Calendar &amp; Tasks</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'calendar', label: 'Google Calendar Auto-Sync', icon: Calendar },
            { id: 'tasks', label: 'Google Tasks', icon: CheckSquare },
            { id: 'forms', label: 'Google Forms', icon: FileText },
            { id: 'chat', label: 'Google Chat', icon: MessageSquare },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveService(tab.id);
                setErrorMessage('');
                setStatusMessage('');
                if (tab.id === 'chat' && hasWorkspaceToken) {
                  handleLoadChatSpaces();
                }
              }}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                activeService === tab.id
                  ? 'bg-blue-950 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 space-y-2">
          <div className="font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {activeService === 'chat' && (
            <div className="pt-1">
              <a
                href={GOOGLE_CHAT_CONSOLE_CONFIG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-blue-900 font-semibold underline"
              >
                <span>Open Google Chat API Configuration in Cloud Console</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      )}

      {!hasWorkspaceToken ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h3 className="text-base font-bold font-display text-slate-900">
            Connect Owner&rsquo;s Google Calendar &amp; Workspace
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Click below to sign in with Google and authorize Royal PG to sync rent due dates,
            student check-in schedules, and room inspection reminders with your primary Google
            Calendar.
          </p>
          <button
            type="button"
            onClick={onConnectWorkspace}
            className="min-h-[44px] px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2"
          >
            <span>Authorize Google Calendar &amp; Workspace</span>
          </button>
        </div>
      ) : (
        <>
          {/* =============================================================== */}
          {/* 1. GOOGLE CALENDAR VIEW (Rent Due Dates, Check-Ins, Inspections) */}
          {/* =============================================================== */}
          {activeService === 'calendar' && (
            <div className="space-y-6">
              {/* One-Click Batch Auto-Sync Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-blue-900">
                      1. Rent Due Date Calendar Sync
                    </div>
                    <h4 className="text-base font-bold font-display text-slate-900 mt-0.5">
                      Sync Pending Rent Due Dates ({pendingRentAccounts.length})
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Syncs all {pendingRentAccounts.length} pending/partially paid student rent due
                      dates to your Google Calendar with 24h email &amp; 2h popup reminders.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const targetList =
                        pendingRentAccounts.length > 0 ? pendingRentAccounts : rents.slice(0, 6);
                      requestConfirmation({
                        title: `Sync ${targetList.length} Rent Due Date Events to Google Calendar?`,
                        description: `This will create calendar reminder events on your primary Google Calendar for ${targetList
                          .map((r) => `${r.studentName} (Room ${r.roomNumber})`)
                          .slice(0, 4)
                          .join(', ')}${targetList.length > 4 ? ` and ${targetList.length - 4} more` : ''}.`,
                        confirmLabel: 'Sync Rent Due Dates',
                        execute: async () => {
                          const createdEvents: CalendarEventItem[] = [];
                          for (const r of targetList) {
                            const ev = await createCalendarRentReminderEvent({
                              summary: `[Royal PG Rent Due] ${r.studentName} · Room ${r.roomNumber} (${formatINR(
                                r.remainingBalance || r.monthlyRent
                              )})`,
                              description: `Monthly Rent Due for ${r.monthLabel}\nStudent: ${
                                r.studentName
                              } (${r.gender} Wing · Room ${r.roomNumber})\nMonthly Rent: ${formatINR(
                                r.monthlyRent
                              )}\nPaid: ${formatINR(r.amountPaid)}\nRemaining Balance: ${formatINR(
                                r.remainingBalance
                              )}`,
                              dueDateStr: r.dueDate,
                            });
                            createdEvents.push(ev);
                          }
                          setCalendarEvents((prev) => [...createdEvents, ...prev]);
                          setStatusMessage(
                            `Synced ${createdEvents.length} rent due date reminder(s) to your Google Calendar.`
                          );
                        },
                      });
                    }}
                    className="w-full min-h-[40px] py-2 px-3.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    <span>Auto-Sync Rent Due Dates</span>
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-blue-900">
                      2. Student Check-In Schedule Sync
                    </div>
                    <h4 className="text-base font-bold font-display text-slate-900 mt-0.5">
                      Sync Resident Check-In Schedules ({students.length})
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Syncs student check-in &amp; room key handover schedules with assigned room,
                      bed number, and advance payment details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const activeList = students.filter((s) => s.status !== 'Vacated');
                      requestConfirmation({
                        title: `Sync ${activeList.length} Student Check-In Schedules to Google Calendar?`,
                        description: `This will add check-in & room onboarding events to your Google Calendar for ${activeList
                          .map((s) => `${s.fullName} (Room ${s.roomNumber} · ${s.joiningDate})`)
                          .slice(0, 3)
                          .join(', ')}${activeList.length > 3 ? ` and ${activeList.length - 3} more` : ''}.`,
                        confirmLabel: 'Sync Student Check-Ins',
                        execute: async () => {
                          const createdEvents: CalendarEventItem[] = [];
                          for (const stu of activeList) {
                            const ev = await createStudentCheckInCalendarEvent({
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
                            createdEvents.push(ev);
                          }
                          setCalendarEvents((prev) => [...createdEvents, ...prev]);
                          setStatusMessage(
                            `Synced ${createdEvents.length} student check-in schedule(s) to Google Calendar.`
                          );
                        },
                      });
                    }}
                    className="w-full min-h-[40px] py-2 px-3.5 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                    <span>Auto-Sync Student Check-Ins</span>
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-blue-900">
                      3. Room Inspection Reminders
                    </div>
                    <h4 className="text-base font-bold font-display text-slate-900 mt-0.5">
                      Schedule Wing Inspection Reminders
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Creates recurring or one-time Boys &amp; Girls Wing room inspection reminders
                      with maintenance checklists on your calendar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirmation({
                        title: 'Sync Boys & Girls Wing Room Inspection Reminders to Calendar?',
                        description: `This will schedule 2 comprehensive wing inspection events (Boys Wing Floors 1–3 & Girls Wing Floor 4) on ${inspectionDate} in your Google Calendar.`,
                        confirmLabel: 'Schedule Wing Inspections',
                        execute: async () => {
                          const boysEv = await createRoomInspectionCalendarEvent({
                            roomNumber: '101B–305B (15 Boys Rooms)',
                            floorNumber: 1,
                            category: 'Boys',
                            inspectionDate,
                            inspectionType,
                            checklistNotes: inspectionNotes,
                          });
                          const girlsEv = await createRoomInspectionCalendarEvent({
                            roomNumber: '401G–405G (5 Girls Rooms)',
                            floorNumber: 4,
                            category: 'Girls',
                            inspectionDate,
                            inspectionType,
                            checklistNotes: inspectionNotes,
                          });
                          setCalendarEvents((prev) => [boysEv, girlsEv, ...prev]);
                          setStatusMessage(
                            'Scheduled Boys Wing & Girls Wing room inspection reminders on your Google Calendar.'
                          );
                        },
                      })
                    }
                    className="w-full min-h-[40px] py-2 px-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Auto-Sync Wing Inspections</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Custom Event Scheduler for Rent / Check-In / Inspection */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    {(
                      [
                        { id: 'rent', label: 'Rent Due Date' },
                        { id: 'checkin', label: 'Student Check-In' },
                        { id: 'inspection', label: 'Room Inspection' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setCalendarSubMode(mode.id)}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          calendarSubMode === mode.id
                            ? 'bg-blue-950 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  {calendarSubMode === 'rent' && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-bold font-display text-slate-900">
                        Schedule Custom Rent Due Reminder
                      </h3>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Calendar Event Title
                        </label>
                        <input
                          type="text"
                          value={newEventTitle}
                          onChange={(e) => setNewEventTitle(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Rent Due Date
                        </label>
                        <input
                          type="date"
                          value={newEventDate}
                          onChange={(e) => setNewEventDate(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Reminder Notes &amp; Payment Instructions
                        </label>
                        <textarea
                          rows={3}
                          value={newEventDesc}
                          onChange={(e) => setNewEventDesc(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirmation({
                            title: 'Add Rent Due Reminder to Google Calendar?',
                            description: `This will create "${newEventTitle}" on ${newEventDate} in your primary Google Calendar.`,
                            confirmLabel: 'Create Rent Reminder',
                            execute: async () => {
                              const created = await createCalendarRentReminderEvent({
                                summary: newEventTitle,
                                description: newEventDesc,
                                dueDateStr: newEventDate,
                              });
                              setCalendarEvents((prev) => [created, ...prev]);
                              setStatusMessage(
                                `Added rent due reminder "${created.summary}" to Google Calendar.`
                              );
                            },
                          })
                        }
                        className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Sync Rent Due Date to Calendar</span>
                      </button>
                    </div>
                  )}

                  {calendarSubMode === 'checkin' && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-bold font-display text-slate-900">
                        Schedule Student Check-In &amp; Onboarding
                      </h3>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Select Resident Student
                        </label>
                        <select
                          value={selectedCheckInStudentId}
                          onChange={(e) => {
                            setSelectedCheckInStudentId(e.target.value);
                            const stu = students.find((s) => s.id === e.target.value);
                            if (stu) setCheckInDateOverride(stu.joiningDate);
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                        >
                          {students.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.fullName} · Room {s.roomNumber} ({s.bedNumber}) · Joined{' '}
                              {s.joiningDate}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Check-In / Key Handover Date
                        </label>
                        <input
                          type="date"
                          value={checkInDateOverride}
                          onChange={(e) => setCheckInDateOverride(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                        />
                      </div>
                      {selectedStudentForCheckIn && (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1 font-mono">
                          <div>
                            Room: {selectedStudentForCheckIn.roomNumber} (
                            {selectedStudentForCheckIn.bedNumber} ·{' '}
                            {selectedStudentForCheckIn.gender} Wing)
                          </div>
                          <div>
                            Rent: {formatINR(selectedStudentForCheckIn.monthlyRent)} · Advance:{' '}
                            {formatINR(selectedStudentForCheckIn.advanceAmount)}
                          </div>
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={!selectedStudentForCheckIn}
                        onClick={() => {
                          if (!selectedStudentForCheckIn) return;
                          requestConfirmation({
                            title: 'Sync Student Check-In Schedule to Google Calendar?',
                            description: `Schedule check-in event for ${selectedStudentForCheckIn.fullName} (Room ${selectedStudentForCheckIn.roomNumber} · ${selectedStudentForCheckIn.bedNumber}) on ${checkInDateOverride}?`,
                            confirmLabel: 'Sync Check-In Event',
                            execute: async () => {
                              const created = await createStudentCheckInCalendarEvent({
                                studentName: selectedStudentForCheckIn.fullName,
                                roomNumber: selectedStudentForCheckIn.roomNumber,
                                bedNumber: selectedStudentForCheckIn.bedNumber,
                                gender: selectedStudentForCheckIn.gender,
                                joiningDate: checkInDateOverride,
                                monthlyRent: selectedStudentForCheckIn.monthlyRent,
                                advanceAmount: selectedStudentForCheckIn.advanceAmount,
                                mobile: selectedStudentForCheckIn.mobile,
                                email: selectedStudentForCheckIn.email,
                              });
                              setCalendarEvents((prev) => [created, ...prev]);
                              setStatusMessage(
                                `Synced check-in schedule for ${selectedStudentForCheckIn.fullName} to Google Calendar.`
                              );
                            },
                          });
                        }}
                        className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                      >
                        <UserCheck className="w-4 h-4 text-amber-400" />
                        <span>Add Student Check-In to Calendar</span>
                      </button>
                    </div>
                  )}

                  {calendarSubMode === 'inspection' && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-bold font-display text-slate-900">
                        Schedule Room Inspection Reminder
                      </h3>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Select Room or Wing
                        </label>
                        <select
                          value={selectedInspectionRoomId}
                          onChange={(e) => setSelectedInspectionRoomId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                        >
                          <option value="ALL_BOYS">All Boys Wing Rooms (Floors 1–3)</option>
                          <option value="ALL_GIRLS">All Girls Wing Rooms (Floor 4)</option>
                          {rooms.map((rm) => (
                            <option key={rm.id} value={rm.id}>
                              Room {rm.roomNumber} · Floor {rm.floorNumber} ({rm.category} Wing)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Inspection Date
                        </label>
                        <input
                          type="date"
                          value={inspectionDate}
                          onChange={(e) => setInspectionDate(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Inspection Type
                        </label>
                        <select
                          value={inspectionType}
                          onChange={(e) => setInspectionType(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                        >
                          <option value="Monthly Safety, Hygiene & Electrical Audit">
                            Monthly Safety, Hygiene &amp; Electrical Audit
                          </option>
                          <option value="Solar Geyser, Plumbing & Washroom Check">
                            Solar Geyser, Plumbing &amp; Washroom Check
                          </option>
                          <option value="Wi-Fi Mesh Router & Study Desk Inspection">
                            Wi-Fi Mesh Router &amp; Study Desk Inspection
                          </option>
                          <option value="Pre-Check-In Bed & Wardrobe Readiness">
                            Pre-Check-In Bed &amp; Wardrobe Readiness
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Checklist Notes
                        </label>
                        <textarea
                          rows={2}
                          value={inspectionNotes}
                          onChange={(e) => setInspectionNotes(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetRm = rooms.find((r) => r.id === selectedInspectionRoomId);
                          const roomLabel =
                            selectedInspectionRoomId === 'ALL_BOYS'
                              ? '101B–305B (All Boys Rooms)'
                              : selectedInspectionRoomId === 'ALL_GIRLS'
                              ? '401G–405G (All Girls Rooms)'
                              : targetRm?.roomNumber || '101B';
                          const floorNum =
                            selectedInspectionRoomId === 'ALL_GIRLS'
                              ? 4
                              : targetRm?.floorNumber || 1;
                          const cat: 'Boys' | 'Girls' =
                            selectedInspectionRoomId === 'ALL_GIRLS'
                              ? 'Girls'
                              : targetRm?.category || 'Boys';

                          requestConfirmation({
                            title: 'Add Room Inspection Reminder to Google Calendar?',
                            description: `Schedule "${inspectionType}" for Room ${roomLabel} on ${inspectionDate}?`,
                            confirmLabel: 'Schedule Room Inspection',
                            execute: async () => {
                              const created = await createRoomInspectionCalendarEvent({
                                roomNumber: roomLabel,
                                floorNumber: floorNum,
                                category: cat,
                                inspectionDate,
                                inspectionType,
                                checklistNotes: inspectionNotes,
                              });
                              setCalendarEvents((prev) => [created, ...prev]);
                              setStatusMessage(
                                `Scheduled room inspection reminder "${created.summary}" on Google Calendar.`
                              );
                            },
                          });
                        }}
                        className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                      >
                        <Building2 className="w-4 h-4 text-amber-400" />
                        <span>Add Inspection Reminder to Calendar</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Right Column: Live Synced Events Feed from Owner's Google Calendar */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-bold font-display text-slate-900">
                        Synced Owner Google Calendar Schedule ({calendarEvents.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Live events from your primary Google Calendar (Rent Due Dates, Check-Ins
                        &amp; Room Inspections)
                      </p>
                    </div>
                  </div>
                  {calendarEvents.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No upcoming calendar events found. Use the one-click sync buttons above or
                      schedule an event on the left.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto pr-1">
                      {calendarEvents.map((ev) => (
                        <div key={ev.id} className="py-3.5 flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-900">{ev.summary}</div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums">
                              Date: {ev.start?.date || ev.start?.dateTime?.slice(0, 10) || 'Scheduled'}
                            </div>
                            {ev.description && (
                              <div className="text-xs text-slate-600 line-clamp-2 whitespace-pre-line">
                                {ev.description}
                              </div>
                            )}
                            {ev.htmlLink && (
                              <a
                                href={ev.htmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline pt-0.5"
                              >
                                <span>View in Google Calendar</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirmation({
                                title: 'Delete Event from Google Calendar?',
                                description: `Are you sure you want to permanently delete "${ev.summary}" from your Google Calendar?`,
                                confirmLabel: 'Delete Event',
                                isDestructive: true,
                                execute: async () => {
                                  await deleteCalendarEvent(ev.id);
                                  setCalendarEvents((prev) =>
                                    prev.filter((item) => item.id !== ev.id)
                                  );
                                  setStatusMessage(
                                    `Deleted event "${ev.summary}" from Google Calendar.`
                                  );
                                },
                              })
                            }
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg shrink-0"
                            aria-label="Delete calendar event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. GOOGLE TASKS VIEW */}
          {activeService === 'tasks' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Create PG Maintenance &amp; Rent Follow-Up Task
                </h3>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Task Notes</label>
                  <textarea
                    rows={3}
                    value={newTaskNotes}
                    onChange={(e) => setNewTaskNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirmation({
                      title: 'Create Task in Google Tasks?',
                      description: `This will add "${newTaskTitle}" (Due: ${newTaskDue}) to your Google Tasks list.`,
                      confirmLabel: 'Create Google Task',
                      execute: async () => {
                        const created = await createPgTask({
                          title: newTaskTitle,
                          notes: newTaskNotes,
                          dueDateStr: newTaskDue,
                        });
                        setTasks((prev) => [created, ...prev]);
                        setStatusMessage(`Added "${created.title}" to Google Tasks.`);
                      },
                    })
                  }
                  className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Task to Google Tasks</span>
                </button>

                {complaints.filter((c) => c.status !== 'Resolved').length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const openCmp = complaints.find((c) => c.status !== 'Resolved');
                      if (!openCmp) return;
                      requestConfirmation({
                        title: 'Export Active Complaint to Google Tasks?',
                        description: `Create a Google Task for complaint "${openCmp.title}" (Room ${openCmp.roomNumber} · ${openCmp.studentName})?`,
                        confirmLabel: 'Export Complaint to Tasks',
                        execute: async () => {
                          const created = await createPgTask({
                            title: `[Room ${openCmp.roomNumber}] ${openCmp.title}`,
                            notes: `Resident: ${openCmp.studentName} · ${openCmp.description}`,
                            dueDateStr: newTaskDue,
                          });
                          setTasks((prev) => [created, ...prev]);
                          setStatusMessage(`Exported complaint "${openCmp.title}" to Google Tasks.`);
                        },
                      });
                    }}
                    className="w-full min-h-[44px] py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl"
                  >
                    Sync Open Student Complaint to Google Tasks
                  </button>
                )}
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
                <h3 className="text-base font-bold font-display text-slate-900 mb-4">
                  Your Google Tasks Checklist
                </h3>
                {tasks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    No Google Tasks found in your default list.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {tasks.map((task) => {
                      const isDone = task.status === 'completed';
                      return (
                        <div key={task.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() =>
                                requestConfirmation({
                                  title: isDone
                                    ? 'Mark Google Task as Incomplete?'
                                    : 'Mark Google Task as Completed?',
                                  description: `Update status of "${task.title}" in your Google Tasks?`,
                                  confirmLabel: 'Update Task',
                                  execute: async () => {
                                    const updated = await togglePgTaskStatus(task.id, !isDone);
                                    setTasks((prev) =>
                                      prev.map((t) => (t.id === task.id ? updated : t))
                                    );
                                  },
                                })
                              }
                              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-950"
                            />
                            <div>
                              <div
                                className={`text-sm font-semibold ${
                                  isDone ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {task.title}
                              </div>
                              {task.notes && (
                                <div className="text-xs text-slate-500 mt-0.5">{task.notes}</div>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirmation({
                                title: 'Delete Task from Google Tasks?',
                                description: `Permanently delete "${task.title}" from your Google Tasks?`,
                                confirmLabel: 'Delete Task',
                                isDestructive: true,
                                execute: async () => {
                                  await deletePgTask(task.id);
                                  setTasks((prev) => prev.filter((t) => t.id !== task.id));
                                  setStatusMessage(`Deleted task "${task.title}".`);
                                },
                              })
                            }
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. GOOGLE FORMS VIEW */}
          {activeService === 'forms' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Google Forms Resident Feedback &amp; Intake
                </h3>
                <p className="text-xs text-slate-600">
                  Generate a structured Google Form for Royal PG student feedback, maintenance intake,
                  and mess ratings, or load responses from an existing Google Form ID.
                </p>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    New Google Form Title
                  </label>
                  <input
                    type="text"
                    value={formTitleInput}
                    onChange={(e) => setFormTitleInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    requestConfirmation({
                      title: 'Create New Google Form in Your Google Drive?',
                      description: `This will create a new Google Form titled "${formTitleInput}" with resident name, room number, and complaint category questions.`,
                      confirmLabel: 'Create Google Form',
                      execute: async () => {
                        const created = await createRoyalPgFeedbackForm(formTitleInput);
                        setActiveForm(created);
                        setFormResponses([]);
                        setStatusMessage(`Created Google Form "${created.info.title}".`);
                      },
                    })
                  }
                  className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Generate Royal PG Google Form</span>
                </button>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Or Load Responses by Existing Form ID
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={existingFormIdInput}
                      onChange={(e) => setExistingFormIdInput(e.target.value)}
                      placeholder="Enter Google Form ID"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!existingFormIdInput.trim()) return;
                        setLoading(true);
                        setErrorMessage('');
                        try {
                          const responses = await listGoogleFormResponses(existingFormIdInput);
                          setFormResponses(responses);
                          setStatusMessage(`Loaded ${responses.length} form response(s).`);
                        } catch (err) {
                          setErrorMessage(
                            err instanceof Error ? err.message : 'Could not fetch form responses.'
                          );
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Load Responses
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold font-display text-slate-900">
                  Active Google Form &amp; Resident Submissions
                </h3>
                {activeForm ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="text-sm font-bold text-slate-900">{activeForm.info.title}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      Form ID: {activeForm.formId}
                    </div>
                    <div className="flex items-center gap-4 pt-2">
                      {activeForm.responderUri && (
                        <a
                          href={activeForm.responderUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-blue-900 underline inline-flex items-center gap-1"
                        >
                          <span>Open Live Resident Form</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const resList = await listGoogleFormResponses(activeForm.formId);
                          setFormResponses(resList);
                          setStatusMessage(`Refreshed responses (${resList.length} total).`);
                        }}
                        className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline"
                      >
                        Refresh Responses ({formResponses.length})
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No Google Form selected yet. Click &ldquo;Generate Royal PG Google Form&rdquo; to
                    create one in your Google account.
                  </p>
                )}

                {formResponses.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {formResponses.map((resp) => (
                      <div key={resp.responseId} className="py-3 text-xs space-y-1">
                        <div className="font-semibold text-slate-900">
                          Response #{resp.responseId.slice(0, 8)} ·{' '}
                          {resp.respondentEmail || 'Anonymous Resident'}
                        </div>
                        <div className="text-slate-500 font-mono">
                          Submitted: {resp.lastSubmittedTime}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. GOOGLE CHAT VIEW */}
          {activeService === 'chat' && (
            <div className="space-y-4">
              {/* Mandatory Prerequisites Notice per workspace-integration references/chat.md */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 text-xs text-amber-950 space-y-1.5">
                <div className="font-bold">Google Chat API Prerequisites:</div>
                <div>
                  1. Requires a <strong>Business or Enterprise Google Workspace account</strong> with
                  Google Chat enabled (consumer <code className="font-mono">@gmail.com</code> accounts
                  are not supported by the Google Chat API).
                </div>
                <div>
                  2. One-time manual configuration is required on the{' '}
                  <strong>Google Chat API &gt; Configuration</strong> page in Google Cloud Console
                  (App name, Avatar URL, Description):{' '}
                  <a
                    href={GOOGLE_CHAT_CONSOLE_CONFIG_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-900 underline inline-flex items-center gap-1"
                  >
                    <span>Configure Google Chat App in Cloud Console</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold font-display text-slate-900">
                      Google Chat Spaces
                    </h3>
                    <button
                      type="button"
                      onClick={handleLoadChatSpaces}
                      className="text-xs font-semibold text-blue-900 hover:underline"
                    >
                      Load Spaces
                    </button>
                  </div>

                  {chatSpaces.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">
                      No Google Chat spaces loaded yet. Ensure your Workspace Chat app is configured
                      and click &ldquo;Load Spaces&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {chatSpaces.map((sp) => (
                        <button
                          key={sp.name}
                          type="button"
                          onClick={async () => {
                            setSelectedSpace(sp.name);
                            const msgs = await listGoogleChatMessages(sp.name);
                            setChatMessages(msgs);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                            selectedSpace === sp.name
                              ? 'bg-blue-950 text-white'
                              : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {sp.displayName || sp.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 space-y-3">
                    <label className="block text-xs font-medium text-slate-700">
                      Broadcast Announcement to Selected Space
                    </label>
                    <textarea
                      rows={3}
                      value={chatDraftText}
                      onChange={(e) => setChatDraftText(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                    />
                    <button
                      type="button"
                      disabled={!selectedSpace}
                      onClick={() =>
                        requestConfirmation({
                          title: 'Send Message to Google Chat Space?',
                          description: `This will post the message "${chatDraftText.slice(
                            0,
                            100
                          )}..." to ${selectedSpace} on your behalf.`,
                          confirmLabel: 'Send Chat Message',
                          execute: async () => {
                            const msg = await sendGoogleChatMessage(selectedSpace, chatDraftText);
                            setChatMessages((prev) => [msg, ...prev]);
                            setStatusMessage('Posted announcement to Google Chat space.');
                          },
                        })
                      }
                      className="w-full min-h-[44px] py-2.5 px-4 bg-blue-950 disabled:opacity-50 hover:bg-blue-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Announcement to Space</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
                  <h3 className="text-base font-bold font-display text-slate-900 mb-4">
                    Recent Space Messages
                  </h3>
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Select a Google Chat space on the left to view recent messages.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {chatMessages.map((m) => (
                        <div key={m.name} className="py-3 text-xs space-y-1">
                          <div className="font-semibold text-slate-900">
                            {m.sender?.displayName || 'Workspace Member'} ·{' '}
                            <span className="font-mono text-slate-400">{m.createTime || ''}</span>
                          </div>
                          <div className="text-slate-700">{m.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mandatory Confirmation Dialog for Mutating/Destructive Google Workspace Calls */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h4 className="text-base font-bold font-display text-slate-900">
              {pendingConfirm.title}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">{pendingConfirm.description}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = pendingConfirm;
                  setPendingConfirm(null);
                  setLoading(true);
                  setErrorMessage('');
                  try {
                    await action.execute();
                  } catch (err) {
                    setErrorMessage(
                      err instanceof Error ? err.message : 'Google Workspace operation failed.'
                    );
                  } finally {
                    setLoading(false);
                  }
                }}
                className={`min-h-[40px] px-4 py-2 text-white text-xs font-semibold rounded-xl ${
                  pendingConfirm.isDestructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-blue-950 hover:bg-blue-900'
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
