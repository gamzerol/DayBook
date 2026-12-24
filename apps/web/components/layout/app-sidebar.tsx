"use client";
import { useUser } from "@/features/auth/auth-gate";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarSeparator,
} from "@/components/ui/sidebar";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { BrandLogo } from "@/components/shared/brand-logo";
import { AppNavigation } from "./app-navigation";

import { mainNavigation, secondaryNavigation } from "@/config/navigation";

export function AppSidebar() {
  const user = useUser();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
        <BrandLogo />
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>

          <SidebarGroupContent>
            <AppNavigation items={mainNavigation} />
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <AppNavigation items={secondaryNavigation} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="p-4 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3">
          <Avatar className="size-9 shrink-0">
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {user.firstName[0]}
              {user.lastName[0]}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-medium">
              {user.firstName} {user.lastName}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              Personal workspace
            </p>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
