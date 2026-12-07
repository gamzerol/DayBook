"use client";

import { usePathname } from "next/navigation";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

import { mainNavigation, secondaryNavigation } from "@/config/navigation";

export function AppHeader() {
  const pathname = usePathname();

  const currentPage = [...mainNavigation, ...secondaryNavigation].find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
      <SidebarTrigger aria-label="Toggle sidebar" />

      <Separator
        orientation="vertical"
        className="data-[orientation=vertical]:h-5"
      />

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden sm:flex">Workspace</BreadcrumbItem>

          <BreadcrumbSeparator className="hidden sm:block" />

          <BreadcrumbItem>
            <BreadcrumbPage>{currentPage?.title ?? "DayBook"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}
