'use client';

import { useState } from 'react';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Bot, MessageSquare, Plus, Trash2 } from 'lucide-react';
import UserProfile from './user-profile';
import type { User } from 'firebase/auth';
import { useChat } from '@/contexts/chat-provider';
import { ScrollArea } from './ui/scroll-area';
import { useAdmin } from '@/hooks/use-admin';
import { Edit } from 'lucide-react';

interface ChatSidebarProps {
  user: User;
}

export default function ChatSidebar({ user }: ChatSidebarProps) {
  const { sessions, activeSessionId, selectSession, createNewSession, deleteSession, renameSession, startRenameSession } = useChat();
  const { isAdmin } = useAdmin();

  const sortedSessions = Object.values(sessions).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <Sidebar 
      collapsible="icon" 
      variant="sidebar" 
      className="border-r border-sidebar-border"
    >
      <SidebarHeader className="h-16 items-center justify-start p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <span className="text-lg font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden">
                Scopie Chat
            </span>
        </div>
      </SidebarHeader>

      <SidebarContent className="p-2 pt-4">
        <Button className="w-full justify-start mb-4 shadow-sm" onClick={createNewSession}>
          <Plus className="mr-2 h-4 w-4" />
          <span className="group-data-[collapsible=icon]:hidden">New Chat</span>
        </Button>
        
        <div className="mb-4">
          <h3 className="text-sm font-medium text-sidebar-foreground/70 mb-2 px-2 group-data-[collapsible=icon]:hidden">
            Recent Chats
          </h3>
        </div>
        
        <ScrollArea className="flex-grow -mx-2">
          <SidebarMenu className="px-2">
            {sortedSessions.map((session) => (
              <SidebarMenuItem key={session.id} className="group/item">
                <div className="flex items-center justify-between w-full">
                  <SidebarMenuButton
                    isActive={session.id === activeSessionId}
                    onClick={() => selectSession(session.id)}
                    className="truncate flex-1 text-left"
                    tooltip={{ children: session.title, side: 'right' }}
                  >
                    <MessageSquare className="h-4 w-4" />
                      <span className="truncate ml-2">{session.title}</span>
                  </SidebarMenuButton>

                  <div className="flex items-center gap-1 ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        startRenameSession(session.id);
                      }}
                      aria-label={`Edit ${session.title}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSession(session.id);
                      }}
                      aria-label={`Delete ${session.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </ScrollArea>
      </SidebarContent>

             <SidebarFooter className="p-2 border-t border-sidebar-border">
               <UserProfile user={user} isAdmin={isAdmin} />
             </SidebarFooter>
    </Sidebar>
  );
}
