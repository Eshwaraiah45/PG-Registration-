import { FIREBASE_PROJECT_ID, getAccessToken } from '../firebase';

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
}

export interface GoogleFormInfo {
  formId: string;
  info: {
    title: string;
    documentTitle?: string;
    description?: string;
  };
  responderUri?: string;
}

export interface GoogleFormResponseItem {
  responseId: string;
  createTime: string;
  lastSubmittedTime: string;
  respondentEmail?: string;
  answers?: Record<
    string,
    {
      questionId: string;
      textAnswers?: { answers: { value: string }[] };
    }
  >;
}

export interface GoogleChatSpace {
  name: string;
  displayName?: string;
  spaceType?: string;
}

export interface GoogleChatMessage {
  name: string;
  text?: string;
  createTime?: string;
  sender?: {
    displayName?: string;
    type?: string;
  };
}

async function requireToken(): Promise<string> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('NO_WORKSPACE_TOKEN');
  }
  return token;
}

// ============================================================================
// 1. Google Calendar API (Rent Due Dates, Student Check-Ins & Room Inspections)
// ============================================================================
export async function listPgCalendarEvents(): Promise<CalendarEventItem[]> {
  const token = await requireToken();
  const timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      timeMin
    )}&maxResults=25&singleEvents=true&orderBy=startTime`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Calendar API error (${res.status})`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function createCalendarRentReminderEvent(params: {
  summary: string;
  description: string;
  dueDateStr: string; // YYYY-MM-DD
  attendeeEmail?: string;
  location?: string;
}): Promise<CalendarEventItem> {
  const token = await requireToken();
  const body: Record<string, unknown> = {
    summary: params.summary,
    description: params.description,
    location: params.location || 'Royal PG – Boys & Girls Luxury Co-Living',
    start: { date: params.dueDateStr },
    end: { date: params.dueDateStr },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 24 * 60 },
        { method: 'popup', minutes: 120 },
      ],
    },
  };
  if (params.attendeeEmail) {
    body.attendees = [{ email: params.attendeeEmail }];
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to create calendar event (${res.status})`);
  }
  return res.json();
}

export async function createStudentCheckInCalendarEvent(params: {
  studentName: string;
  roomNumber: string;
  bedNumber: string;
  gender: 'Boys' | 'Girls';
  joiningDate: string; // YYYY-MM-DD
  monthlyRent: number;
  advanceAmount: number;
  mobile: string;
  email?: string;
}): Promise<CalendarEventItem> {
  const summary = `[Royal PG Check-In] ${params.studentName} · Room ${params.roomNumber} (${params.bedNumber})`;
  const description = [
    `Student Check-In & Room Handover Schedule`,
    `Resident: ${params.studentName} (${params.gender} Wing)`,
    `Assigned Room: Room ${params.roomNumber} · ${params.bedNumber}`,
    `Mobile: ${params.mobile}`,
    `Monthly Rent: Rs. ${params.monthlyRent.toLocaleString('en-IN')}`,
    `Security Advance: Rs. ${params.advanceAmount.toLocaleString('en-IN')}`,
    `Checklist: Biometric enrollment, room key handover, Wi-Fi onboarding & inventory sign-off.`,
  ].join('\n');

  return createCalendarRentReminderEvent({
    summary,
    description,
    dueDateStr: params.joiningDate,
    attendeeEmail: params.email,
    location: `Royal PG · ${params.gender} Wing · Room ${params.roomNumber}`,
  });
}

export async function createRoomInspectionCalendarEvent(params: {
  roomNumber: string;
  floorNumber: number;
  category: 'Boys' | 'Girls' | 'All Wings';
  inspectionDate: string; // YYYY-MM-DD
  inspectionType: string;
  checklistNotes: string;
}): Promise<CalendarEventItem> {
  const summary = `[Royal PG Inspection] Room ${params.roomNumber} (${params.category}) – ${params.inspectionType}`;
  const description = [
    `Room Inspection & Maintenance Reminder`,
    `Target: Room ${params.roomNumber} · Floor ${params.floorNumber} (${params.category})`,
    `Inspection Category: ${params.inspectionType}`,
    `Inspector Checklist: ${params.checklistNotes}`,
  ].join('\n');

  return createCalendarRentReminderEvent({
    summary,
    description,
    dueDateStr: params.inspectionDate,
    location: `Royal PG · Floor ${params.floorNumber} · Room ${params.roomNumber}`,
  });
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const token = await requireToken();
  const safeId = encodeURIComponent(eventId.trim());
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${safeId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to delete calendar event (${res.status})`);
  }
}

