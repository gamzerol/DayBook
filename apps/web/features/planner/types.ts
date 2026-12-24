export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  completedAt: string | null;
}
export interface TaskPage {
  items: Task[];
  total: number;
  page: number;
  pageSize: number;
}
export type CalendarRole = "OWNER" | "EDITOR" | "VIEWER";
export interface Calendar {
  id: string;
  name: string;
  color: string;
  isPersonal: boolean;
  role: CalendarRole;
}
export interface EventItem {
  id: string;
  calendarId: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  taskId: string | null;
}
export interface Member {
  userId: string;
  role: "VIEWER" | "EDITOR";
  status: "INVITED" | "ACCEPTED";
  user: { email: string; firstName: string; lastName: string };
}
export interface Invitation {
  calendarId: string;
  role: "VIEWER" | "EDITOR";
  calendar: { name: string; owner: { firstName: string; lastName: string } };
}
export interface Habit {
  id: string;
  name: string;
  color: string;
  weekdays: number[];
  startDate: string;
  streak: number;
  logs: string[];
}
export interface Insights {
  start: string;
  end: string;
  series: {
    date: string;
    tasks: number;
    plannedMinutes: number;
    scheduled: number;
    completed: number;
  }[];
  totals: {
    tasks: number;
    plannedMinutes: number;
    scheduled: number;
    completed: number;
    habitRate: number | null;
  };
  taskStatus: { status: TaskStatus; count: number }[];
}
export interface Overview {
  today: string;
  tasks: Pick<Task, "id" | "title" | "priority" | "status" | "dueDate">[];
  events: (EventItem & { calendar: { name: string; color: string } })[];
  habits: { scheduled: number; completed: number };
  openTasks: number;
  completedTasks: number;
}
export interface DraftBlock {
  taskId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  reason: string;
}
export interface Draft {
  summary: string;
  blocks: DraftBlock[];
}
