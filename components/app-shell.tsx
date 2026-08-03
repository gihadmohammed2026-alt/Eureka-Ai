'use client';

import * as React from 'react';
import { BarChart3, ArrowLeft, PanelLeft, Menu, Download, Circle, Copy, MoreHorizontal, Plus, Share2, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { ThemeToggle } from '@/components/theme-toggle';
import { Sidebar } from '@/components/sidebar';
import { ChatInput } from '@/components/chat-input-v4';
import { MessageBubble } from '@/components/message-bubble-v2';
import { Landing } from '@/components/landing';
import { StatCards } from '@/components/stat-cards';
import { Charts } from '@/components/charts';
import { ProviderBreakdown } from '@/components/provider-breakdown';
import { SettingsView } from '@/components/settings-view';
import { toast } from 'sonner';
import type { ChatMessage } from '@/lib/eureka/types';
import { orchestrate } from '@/lib/eureka/orchestrator';
import {
  createConversation,
  listConversations,
  getMessages,
  addMessage,
  updateConversation,
  deleteConversation,
  touchConversation,
  recordUsageEvent,
  type DbConversation,
} from '@/lib/db-safe';
import {
  fetchUsageEvents,
  aggregateStats,
  type DbUsageEvent,
} from '@/lib/analytics';
import { exportUsageCsv } from '@/lib/export';
import { ComparisonView } from '@/components/comparison-view';
import { compareModels } from '@/lib/eureka/compare';
import type { ComparisonResult } from '@/lib/eureka/types';
import { BudgetWidget } from '@/components/budget-widget';
import { ResearchPanel, ResearchSources } from '@/components/research-panel';
import { deepResearch } from '@/lib/eureka/research-live';
import type { ResearchStep, DeepResearchResult } from '@/lib/eureka/types';
import { PlanReview } from '@/components/plan-review';
import { RoutingDetails } from '@/components/routing-details';
import type { CompareSelection } from '@/components/compare-model-picker';
import { AgentRunPanel } from '@/components/agent-run-panel';
import { checkDeerFlow, runDeerFlowAgent, type AgentRunEvent } from '@/lib/deerflow';

type View = 'landing' | 'chat' | 'analytics' | 'settings';

export function AppShell() {
  const [view, setView] = React.useState<View>('landing');
  const [sidebarView, setSidebarView] = React.useState<'chat' | 'analytics' | 'settings'>('chat');
  const [conversations, setConversations] = React.useState<DbConversation[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [streaming, setStreaming] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [events, setEvents] = React.useState<DbUsageEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = React.useState(false);
  const [compareMode, setCompareMode] = React.useState(false);
  const [compareSelection, setCompareSelection] = React.useState<CompareSelection>({
    modelAId: 'claude-3-5-sonnet',
    modelBId: 'gpt-4o',
  });
  const [comparison, setComparison] = React.useState<ComparisonResult | null>(null);
  const [comparing, setComparing] = React.useState(false);
  const [researchMode, setResearchMode] = React.useState(false);
  const [researchSteps, setResearchSteps] = React.useState<ResearchStep[]>([]);
  const [researchResult, setResearchResult] = React.useState<DeepResearchResult | null>(null);
  const [researching, setResearching] = React.useState(false);
  const [planForReview, setPlanForReview] = React.useState<string[] | null>(null);
  const [agentMode, setAgentMode] = React.useState(false);
  const [agentConnected, setAgentConnected] = React.useState<boolean | null>(null);
  const [agentRunning, setAgentRunning] = React.useState(false);
  const [agentThreadId, setAgentThreadId] = React.useState<string | null>(null);
  const [agentEvents, setAgentEvents] = React.useState<AgentRunEvent[]>([]);
  const planResolveRef = React.useRef<((v: { approved: boolean; plan: string[] }) => void) | null>(null);

  React.useEffect(() => {
    refreshConversations();
    const savedPair = window.localStorage.getItem('eureka-compare-models');
    if (savedPair) {
      try {
        const parsed = JSON.parse(savedPair) as CompareSelection;
        if (parsed.modelAId && parsed.modelBId && parsed.modelAId !== parsed.modelBId) setCompareSelection(parsed);
      } catch {
        window.localStorage.removeItem('eureka-compare-models');
      }
    }
  }, []);

  const handleCompareSelectionChange = React.useCallback((selection: CompareSelection) => {
    setCompareSelection(selection);
    window.localStorage.setItem('eureka-compare-models', JSON.stringify(selection));
  }, []);

  function handleToggleAgent(enabled: boolean) {
    setAgentMode(enabled);
    if (enabled) {
      setResearchMode(false);
      setCompareMode(false);
      setAgentConnected(null);
      void checkDeerFlow().then(setAgentConnected).catch(() => setAgentConnected(false));
    }
  }

  async function refreshConversations() {
    try {
      const list = await listConversations();
      setConversations(list);
    } catch (err) {
      console.error('Failed to load conversations', err);
    }
  }

  async function loadMessages(id: string) {
    setLoadingMessages(true);
    try {
      const msgs = await getMessages(id);
      setMessages(msgs);
    } catch (err) {
      console.error('Failed to load messages', err);
      toast.error('Could not load this conversation');
    } finally {
      setLoadingMessages(false);
    }
  }

  async function handleNew() {
    try {
      const conv = await createConversation('New chat');
      setConversations((c) => [conv, ...c]);
      setActiveId(conv.id);
      setMessages([]);
      setView('chat');
      setSidebarView('chat');
      setMobileSidebarOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Could not create a new chat');
    }
  }

  async function handleSelect(id: string) {
    setActiveId(id);
    setView('chat');
    setSidebarView('chat');
    setMobileSidebarOpen(false);
    await loadMessages(id);
  }

  async function handleDelete(id: string) {
    try {
      await deleteConversation(id);
      setConversations((c) => c.filter((x) => x.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      toast.success('Conversation deleted');
    } catch (err) {
      console.error(err);
      toast.error('Could not delete conversation');
    }
  }

  async function handleTogglePin(id: string, pinned: boolean) {
    try {
      await updateConversation(id, { pinned });
      setConversations((c) =>
        c.map((x) => (x.id === id ? { ...x, pinned } : x))
      );
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSetFolder(id: string, folder: string | null) {
    try {
      await updateConversation(id, { folder });
      setConversations((c) =>
        c.map((x) => (x.id === id ? { ...x, folder } : x))
      );
    } catch (err) {
      console.error(err);
      toast.error('Could not move conversation');
    }
  }

  function getConversationTranscript() {
    const conversation = conversations.find((item) => item.id === activeId);
    if (!conversation) return null;
    const text = messages
      .filter((message) => message.role !== 'system')
      .map((message) => `${message.role === 'user' ? 'You' : 'Eureka AI'}:\n${message.content}`)
      .join('\n\n');
    return { conversation, text };
  }

  async function handleFavoriteActive() {
    const conversation = conversations.find((item) => item.id === activeId);
    if (!conversation) return;
    const nextPinned = !conversation.pinned;
    await handleTogglePin(conversation.id, nextPinned);
    toast.success(nextPinned ? 'Added to favorites' : 'Removed from favorites');
  }

  async function handleShareActive() {
    const transcript = getConversationTranscript();
    if (!transcript) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: transcript.conversation.title, text: transcript.text });
      } else {
        await navigator.clipboard.writeText(transcript.text);
        toast.success('Conversation copied for sharing');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      toast.error('Could not share this conversation');
    }
  }

  async function handleCopyActive() {
    const transcript = getConversationTranscript();
    if (!transcript) return;
    await navigator.clipboard.writeText(transcript.text);
    toast.success('Conversation copied');
  }

  function handleExportActive() {
    const transcript = getConversationTranscript();
    if (!transcript) return;
    const blob = new Blob([transcript.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${transcript.conversation.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'eureka-conversation'}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success('Conversation exported');
  }

  async function handleDeleteActive() {
    if (!activeId || !window.confirm('Delete this conversation permanently?')) return;
    await handleDelete(activeId);
  }

  async function handleSend(text: string) {
    let convId = activeId;
    if (!convId) {
      try {
        const conv = await createConversation(text.slice(0, 40) || 'New chat');
        convId = conv.id;
        setConversations((c) => [conv, ...c]);
        setActiveId(conv.id);
      } catch {
        toast.error('Could not start a conversation');
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      createdAt: Date.now(),
    };
    setMessages((m) => [...m, userMsg]);

    if (messages.length === 0) {
      const title = text.slice(0, 50) + (text.length > 50 ? '…' : '');
      updateConversation(convId!, { title }).catch(() => {});
      setConversations((c) =>
        c.map((x) => (x.id === convId ? { ...x, title } : x))
      );
    }

    setStreaming(true);
    setComparison(null);
    setResearchSteps([]);
    setResearchResult(null);

    if (agentMode) {
      setAgentRunning(true);
      setAgentEvents([]);
      const assistantId = crypto.randomUUID();
      setMessages((current) => [...current, { id: assistantId, role: 'assistant', content: '', createdAt: Date.now() }]);
      try {
        const result = await runDeerFlowAgent({
          prompt: text,
          threadId: agentThreadId,
          onEvent: (event) => setAgentEvents((current) => [...current, event]),
          onChunk: (chunk) => setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + chunk } : message)),
        });
        setAgentConnected(true);
        setAgentThreadId(result.threadId);
        setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: result.content } : message));
        await addMessage(convId!, { role: 'user', content: text, createdAt: userMsg.createdAt });
        await addMessage(convId!, { role: 'assistant', content: result.content, model: 'deerflow-agent', tokens: Math.ceil((text.length + result.content.length) / 4), cost: 0, saved: 0, viaSkill: false, viaCache: false, createdAt: Date.now() });
        await touchConversation(convId!);
        refreshConversations();
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'DeerFlow agent failed';
        setAgentConnected(false);
        setAgentEvents((current) => [...current, { id: crypto.randomUUID(), kind: 'error', label: 'Agent task failed', detail, status: 'error' }]);
        setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: 'Agent Task is unavailable: ' + detail } : message));
        toast.error('DeerFlow is not available. Start the service on port 2026.');
      } finally {
        setAgentRunning(false);
        setStreaming(false);
      }
      return;
    }

    if (researchMode) {
      setResearching(true);
      const assistantId = crypto.randomUUID();
      setMessages((m) => [
        ...m,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
        },
      ]);
      try {
        const result = await deepResearch({
          query: text,
          onStepUpdate: (steps) => setResearchSteps(steps),
          onChunk: (chunk) => {
            setMessages((m) =>
              m.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, content: msg.content + chunk }
                  : msg
              )
            );
          },
          onPlanReady: (plan) => {
            setPlanForReview(plan);
          },
          waitForPlanApproval: () => {
            return new Promise<{ approved: boolean; plan: string[] }>((resolve) => {
              planResolveRef.current = resolve;
            });
          },
        });
        if (!result) {
          setMessages((m) => m.filter((msg) => msg.id !== assistantId));
          toast.info('Research cancelled');
          return;
        }
        setResearchResult(result);
        setResearchSteps(result.steps);

        await addMessage(convId!, {
          role: 'user',
          content: text,
          createdAt: userMsg.createdAt,
        });
        await addMessage(convId!, {
          role: 'assistant',
          content: result.synthesis,
          model: 'claude-sonnet',
          provider: 'claude',
          tokens: Math.ceil(text.length / 4) + Math.ceil(result.synthesis.length / 4),
          cost: result.totalCost,
          saved: 0,
          viaSkill: false,
          viaCache: false,
          createdAt: Date.now(),
        });
        await touchConversation(convId!);
        refreshConversations();
      } catch (err) {
        console.error(err);
        toast.error('Deep research failed');
      } finally {
        setResearching(false);
        setStreaming(false);
      }
      return;
    }

    if (compareMode) {
      setComparing(true);
      try {
        const history = messages;
        const result = await compareModels({
          prompt: text,
          history,
          modelAId: compareSelection.modelAId,
          modelBId: compareSelection.modelBId,
          onChunkA: (chunk: string) => {
            setComparison((c) =>
              c ? { ...c, contentA: c.contentA + chunk } : c
            );
          },
          onChunkB: (chunk: string) => {
            setComparison((c) =>
              c ? { ...c, contentB: c.contentB + chunk } : c
            );
          },
        });
        setComparison(result);

        await addMessage(convId!, {
          role: 'user',
          content: text,
          createdAt: userMsg.createdAt,
        });
        await addMessage(convId!, {
          role: 'assistant',
          content: `[A/B Comparison]\n\n**Model A (${result.modelA.label}):**\n${result.contentA}\n\n---\n\n**Model B (${result.modelB.label}):**\n${result.contentB}`,
          model: result.modelA.id,
          provider: result.providerA.id,
          tokens: result.tokensA + result.tokensB,
          cost: result.costA + result.costB,
          saved: 0,
          viaSkill: false,
          viaCache: false,
          createdAt: Date.now(),
        });
        await touchConversation(convId!);
        refreshConversations();
      } catch (err) {
        console.error(err);
        toast.error('Comparison failed');
      } finally {
        setComparing(false);
        setStreaming(false);
      }
      return;
    }

    const assistantId = crypto.randomUUID();
    setMessages((m) => [
      ...m,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      },
    ]);

    try {
      const history = messages;
      const { content, trace } = await orchestrate({
        prompt: text,
        history,
        onChunk: (chunk: string) => {
          setMessages((m) =>
            m.map((msg) =>
              msg.id === assistantId ? { ...msg, content: msg.content + chunk } : msg
            )
          );
        },
      });

      await addMessage(convId!, {
        role: 'user',
        content: text,
        createdAt: userMsg.createdAt,
      });

      await addMessage(convId!, {
        role: 'assistant',
        content,
        model: trace.modelUsed,
        provider: trace.providerUsed,
        tokens: trace.actualInputTokens + trace.actualOutputTokens,
        cost: trace.actualCost,
        saved: trace.savings,
        viaSkill: trace.usedSkill,
        viaCache: trace.usedCache,
        trace,
        createdAt: Date.now(),
      });

      setMessages((m) =>
        m.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                model: trace.modelUsed,
                provider: trace.providerUsed,
                tokens: trace.actualInputTokens + trace.actualOutputTokens,
                cost: trace.actualCost,
                saved: trace.savings,
                viaSkill: trace.usedSkill,
                viaCache: trace.usedCache,
                trace,
              }
            : msg
        )
      );

      await recordUsageEvent(trace, convId);
      await touchConversation(convId!);
      refreshConversations();
    } catch (err) {
      console.error(err);
      setMessages((m) =>
        m.map((msg) =>
          msg.id === assistantId
            ? { ...msg, content: 'Something went wrong. Please try again.' }
            : msg
        )
      );
      toast.error('The orchestrator encountered an error');
    } finally {
      setStreaming(false);
    }
  }

  function handleViewChange(v: 'chat' | 'analytics' | 'settings') {
    setSidebarView(v);
    if (v === 'analytics') {
      setView('analytics');
      loadEvents();
    } else if (v === 'settings') {
      setView('settings');
    } else {
      setView('chat');
    }
  }

  async function loadEvents() {
    setLoadingEvents(true);
    try {
      const evs = await fetchUsageEvents(30);
      setEvents(evs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEvents(false);
    }
  }

  const stats = React.useMemo(() => aggregateStats(events), [events]);

  const activeConversation = conversations.find((item) => item.id === activeId);

  if (view === 'landing') {
    return <Landing onStart={() => { setView('chat'); setSidebarView('chat'); }} onAnalytics={() => { setView('analytics'); setSidebarView('analytics'); void loadEvents(); }} />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onNew={handleNew}
        onDelete={handleDelete}
        onTogglePin={handleTogglePin}
        onSetFolder={handleSetFolder}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        view={sidebarView}
        onViewChange={handleViewChange}
        search={search}
        onSearchChange={setSearch}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <div className="flex flex-1 min-w-0">
        <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-border px-3 md:px-4 shrink-0">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 md:hidden"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 hidden md:flex"
              onClick={() => setCollapsed((c) => !c)}
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
              <span className="max-w-[45vw] truncate text-sm font-semibold">
                {view === 'analytics'
                  ? 'Analytics'
                  : view === 'settings'
                  ? 'Settings'
                  : conversations.find((c) => c.id === activeId)?.title || 'Eureka AI'}
              </span>
              {view === 'chat' && (
                <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                  <Circle className="h-1.5 w-1.5 fill-success text-success" /> Active
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {view !== 'chat' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleViewChange('chat')}
                className="gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Back to chat</span>
              </Button>
            )}
            <Button
              variant={view === 'analytics' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9"
              onClick={() => handleViewChange('analytics')}
            >
              <BarChart3 className="h-4 w-4" />
            </Button>
            {view === 'chat' && (
              <>
                <Button variant={activeConversation?.pinned ? 'secondary' : 'ghost'} size="icon" className="hidden h-9 w-9 sm:inline-flex" title={activeConversation?.pinned ? 'Remove from favorites' : 'Add to favorites'} disabled={!activeConversation} onClick={handleFavoriteActive}>
                  <Star className={`h-4 w-4 ${activeConversation?.pinned ? 'fill-primary text-primary' : ''}`} />
                </Button>
                <Button variant="ghost" size="icon" className="hidden h-9 w-9 sm:inline-flex" title="Share conversation" disabled={!activeConversation} onClick={handleShareActive}><Share2 className="h-4 w-4" /></Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-9 w-9" title="More options"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem onClick={handleNew}><Plus className="mr-2 h-4 w-4" />New conversation</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled={!activeConversation} onClick={handleCopyActive}><Copy className="mr-2 h-4 w-4" />Copy conversation</DropdownMenuItem>
                    <DropdownMenuItem disabled={!activeConversation} onClick={handleExportActive}><Download className="mr-2 h-4 w-4" />Export as text</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled={!activeConversation} onClick={handleDeleteActive} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete conversation</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <ThemeToggle />
          </div>
        </header>

        {view === 'analytics' ? (
          <ScrollArea className="flex-1">
            <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold">Analytics Dashboard</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Track requests, cost, savings, and performance across all your AI interactions.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 shrink-0"
                  disabled={loadingEvents || events.length === 0}
                  onClick={() => {
                    try {
                      exportUsageCsv(events);
                      toast.success('Report exported');
                    } catch {
                      toast.error('Could not export report');
                    }
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </div>
              <BudgetWidget refreshKey={events.length} />
              {loadingEvents ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-24" />
                  ))}
                </div>
              ) : (
                <StatCards stats={stats} />
              )}
              <Charts events={events} />

              {/* Per-provider & per-model breakdown */}
              <div>
                <h2 className="text-lg font-semibold mb-1">Provider &amp; Model Breakdown</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  See exactly how much each provider (Claude, Codex, Gemini, etc.) and each individual model was used — requests, tokens, cost, savings, and latency.
                </p>
                <ProviderBreakdown events={events} />
              </div>
            </div>
          </ScrollArea>
        ) : view === 'settings' ? (
          <ScrollArea className="flex-1">
            <div className="p-4 md:p-6">
              <SettingsView />
            </div>
          </ScrollArea>
        ) : (
          <ChatView
            messages={messages}
            loadingMessages={loadingMessages}
            streaming={streaming}
            onSend={handleSend}
            hasActive={!!activeId}
            compareMode={compareMode}
            onToggleCompare={(enabled) => { setCompareMode(enabled); if (enabled) { setAgentMode(false); setResearchMode(false); } }}
            compareSelection={compareSelection}
            onCompareSelectionChange={handleCompareSelectionChange}
            comparison={comparison}
            comparing={comparing}
            researchMode={researchMode}
            onToggleResearch={(enabled) => { setResearchMode(enabled); if (enabled) { setAgentMode(false); setCompareMode(false); } }}
            researchSteps={researchSteps}
            researchResult={researchResult}
            researching={researching}
            agentMode={agentMode}
            onToggleAgent={handleToggleAgent}
            agentConnected={agentConnected}
            agentRunning={agentRunning}
            agentThreadId={agentThreadId}
            agentEvents={agentEvents}
            planForReview={planForReview}
            onApprovePlan={(plan) => {
              setPlanForReview(null);
              planResolveRef.current?.({ approved: true, plan });
              planResolveRef.current = null;
            }}
            onCancelPlan={() => {
              setPlanForReview(null);
              planResolveRef.current?.({ approved: false, plan: [] });
              planResolveRef.current = null;
            }}
          />
        )}
        </div>
        {view === 'chat' && (
          <RoutingDetails
            message={[...messages].reverse().find((message) => message.role === 'assistant' && message.content)}
            onViewAnalytics={() => handleViewChange('analytics')}
          />
        )}
      </div>
    </div>
  );
}

function ChatView({
  messages,
  loadingMessages,
  streaming,
  onSend,
  hasActive,
  compareMode,
  onToggleCompare,
  compareSelection,
  onCompareSelectionChange,
  comparison,
  comparing,
  researchMode,
  onToggleResearch,
  researchSteps,
  researchResult,
  researching,
  agentMode,
  onToggleAgent,
  agentConnected,
  agentRunning,
  agentThreadId,
  agentEvents,
  planForReview,
  onApprovePlan,
  onCancelPlan,
}: {
  messages: ChatMessage[];
  loadingMessages: boolean;
  streaming: boolean;
  onSend: (text: string) => void;
  hasActive: boolean;
  compareMode: boolean;
  onToggleCompare: (v: boolean) => void;
  compareSelection: CompareSelection;
  onCompareSelectionChange: (selection: CompareSelection) => void;
  comparison: ComparisonResult | null;
  comparing: boolean;
  researchMode: boolean;
  onToggleResearch: (v: boolean) => void;
  researchSteps: ResearchStep[];
  researchResult: DeepResearchResult | null;
  researching: boolean;
  agentMode: boolean;
  onToggleAgent: (enabled: boolean) => void;
  agentConnected: boolean | null;
  agentRunning: boolean;
  agentThreadId: string | null;
  agentEvents: AgentRunEvent[];
  planForReview: string[] | null;
  onApprovePlan: (plan: string[]) => void;
  onCancelPlan: () => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  if (!hasActive && messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="max-w-lg space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <img src="/eureka-ai-mark.svg" alt="" className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-semibold">What are you working on?</h2>
          <p className="text-sm text-muted-foreground">
            Ask a question, compare two models, or start a source-backed research task.
            Eureka chooses the best route and keeps cost visible.
          </p>
        </div>
        <div className="mt-7 w-full max-w-3xl">
          <ChatInput
            onSend={onSend}
            disabled={streaming}
            streaming={streaming}
            compareMode={compareMode}
            onToggleCompare={onToggleCompare}
            compareSelection={compareSelection}
            onCompareSelectionChange={onCompareSelectionChange}
            researchMode={researchMode}
            onToggleResearch={onToggleResearch}
            agentMode={agentMode}
            onToggleAgent={onToggleAgent}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto max-w-4xl px-4 py-7 md:px-8 md:py-9 space-y-8">
          {loadingMessages ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-3/4" />
              <Skeleton className="h-24 w-5/6" />
              <Skeleton className="h-16 w-2/3" />
            </div>
          ) : (
            messages.map((m) => <MessageBubble key={m.id} message={m} />)
          )}
          <AgentRunPanel enabled={agentMode} running={agentRunning} connected={agentConnected} threadId={agentThreadId} events={agentEvents} />
          {planForReview && (
            <div className="max-w-2xl mx-auto">
              <PlanReview
                plan={planForReview}
                onApprove={onApprovePlan}
                onCancel={onCancelPlan}
              />
            </div>
          )}
          {researching && researchSteps.length > 0 && (
            <div className="max-w-2xl mx-auto">
              <ResearchPanel
                steps={researchSteps}
                latencyMs={researchResult?.totalLatencyMs}
                cost={researchResult?.totalCost}
              />
            </div>
          )}
          {comparison && (
            <ComparisonView
              result={comparison}
              streamingA={comparing && !comparison.contentA}
              streamingB={comparing && !comparison.contentB}
            />
          )}
          {researchResult && researchResult.sources.length > 0 && (
            <div className="max-w-2xl mx-auto">
              <ResearchSources sources={researchResult.sources} />
            </div>
          )}
          {streaming && messages.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground pl-11">
              <span className="flex h-1.5 w-1.5 rounded-full bg-primary animate-pulse-glow" />
              Eureka is orchestrating…
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-border bg-background p-3 md:p-4">
        <div className="mx-auto max-w-4xl">
          <ChatInput
            onSend={onSend}
            disabled={streaming}
            streaming={streaming}
            compareMode={compareMode}
            onToggleCompare={onToggleCompare}
            compareSelection={compareSelection}
            onCompareSelectionChange={onCompareSelectionChange}
            researchMode={researchMode}
            onToggleResearch={onToggleResearch}
            agentMode={agentMode}
            onToggleAgent={onToggleAgent}
          />
        </div>
      </div>
    </div>
  );
}
