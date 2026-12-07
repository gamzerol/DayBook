import {
  LayoutDashboard,
  CalendarDays,
  ListTodo,
  Repeat2,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export const mainNavigation: NavigationItem[] = [
  {
    title: "Overview",
    href: "/overview",
    icon: LayoutDashboard,
  },
  {
    title: "Calendar",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    title: "Tasks",
    href: "/tasks",
    icon: ListTodo,
  },
  {
    title: "Habits",
    href: "/habits",
    icon: Repeat2,
  },
  {
    title: "Insights",
    href: "/insights",
    icon: ChartNoAxesCombined,
  },
  {
    title: "AI Planner",
    href: "/ai-planner",
    icon: Sparkles,
  },
];

export const secondaryNavigation: NavigationItem[] = [
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },
];
