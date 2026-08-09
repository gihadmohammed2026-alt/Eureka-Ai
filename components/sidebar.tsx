'use client';

import * as React from 'react';
import {
  Plus,
  Search,
  MessageSquare,
  Pin,
  Trash2,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeft,
  X,
  Folder,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  FolderInput,
  LogOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { DbConversation } from '@/lib/db-safe';

interface SidebarProps {
  conversations: DbConversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  onSetFolder: (id: string, folder: string | null) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  view: 'chat' | 'analytics' | 'settings';
  onViewChange: (v: 'chat' | 'analytics' | 'settings') => void;
  search: string;
  onSearchChange: (s: string) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

function groupByDate(items: DbConversation[]) {
  const groups: Record<string, DbConversation[]> = {};
  const now = new Date();
  for (const c of items) {
    const d = new Date(c.updated_at);
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
    let key: string;
    if (diffDays === 0) key = 'Today';
    else if (diffDays === 1) key = 'Yesterday';
    else if (diffDays < 7) key = 'Previous 7 days';
    else if (diffDays < 30) key = 'Previous 30 days';
    else key = 'Older';
    if (!groups[key]) groups[key] = [];
    groups[key].push(c);
  }
  return groups;
}

export function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onTogglePin,
  onSetFolder,
  collapsed,
  onToggleCollapse,
  view,
  onViewChange,
  search,
  onSearchChange,
  mobileOpen,
  onMobileClose,
  userEmail,
  onSignOut,
}: SidebarProps) {
  const [folderFilter, setFolderFilter] = React.useState<string | null>(null);
  const [collapsedFolders, setCollapsedFolders] = React.useState<Set<string>>(new Set());

  const folders = React.useMemo(() => {
    const set = new Set<string>();
    for (const c of conversations) {
      if (c.folder) set.add(c.folder);
    }
    return Array.from(set).sort();
  }, [conversations]);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    let sorted = [...conversations].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
    if (folderFilter !== null) {
      sorted = sorted.filter((c) => (c.folder || null) === folderFilter);
    }
    if (!q) return sorted;
    return sorted.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, search, folderFilter]);

  const pinned = filtered.filter((c) => c.pinned);
  const inFolders = React.useMemo(() => {
    const map: Record<string, DbConversation[]> = {};
    for (const f of folders) map[f] = [];
    const noFolder: DbConversation[] = [];
    for (const c of filtered) {
      if (c.pinned) continue;
      if (c.folder && map[c.folder]) {
        map[c.folder].push(c);
      } else {
        noFolder.push(c);
      }
    }
    return { map, noFolder };
  }, [filtered, folders]);

  const groups = groupByDate(inFolders.noFolder);

  const toggleFolder = (f: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  };

  if (collapsed && !mobileOpen) {
    return (
      <div className="hidden md:flex w-14 shrink-0 flex-col items-center gap-2 border-r border-white/10 bg-sidebar py-3 text-sidebar-foreground">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={onToggleCollapse} className="h-9 w-9" aria-label="Expand sidebar">
              <PanelLeft className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Expand sidebar</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={onNew} className="h-9 w-9" aria-label="New chat">
              <Plus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">New chat</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={view === 'analytics' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => onViewChange('analytics')}
              className="h-9 w-9"
              aria-label="Analytics"
            >
              <BarChart3 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Analytics</TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={onMobileClose}
        />
      )}
      <aside
        className={cn(
          'fixed md:relative z-50 md:z-auto inset-y-0 left-0 flex w-64 shrink-0 flex-col border-r border-white/10 bg-sidebar text-sidebar-foreground transition-transform md:transition-none',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
      >
        {/* Brand */}
        <div className="flex h-14 items-center gap-3 border-b border-white/10 px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5"><img src="/brand/reeka-logo.png" alt="Reeka AI" className="h-8 w-8 shrink-0 rounded-md object-contain" /><span className="truncate text-sm font-semibold text-white">Reeka AI</span></div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="hidden h-8 w-8 text-white/70 hover:bg-white/10 hover:text-white md:flex" onClick={onToggleCollapse} aria-label="Collapse sidebar">
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Collapse sidebar</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-white/70 hover:bg-white/10 hover:text-white md:hidden" onClick={onMobileClose} aria-label="Close sidebar">
                <X className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Close sidebar</TooltipContent>
          </Tooltip>
        </div>

        {/* New chat */}
        <div className="p-3">
          <Button onClick={onNew} className="w-full justify-start gap-2 shadow-sm">
            <Plus className="h-4 w-4" />
            New chat
          </Button>
        </div>

        {/* Search */}
        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats"
              className="h-9 rounded-md border-border bg-background pl-8 text-sm shadow-none"
            />
          </div>
        </div>

        {/* Folder filter row */}
        {folders.length > 0 && (
          <div className="px-3 pb-2 flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setFolderFilter(null)}
              className={cn(
                'flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors',
                folderFilter === null
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              All
            </button>
            {folders.map((f) => (
              <button
                key={f}
                onClick={() => setFolderFilter(f)}
                className={cn(
                  'flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors',
                  folderFilter === f
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Folder className="h-2.5 w-2.5" />
                {f}
              </button>
            ))}
          </div>
        )}

        {/* Nav */}
        <div className="space-y-1 px-3 pb-2">
          <Button
            variant={view === 'chat' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('chat')}
            className="w-full justify-start gap-2 text-xs"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chats
          </Button>
          <Button
            variant={view === 'analytics' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('analytics')}
            className="w-full justify-start gap-2 text-xs"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </Button>
        </div>

        {/* Conversation list */}
        <ScrollArea className="flex-1 px-2">
          <div className="space-y-1 pb-4">
            {pinned.length > 0 && (
              <>
                <div className="px-2 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                  <Pin className="h-2.5 w-2.5" /> Pinned
                </div>
                {pinned.map((c) => (
                  <ConversationItem
                    key={c.id}
                    c={c}
                    active={c.id === activeId}
                    onSelect={onSelect}
                    onDelete={onDelete}
                    onTogglePin={onTogglePin}
                    onSetFolder={onSetFolder}
                    folders={folders}
                  />
                ))}
              </>
            )}

            {/* Folder groups */}
            {folders.map((f) => {
              const items = inFolders.map[f] || [];
              if (items.length === 0) return null;
              const isCollapsed = collapsedFolders.has(f);
              return (
                <React.Fragment key={f}>
                  <div
                    className="px-2 pt-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1 cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => toggleFolder(f)}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-2.5 w-2.5" />
                    ) : (
                      <ChevronDown className="h-2.5 w-2.5" />
                    )}
                    <Folder className="h-2.5 w-2.5" />
                    {f}
                    <span className="ml-auto text-[9px] opacity-60">{items.length}</span>
                  </div>
                  {!isCollapsed &&
                    items.map((c) => (
                      <ConversationItem
                        key={c.id}
                        c={c}
                        active={c.id === activeId}
                        onSelect={onSelect}
                        onDelete={onDelete}
                        onTogglePin={onTogglePin}
                        onSetFolder={onSetFolder}
                        folders={folders}
                      />
                    ))}
                </React.Fragment>
              );
            })}

            {/* Date groups (no folder) */}
            {Object.entries(groups).map(([label, items]) => (
              <React.Fragment key={label}>
                <div className="px-2 pt-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {label}
                </div>
                {items.map((c) => (
                  <ConversationItem
                    key={c.id}
                    c={c}
                    active={c.id === activeId}
                    onSelect={onSelect}
                    onDelete={onDelete}
                    onTogglePin={onTogglePin}
                    onSetFolder={onSetFolder}
                    folders={folders}
                  />
                ))}
              </React.Fragment>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                No conversations yet.
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-white/10 p-3 space-y-1">
          <Button
            variant={view === 'settings' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('settings')}
            className="w-full justify-start gap-2 text-xs"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </Button>
          {userEmail && (
            <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
              <span className="min-w-0 flex-1 truncate text-[11px] text-white/50" title={userEmail}>{userEmail}</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={onSignOut} className="shrink-0 text-white/50 hover:text-white" aria-label="Sign out">
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function ConversationItem({
  c,
  active,
  onSelect,
  onDelete,
  onTogglePin,
  onSetFolder,
  folders,
}: {
  c: DbConversation;
  active: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  onSetFolder: (id: string, folder: string | null) => void;
  folders: string[];
}) {
  const [newFolderName, setNewFolderName] = React.useState('');
  const [showNewFolder, setShowNewFolder] = React.useState(false);

  const handleNewFolder = () => {
    const name = newFolderName.trim();
    if (name) {
      onSetFolder(c.id, name);
      setNewFolderName('');
      setShowNewFolder(false);
    }
  };

  return (
    <div
      className={cn(
        'group flex items-center gap-2 rounded-md px-2.5 py-2 text-sm cursor-pointer transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground/65 hover:bg-white/10 hover:text-sidebar-foreground'
      )}
      onClick={() => onSelect(c.id)}
    >
      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
      <span className="flex-1 truncate text-xs">{c.title}</span>
      {c.folder && (
        <Folder className="h-2.5 w-2.5 shrink-0 opacity-40" />
      )}
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground"
                aria-label="Move to folder"
              >
                <FolderInput className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Move to folder</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            onClick={(e) => { e.stopPropagation(); onSetFolder(c.id, null); }}
            className="text-xs"
          >
            No folder
          </DropdownMenuItem>
          {folders.map((f) => (
            <DropdownMenuItem
              key={f}
              onClick={(e) => { e.stopPropagation(); onSetFolder(c.id, f); }}
              className={cn('text-xs', c.folder === f && 'font-medium')}
            >
              <Folder className="h-3 w-3 mr-1.5" />
              {f}
            </DropdownMenuItem>
          ))}
          {showNewFolder ? (
            <div className="px-2 py-1.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="h-7 text-xs"
                onKeyDown={(e) => e.key === 'Enter' && handleNewFolder()}
                autoFocus
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="icon" className="h-7 w-7" onClick={handleNewFolder} aria-label="Create folder">
                    <FolderPlus className="h-3 w-3" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Create folder</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <DropdownMenuItem
              onClick={(e) => { e.stopPropagation(); setShowNewFolder(true); }}
              className="text-xs"
            >
              <FolderPlus className="h-3 w-3 mr-1.5" />
              New folder...
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(c.id, !c.pinned);
            }}
            className={cn(
              'opacity-0 group-hover:opacity-100 transition-opacity',
              c.pinned && 'opacity-100 text-primary'
            )}
            aria-label={c.pinned ? 'Unpin conversation' : 'Pin conversation'}
          >
            <Pin className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{c.pinned ? 'Unpin conversation' : 'Pin conversation'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(c.id);
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
            aria-label="Delete conversation"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent>Delete conversation</TooltipContent>
      </Tooltip>
    </div>
  );
}