// ============================================================================
// 2. Google Tasks API (PG Maintenance, Complaint Follow-ups & Rent Checks)
// ============================================================================
export async function getDefaultTaskListId(): Promise<string> {
  const token = await requireToken();
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Tasks API error (${res.status})`);
  }
  const data = await res.json();
  const firstList = data.items?.[0];
  return firstList?.id || '@default';
}

export async function listPgTasks(): Promise<GoogleTaskItem[]> {
  const token = await requireToken();
  const res = await fetch(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showCompleted=true&maxResults=25',
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Tasks API error (${res.status})`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function createPgTask(params: {
  title: string;
  notes: string;
  dueDateStr?: string;
}): Promise<GoogleTaskItem> {
  const token = await requireToken();
  const payload: Record<string, unknown> = {
    title: params.title,
    notes: params.notes,
  };
  if (params.dueDateStr) {
    payload.due = new Date(`${params.dueDateStr}T09:00:00Z`).toISOString();
  }
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to create Google Task (${res.status})`);
  }
  return res.json();
}

export async function togglePgTaskStatus(
  taskId: string,
  completed: boolean
): Promise<GoogleTaskItem> {
  const token = await requireToken();
  const safeId = encodeURIComponent(taskId.trim());
  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${safeId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: completed ? 'completed' : 'needsAction',
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to update Google Task (${res.status})`);
  }
  return res.json();
}

export async function deletePgTask(taskId: string): Promise<void> {
  const token = await requireToken();
  const safeId = encodeURIComponent(taskId.trim());
  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${safeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to delete Google Task (${res.status})`);
  }
}

// ============================================================================
// 3. Google Forms API (Student Onboarding / Feedback / Complaint Intake Form)
// ============================================================================
export async function createRoyalPgFeedbackForm(title: string): Promise<GoogleFormInfo> {
  const token = await requireToken();
  // Step 1: Create the form with info.title
  const createRes = await fetch('https://forms.googleapis.com/v1/forms', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      info: {
        title,
        documentTitle: title,
      },
    }),
  });
  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to create Google Form (${createRes.status})`);
  }
  const createdForm: GoogleFormInfo = await createRes.json();
  const safeFormId = encodeURIComponent(createdForm.formId.trim());

  // Step 2: Add PG Student Resident & Feedback Questions via batchUpdate
  await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          updateFormInfo: {
            info: {
              title,
              description:
                'Official Royal PG Boys & Girls Accommodation Resident Feedback, Room Maintenance & Mess Rating Form.',
            },
            updateMask: 'description',
          },
        },
        {
          createItem: {
            item: {
              title: 'Resident Full Name & Room Number',
              questionItem: {
                question: {
                  required: true,
                  textQuestion: { paragraph: false },
                },
              },
            },
            location: { index: 0 },
          },
        },
        {
          createItem: {
            item: {
              title: 'Issue or Feedback Category',
              questionItem: {
                question: {
                  required: true,
                  choiceQuestion: {
                    type: 'RADIO',
                    options: [
                      { value: 'Plumbing & Water' },
                      { value: 'Electrical & AC' },
                      { value: 'Wi-Fi & Internet' },
                      { value: 'Food & Mess' },
                      { value: 'Housekeeping' },
                    ],
                  },
                },
              },
            },
            location: { index: 1 },
          },
        },
        {
          createItem: {
            item: {
              title: 'Detailed Description or Suggestion',
              questionItem: {
                question: {
                  required: true,
                  textQuestion: { paragraph: true },
                },
              },
            },
            location: { index: 2 },
          },
        },
      ],
    }),
  });

  return getGoogleFormDetails(createdForm.formId);
}

export async function getGoogleFormDetails(formId: string): Promise<GoogleFormInfo> {
  const token = await requireToken();
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to load Google Form (${res.status})`);
  }
  return res.json();
}

export async function listGoogleFormResponses(formId: string): Promise<GoogleFormResponseItem[]> {
  const token = await requireToken();
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to fetch Form responses (${res.status})`);
  }
  const data = await res.json();
  return data.responses || [];
}

// ============================================================================
// 4. Google Chat API (PG Community Spaces & Rent Announcements)
// ============================================================================
export const GOOGLE_CHAT_CONSOLE_CONFIG_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${FIREBASE_PROJECT_ID}`;

export async function listGoogleChatSpaces(): Promise<GoogleChatSpace[]> {
  const token = await requireToken();
  const res = await fetch('https://chat.googleapis.com/v1/spaces', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const rawMessage =
      err?.error?.message ||
      `Google Chat API error (${res.status}). Ensure you have a Google Workspace Business/Enterprise account and have configured the Google Chat app in Google Cloud Console.`;
    throw new Error(rawMessage);
  }
  const data = await res.json();
  return data.spaces || [];
}

export async function listGoogleChatMessages(spaceName: string): Promise<GoogleChatMessage[]> {
  const token = await requireToken();
  const cleanSpace = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const res = await fetch(`https://chat.googleapis.com/v1/${cleanSpace}/messages?pageSize=15`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to list Chat messages (${res.status})`);
  }
  const data = await res.json();
  return data.messages || [];
}

export async function sendGoogleChatMessage(
  spaceName: string,
  text: string
): Promise<GoogleChatMessage> {
  const token = await requireToken();
  const cleanSpace = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const res = await fetch(`https://chat.googleapis.com/v1/${cleanSpace}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Failed to send Chat message (${res.status})`);
  }
  return res.json();
}
