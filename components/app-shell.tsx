'use client';

import * as React from 'react';
import { BarChart3, ArrowLeft, PanelLeft, Menu, Download, Circle, Copy, MoreHorizontal, Plus, Share2, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ThemeToggle } from '@/components/theme-toggle';
import { Sidebar } from '@/components/sidebar';
import { ChatInput } from '@/components/chat-input-v4';
import { MessageBubble } from '@/components/message-bubble-v2';
import { Landing } from '@/components/landing';
import { StatCards } from '@/components/stat-cards';
import { Charts } from '@/components/charts';
import { ProviderBreakdown } from '@/components/provider-breakdown';
import { TeamUsageBreakdown } from '@/components/team-usage-breakdown';
import { SettingsView } from '@/components/settings-view';
import { toast } from 'sonner';
import type { ChatMessage } from '@/lib/eureka/types';
import { orchestrate } from '@/lib/eureka/orchestrator';
import { generateImage, ImageGenerationError, looksLikeImageGenerationRequest } from '@/lib/eureka/image';
import {
  createConversation,
  listConversations,
  getMessages,
  addMessage,
  updateConversation,
  deleteConversation,
  touchConversation,
  recordUsageEvent,
  recordMeteredUsage,
  setStorageOwner,
  migrateLocalChatsToServer,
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
import { WorkspaceSidecar } from '@/components/workspace-sidecar';
import { ClarificationCard } from '@/components/clarification-card';
import { clearSavedResearchRun, getSavedResearchRun, memoryContext, resultToArtifact, saveResearchRun, type SavedResearchRun, type WorkspaceArtifact } from '@/lib/eureka/workspace';
import type { ImageAttachment } from '@/lib/eureka/file-context';
import type { UserRole } from '@/lib/auth/roles';
import { downloadWord, printPdf, requestedDocumentFormat } from '@/lib/client-document-export';

type View = 'landing' | 'chat' | 'analytics' | 'settings';

function needsResearchClarification(input: string) {
  const words = input.trim().split(/\s+/).filter(Boolean);
  return words.length < 6 || /\b(this|that|it|them|best option|latest)\b/i.test(input);
}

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
  const [analyticsConversationId, setAnalyticsConversationId] = React.useState<string | null>(null);
  const [analyticsDays, setAnalyticsDays] = React.useState(30);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [userRole, setUserRole] = React.useState<UserRole>('member');
  const [userTeam, setUserTeam] = React.useState<string | null>(null);
  const [userDataReady, setUserDataReady] = React.useState(false);
  const [compareMode, setCompareMode] = React.useState(false);
  const [compareSelection, setCompareSelection] = React.useState<CompareSelection>({
    modelAId: 'claude-3-5-sonnet',
    modelBId: 'gpt-4o',
  });
  const [comparison, setComparison] = React.useState<ComparisonResult | null>(null);
  const [comparing, setComparing] = React.useState(false);
  const [researchMode, setResearchMode] = React.useState(false);
  const [imageMode, setImageMode] = React.useState(false);
  const [researchSteps, setResearchSteps] = React.useState<ResearchStep[]>([]);
  const [researchResult, setResearchResult] = React.useState<DeepResearchResult | null>(null);
  const [researching, setResearching] = React.useState(false);
  const [planForReview, setPlanForReview] = React.useState<string[] | null>(null);
  const [researchArtifact, setResearchArtifact] = React.useState<WorkspaceArtifact | null>(null);
  const [savedResearch, setSavedResearch] = React.useState<SavedResearchRun | null>(null);
  const [clarification, setClarification] = React.useState<string | null>(null);
  const researchAbortRef = React.useRef<AbortController | null>(null);
  const researchPlanRef = React.useRef<string[]>([]);
  const researchQueryRef = React.useRef('');
  const clarificationResolveRef = React.useRef<((answer: string | null) => void) | null>(null);
  const planResolveRef = React.useRef<((v: { approved: boolean; plan: string[] }) => void) | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    async function initializeUserData() {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const body = await response.json() as { email?: string | null; demoMode?: boolean; role?: UserRole; team?: string | null };
        if (!response.ok && !body.demoMode) {
          window.location.replace('/login');
          return;
        }
        if (!body.email && !body.demoMode) {
          window.location.replace('/login');
          return;
        }
        if (cancelled) return;

        const owner = body.email ?? 'local-demo';
        setStorageOwner(owner);
        await migrateLocalChatsToServer();
        setUserEmail(body.email ?? null);
        setUserRole(body.role ?? (body.demoMode ? 'owner' : 'member'));
        setUserTeam(body.team ?? null);
        await refreshConversations();
        if (cancelled) return;
        setUserDataReady(true);
        setSavedResearch(getSavedResearchRun());

        const compareKey = `eureka-compare-models:${encodeURIComponent(owner.toLowerCase())}`;
        const savedPair = window.localStorage.getItem(compareKey);
        if (savedPair) {
          try {
            const parsed = JSON.parse(savedPair) as CompareSelection;
            if (parsed.modelAId && parsed.modelBId && parsed.modelAId !== parsed.modelBId) setCompareSelection(parsed);
          } catch {
            window.localStorage.removeItem(compareKey);
          }
        }
      } catch {
        toast.error('Could not load your account. Please sign in again.');
      }
    }

    void initializeUserData();
    return () => { cancelled = true; };
  }, []);

  const handleCompareSelectionChange = React.useCallback((selection: CompareSelection) => {
    setCompareSelection(selection);
    if (userEmail) {
      const key = `eureka-compare-models:${encodeURIComponent(userEmail.toLowerCase())}`;
      window.localStorage.setItem(key, JSON.stringify(selection));
    }
  }, [userEmail]);

  async function handleSignOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.replace('/login');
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
      .map((message) => `${message.role === 'user' ? 'You' : 'Reeka AI'}:\n${message.content}`)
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

  async function handleSend(text: string, options?: { resumePlan?: string[]; skipClarification?: boolean; images?: ImageAttachment[]; imageConsent?: boolean; fileContext?: string; attachmentNames?: string[] }) {
    const documentFormat = !researchMode && !compareMode && !imageMode ? requestedDocumentFormat(text) : null;
    const capabilityQuestion = false;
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

    if (researchMode && !options?.skipClarification && needsResearchClarification(text)) {
      setStreaming(true);
      setClarification('What scope, audience, location, or timeframe should this research focus on?');
      const answer = await new Promise<string | null>((resolve) => { clarificationResolveRef.current = resolve; });
      setClarification(null);
      clarificationResolveRef.current = null;
      if (answer) text = `${text}\n\nClarification: ${answer}`;
    }
    const documentInstruction = capabilityQuestion
      ? '\n\nReeka can create Word documents and print-ready PDFs directly. Answer yes in the user language and ask what content the document should include. Never say the user must copy and paste the response.'
      : documentFormat
        ? '\n\nCreate the complete professional document now in the user language. Return only the document content with a clear title and sections; do not explain how to create or download the file.'
      : '';
    const promptForModel = text + (options?.fileContext ?? '') + documentInstruction + memoryContext();
    const attachmentNote = options?.attachmentNames?.length
      ? `\n\n[Attached: ${options.attachmentNames.join(', ')}]`
      : '';
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text + attachmentNote,
      createdAt: Date.now(),
    };
    setMessages((m) => [...m, userMsg]);

    if (messages.length === 0) {
      const title = text.slice(0, 50) + (text.length > 50 ? '...' : '');
      updateConversation(convId!, { title }).catch(() => {});
      setConversations((c) =>
        c.map((x) => (x.id === convId ? { ...x, title } : x))
      );
    }

    setStreaming(true);
    setComparison(null);
    setResearchSteps([]);
    setResearchResult(null);

    const wantsGeneratedImage = imageMode || (
      !researchMode && !compareMode && !options?.images?.length && looksLikeImageGenerationRequest(text)
    );

    if (wantsGeneratedImage) {
      const assistantId = crypto.randomUUID();
      setMessages((m) => [...m, { id: assistantId, role: 'assistant', content: '', createdAt: Date.now() }]);
      try {
        const result = await generateImage(text);
        const content = result.images.map((src) => `![${text.slice(0, 80)}](${src})`).join('\n\n');
        setMessages((m) => m.map((msg) => (msg.id === assistantId ? { ...msg, content } : msg)));
        await addMessage(convId!, { role: 'user', content: text, createdAt: userMsg.createdAt });
        await addMessage(convId!, { role: 'assistant', content, model: result.model, provider: 'openrouter', tokens: 0, cost: result.cost, saved: 0, viaSkill: false, viaCache: false, createdAt: Date.now() });
        await touchConversation(convId!);
        await recordMeteredUsage({ conversationId: convId!, category: 'image', provider: 'openrouter', model: result.model, inputTokens: Math.ceil(text.length / 4), outputTokens: 0, cost: result.cost, latencyMs: 0 }).catch((error) => console.error('Could not record image usage', error));
        refreshConversations();
      } catch (err) {
        const creditError = err instanceof ImageGenerationError && err.code === 'insufficient_credits';
        if (!creditError) console.error(err);
        const content = creditError
          ? `Image generation is unavailable because this OpenRouter account has no credits. [Add OpenRouter credits](${err.creditsUrl ?? 'https://openrouter.ai/settings/credits'}) or replace the API key with one from a funded account.`
          : `Reeka could not generate the image: ${err instanceof Error ? err.message : 'Unknown error'}`;
        setMessages((m) => m.map((msg) => (msg.id === assistantId ? { ...msg, content } : msg)));
        toast.error(creditError ? 'OpenRouter credits are required for image generation' : 'Image generation failed');
      } finally {
        setStreaming(false);
      }
      return;
    }

    if (researchMode || options?.resumePlan) {
      setResearching(true);
      const controller = new AbortController();
      researchAbortRef.current = controller;
      researchQueryRef.current = text;
      researchPlanRef.current = options?.resumePlan ?? [];
      const runId = savedResearch?.id ?? crypto.randomUUID();
      const assistantId = crypto.randomUUID();
      setMessages((m) => [...m, { id: assistantId, role: 'assistant', content: '', createdAt: Date.now() }]);
      try {
        const result = await deepResearch({
          query: text,
          context: memoryContext(),
          resumePlan: options?.resumePlan,
          signal: controller.signal,
          onStepUpdate: (steps) => {
            setResearchSteps(steps);
            const snapshot = { id: runId, query: text, plan: researchPlanRef.current, steps, status: 'paused' as const, updatedAt: Date.now() };
            saveResearchRun(snapshot);
            setSavedResearch(snapshot);
          },
          onChunk: (chunk) => setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + chunk } : message)),
          onPlanReady: (plan) => {
            researchPlanRef.current = plan;
            setPlanForReview(plan);
          },
          waitForPlanApproval: () => new Promise<{ approved: boolean; plan: string[] }>((resolve) => { planResolveRef.current = resolve; }),
        });
        if (!result) {
          setMessages((current) => current.filter((message) => message.id !== assistantId));
          toast.info('Research cancelled');
          return;
        }
        setResearchResult(result);
        setResearchSteps(result.steps);
        const artifact = resultToArtifact(result);
        setResearchArtifact(artifact);
        clearSavedResearchRun();
        setSavedResearch(null);
        await addMessage(convId!, { role: 'user', content: text, createdAt: userMsg.createdAt });
        await addMessage(convId!, { role: 'assistant', content: result.synthesis, model: 'openrouter-auto', provider: 'openrouter', tokens: Math.ceil((text.length + result.synthesis.length) / 4), cost: result.totalCost, saved: 0, viaSkill: false, viaCache: false, createdAt: Date.now() });
        await touchConversation(convId!);
        await recordMeteredUsage({ conversationId: convId!, category: 'research', provider: 'openrouter', model: result.model ?? 'openrouter-auto', inputTokens: Math.ceil(text.length / 4), outputTokens: Math.max((result.tokensUsed ?? 0) - Math.ceil(text.length / 4), 0), cost: result.totalCost, latencyMs: result.totalLatencyMs }).catch((error) => console.error('Could not record research usage', error));
        refreshConversations();
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setMessages((current) => current.filter((message) => message.id !== assistantId));
          setSavedResearch(getSavedResearchRun());
          toast.info('Research paused and saved locally');
        } else {
          console.error(err);
          toast.error(`Deep research failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
      } finally {
        researchAbortRef.current = null;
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
          prompt: promptForModel,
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
        await recordMeteredUsage({ conversationId: convId!, category: 'comparison', provider: 'multiple', model: result.modelA.id + ' + ' + result.modelB.id, inputTokens: Math.ceil(text.length / 2), outputTokens: Math.max(result.tokensA + result.tokensB - Math.ceil(text.length / 2), 0), cost: result.costA + result.costB, latencyMs: Math.max(result.latencyMsA, result.latencyMsB) }).catch((error) => console.error('Could not record comparison usage', error));
        refreshConversations();
      } catch (err) {
        console.error(err);
        toast.error(`Comparison failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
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
        prompt: promptForModel,
        history,
        images: options?.images,
        imageConsent: options?.imageConsent,
        onChunk: (chunk: string) => {
          setMessages((m) =>
            m.map((msg) =>
              msg.id === assistantId ? { ...msg, content: msg.content + chunk } : msg
            )
          );
        },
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

      if (documentFormat && !capabilityQuestion) {
        try {
          if (documentFormat === 'word') {
            await downloadWord(content);
            toast.success('Word document created');
          } else {
            await printPdf(content);
            toast.success('PDF document created');
          }
        } catch (error) {
          console.error('Document download failed', error);
          toast.error(`The answer is ready, but the ${documentFormat.toUpperCase()} file could not be downloaded.`);
        }
      }

      let conversationSaved = false;
      try {
        await addMessage(convId!, {
          role: 'user',
          content: text + attachmentNote,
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
        await touchConversation(convId!);
        conversationSaved = true;
      } catch (error) {
        console.error('Could not save chat history', error);
        toast.warning('The answer is ready, but this message could not be saved to chat history.');
      }

      await recordUsageEvent(trace, convId).catch((error) => console.error('Could not record chat usage', error));
      if (conversationSaved) refreshConversations();
    } catch (err) {
      console.error(err);
      const reason = err instanceof Error && err.message ? err.message : 'an unknown error occurred';
      setMessages((m) =>
        m.map((msg) =>
          msg.id === assistantId
            ? { ...msg, content: `Reeka couldn't answer this because ${reason}.` }
            : msg
        )
      );
      toast.error(`Reeka couldn't answer this because ${reason}.`);
    } finally {
      setStreaming(false);
    }
  }

  function handlePauseResearch() {
    const snapshot: SavedResearchRun = {
      id: savedResearch?.id ?? crypto.randomUUID(),
      query: researchQueryRef.current,
      plan: researchPlanRef.current,
      steps: researchSteps,
      status: 'paused',
      updatedAt: Date.now(),
    };
    saveResearchRun(snapshot);
    setSavedResearch(snapshot);
    researchAbortRef.current?.abort();
    planResolveRef.current?.({ approved: false, plan: [] });
    planResolveRef.current = null;
    setPlanForReview(null);
  }

  function handleResumeResearch() {
    if (!savedResearch) return;
    setResearchMode(true);
    setResearchSteps(savedResearch.steps);
    void handleSend(savedResearch.query, { resumePlan: savedResearch.plan, skipClarification: true });
  }
  function handleViewChange(v: 'chat' | 'analytics' | 'settings') {
    setSidebarView(v);
    if (v === 'analytics') {
      if (view === 'chat' && !activeId) {
        toast.info('Start or select a conversation to view its analytics');
        return;
      }
      const conversationId = view === 'chat' ? activeId ?? undefined : undefined;
      setAnalyticsConversationId(conversationId ?? null);
      setView('analytics');
      void loadEvents(conversationId);
    } else if (v === 'settings') {
      setView('settings');
    } else {
      setView('chat');
    }
  }

  async function loadEvents(conversationId?: string, days = analyticsDays) {
    setLoadingEvents(true);
    try {
      const evs = await fetchUsageEvents(days, conversationId, { email: userEmail, team: userTeam });
      setEvents(evs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEvents(false);
    }
  }

  function handleViewGlobalAnalytics() {
    setSidebarView('analytics');
    setAnalyticsConversationId(null);
    setView('analytics');
    void loadEvents();
  }

  const stats = React.useMemo(() => aggregateStats(events), [events]);

  const activeConversation = conversations.find((item) => item.id === activeId);

  if (!userDataReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background" aria-label="Loading your workspace">
        <div className="w-full max-w-sm space-y-3 px-6">
          <Skeleton className="mx-auto h-12 w-12 rounded-md" />
          <Skeleton className="mx-auto h-5 w-40" />
          <Skeleton className="mx-auto h-4 w-56" />
        </div>
      </div>
    );
  }

  if (view === 'landing') {
    return <Landing onStart={() => { setView('chat'); setSidebarView('chat'); }} onAnalytics={handleViewGlobalAnalytics} />;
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
        onViewChange={(v) => (v === 'analytics' ? handleViewGlobalAnalytics() : handleViewChange(v))}
        search={search}
        onSearchChange={setSearch}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        userEmail={userEmail}
        onSignOut={handleSignOut}
      />

      <div className="flex flex-1 min-w-0">
        <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-border px-3 md:px-4 shrink-0">
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 md:hidden"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open sidebar"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Open sidebar</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 hidden md:flex"
                  onClick={() => setCollapsed((c) => !c)}
                  aria-label="Toggle sidebar"
                >
                  <PanelLeft className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Toggle sidebar</TooltipContent>
            </Tooltip>
            <div className="flex items-center gap-2">
              <span className="max-w-[45vw] truncate text-sm font-semibold">
                {view === 'analytics'
                  ? 'Analytics'
                  : view === 'settings'
                  ? 'Settings'
                  : conversations.find((c) => c.id === activeId)?.title || 'Reeka AI'}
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
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={view === 'analytics' ? 'secondary' : 'ghost'}
                  size="icon"
                  className="h-9 w-9"
                  onClick={() => handleViewChange('analytics')}
                  disabled={view === 'chat' && !activeId}
                  aria-label={view === 'chat' ? 'Conversation analytics' : 'Analytics'}
                >
                  <BarChart3 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{view === 'chat' ? 'Conversation analytics' : 'Analytics'}</TooltipContent>
            </Tooltip>
            {view === 'chat' && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant={activeConversation?.pinned ? 'secondary' : 'ghost'} size="icon" className="hidden h-9 w-9 sm:inline-flex" aria-label={activeConversation?.pinned ? 'Remove from favorites' : 'Add to favorites'} disabled={!activeConversation} onClick={handleFavoriteActive}>
                      <Star className={`h-4 w-4 ${activeConversation?.pinned ? 'fill-primary text-primary' : ''}`} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{activeConversation?.pinned ? 'Remove from favorites' : 'Add to favorites'}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="hidden h-9 w-9 sm:inline-flex" aria-label="Share conversation" disabled={!activeConversation} onClick={handleShareActive}><Share2 className="h-4 w-4" /></Button>
                  </TooltipTrigger>
                  <TooltipContent>Share conversation</TooltipContent>
                </Tooltip>
                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="More options"><MoreHorizontal className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent>More options</TooltipContent>
                  </Tooltip>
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
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold">{analyticsConversationId ? 'Conversation Analytics' : 'Analytics Dashboard'}</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    {analyticsConversationId
                      ? `Requests, cost, tokens, and performance for ${activeConversation?.title || 'this conversation'}.`
                      : userRole === 'manager'
                        ? 'Team analytics for ' + (userTeam ?? 'your assigned team') + '.'
                        : userRole === 'owner'
                          ? 'Track organization-wide requests, cost, savings, and performance.'
                          : userRole === 'admin'
                            ? 'Team analytics for ' + (userTeam ?? 'your assigned team') + '.'
                          : 'Track requests, cost, savings, and performance across your AI interactions.'}
                  </p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                  <Select value={String(analyticsDays)} onValueChange={(value) => { const days = Number(value); setAnalyticsDays(days); void loadEvents(analyticsConversationId ?? undefined, days); }}>
                    <SelectTrigger className="min-w-0 flex-1 sm:w-28 sm:flex-none" aria-label="Analytics period"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="7">7 days</SelectItem><SelectItem value="30">30 days</SelectItem><SelectItem value="90">90 days</SelectItem><SelectItem value="365">1 year</SelectItem></SelectContent>
                  </Select>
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
              </div>
              {!analyticsConversationId && (userRole === 'owner' || userRole === 'admin' || userRole === 'manager') ? <TeamUsageBreakdown events={events} team={userTeam} role={userRole} /> : null}
              {!analyticsConversationId ? <BudgetWidget refreshKey={events.length} userRole={userRole} /> : null}
              {loadingEvents ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-24" />
                  ))}
                </div>
              ) : (
                <StatCards stats={stats} />
              )}
              <Charts events={events} days={analyticsDays} />

              {/* Per-provider & per-model breakdown */}
              <div>
                <h2 className="text-lg font-semibold mb-1">Provider &amp; Model Breakdown</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  See exactly how much each provider (Claude, Codex, Gemini, etc.) and each individual model was used - requests, tokens, cost, savings, and latency.
                </p>
                <ProviderBreakdown events={events} />
              </div>
            </div>
          </ScrollArea>
        ) : view === 'settings' ? (
          <ScrollArea className="flex-1">
            <div className="p-4 md:p-6">
              <SettingsView email={userEmail} role={userRole} />
            </div>
          </ScrollArea>
        ) : (
          <ChatView
            userRole={userRole}
            messages={messages}
            loadingMessages={loadingMessages}
            streaming={streaming}
            onSend={handleSend}
            hasActive={!!activeId}
            compareMode={compareMode}
            onToggleCompare={setCompareMode}
            compareSelection={compareSelection}
            onCompareSelectionChange={handleCompareSelectionChange}
            comparison={comparison}
            comparing={comparing}
            researchMode={researchMode}
            onToggleResearch={setResearchMode}
            imageMode={imageMode}
            onToggleImage={setImageMode}
            researchSteps={researchSteps}
            researchResult={researchResult}
            researching={researching}
            researchArtifact={researchArtifact}
            savedResearch={savedResearch}
            onPauseResearch={handlePauseResearch}
            onResumeResearch={handleResumeResearch}
            onRetryResearch={() => { if (researchResult) void handleSend(researchResult.query, { resumePlan: researchResult.plan, skipClarification: true }); }}
            clarification={clarification}
            onClarification={(answer) => { clarificationResolveRef.current?.(answer); }}
            planForReview={planForReview}
            onApprovePlan={(plan) => {
              researchPlanRef.current = plan;
              setPlanForReview(null);
              planResolveRef.current?.({ approved: true, plan });
              planResolveRef.current = null;
            }}
            onCancelPlan={() => {
              clearSavedResearchRun();
              setSavedResearch(null);
              setPlanForReview(null);
              planResolveRef.current?.({ approved: false, plan: [] });
              planResolveRef.current = null;
            }}
          />
        )}
        </div>
        {view === 'chat' && (userRole === 'owner' || userRole === 'admin') && (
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
  userRole,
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
  imageMode,
  onToggleImage,
  researchSteps,
  researchResult,
  researching,
  researchArtifact,
  savedResearch,
  onPauseResearch,
  onResumeResearch,
  onRetryResearch,
  clarification,
  onClarification,
  planForReview,
  onApprovePlan,
  onCancelPlan,
}: {
  userRole: UserRole;
  messages: ChatMessage[];
  loadingMessages: boolean;
  streaming: boolean;
  onSend: (text: string, options?: { resumePlan?: string[]; skipClarification?: boolean; images?: ImageAttachment[]; imageConsent?: boolean; fileContext?: string; attachmentNames?: string[] }) => void;
  hasActive: boolean;
  compareMode: boolean;
  onToggleCompare: (v: boolean) => void;
  compareSelection: CompareSelection;
  onCompareSelectionChange: (selection: CompareSelection) => void;
  comparison: ComparisonResult | null;
  comparing: boolean;
  researchMode: boolean;
  onToggleResearch: (v: boolean) => void;
  imageMode: boolean;
  onToggleImage: (v: boolean) => void;
  researchSteps: ResearchStep[];
  researchResult: DeepResearchResult | null;
  researching: boolean;
  researchArtifact: WorkspaceArtifact | null;
  savedResearch: SavedResearchRun | null;
  onPauseResearch: () => void;
  onResumeResearch: () => void;
  onRetryResearch: () => void;
  clarification: string | null;
  onClarification: (answer: string | null) => void;
  planForReview: string[] | null;
  onApprovePlan: (plan: string[]) => void;
  onCancelPlan: () => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const visibleResearchSteps = researchSteps.length ? researchSteps : (savedResearch?.steps ?? []);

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
          <div className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg shadow-sm">
            <img src="/brand/reeka-logo.png" alt="Reeka AI" className="h-full w-full object-contain" />
          </div>
          <h2 className="text-2xl font-semibold">What are you working on?</h2>
          <p className="text-sm text-muted-foreground">
            Ask a question, compare two models, or start a source-backed research task.
            Reeka chooses the best route and keeps cost visible.
          </p>
        </div>
        {savedResearch ? <div className="mt-5 w-full max-w-2xl"><ResearchPanel steps={savedResearch.steps} estimatedTokens={Math.ceil((savedResearch.query.length + savedResearch.steps.length * 500) / 4)} paused onResume={onResumeResearch} /></div> : null}        <div className="mt-7 w-full max-w-3xl">
          <ChatInput
            userRole={userRole}
            onSend={onSend}
            disabled={streaming}
            streaming={streaming}
            compareMode={compareMode}
            onToggleCompare={onToggleCompare}
            compareSelection={compareSelection}
            onCompareSelectionChange={onCompareSelectionChange}
            researchMode={researchMode}
            onToggleResearch={onToggleResearch}
            imageMode={imageMode}
            onToggleImage={onToggleImage}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto max-w-4xl px-4 py-7 md:px-8 md:py-9 space-y-8">
          <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-4 py-2 backdrop-blur md:-mx-8 md:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${researching || comparing || streaming ? 'bg-primary animate-pulse' : 'bg-emerald-500'}`} />
              <span className="truncate text-xs font-medium">{researchMode ? 'Research workspace' : compareMode ? 'Model comparison' : imageMode ? 'Image generation' : 'Chat workspace'}</span>
              <span className="hidden text-[11px] text-muted-foreground sm:inline">{researchMode ? 'Plan, verify, and synthesize' : compareMode ? 'Two independent model responses' : imageMode ? 'Creates a PNG with Gemini 2.5 Flash Image' : 'Automatic model routing'}</span>
            </div>
            <WorkspaceSidecar artifact={researchArtifact} sources={researchResult?.sources ?? []} steps={visibleResearchSteps} onRetry={researchResult ? onRetryResearch : undefined} onRunResearch={(prompt) => onSend(prompt, { resumePlan: [`Research current evidence for: ${prompt}`, 'Compare credible sources and identify disagreements.', 'Produce a cited report with limitations and recommendations.'], skipClarification: true })} />
          </div>
          {clarification ? <ClarificationCard question={clarification} onContinue={(answer) => onClarification(answer)} onSkip={() => onClarification('')} /> : null}          {loadingMessages ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-3/4" />
              <Skeleton className="h-24 w-5/6" />
              <Skeleton className="h-16 w-2/3" />
            </div>
          ) : (
            messages.map((m) => <MessageBubble key={m.id} message={m} canViewOperationalDetails={userRole === 'owner' || userRole === 'admin'} />)
          )}
          {planForReview && (
            <div className="max-w-2xl mx-auto">
              <PlanReview
                plan={planForReview}
                onApprove={onApprovePlan}
                onCancel={onCancelPlan}
              />
            </div>
          )}
          {(researching || savedResearch) && visibleResearchSteps.length > 0 && (
            <div className="max-w-2xl mx-auto">
              <ResearchPanel
                steps={visibleResearchSteps}
                latencyMs={researchResult?.totalLatencyMs}
                cost={researchResult?.totalCost}
                model={researchResult?.model}
                actualTokens={researchResult?.tokensUsed}
                estimatedTokens={Math.ceil(((savedResearch?.query.length ?? 0) + visibleResearchSteps.length * 500) / 4)}
                paused={!researching && Boolean(savedResearch)}
                onPause={researching ? onPauseResearch : undefined}
                onResume={!researching && savedResearch ? onResumeResearch : undefined}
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
              Reeka is orchestrating...
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-border bg-background p-3 md:p-4">
        <div className="mx-auto max-w-4xl">
          <ChatInput
            userRole={userRole}
            onSend={onSend}
            disabled={streaming}
            streaming={streaming}
            compareMode={compareMode}
            onToggleCompare={onToggleCompare}
            compareSelection={compareSelection}
            onCompareSelectionChange={onCompareSelectionChange}
            researchMode={researchMode}
            onToggleResearch={onToggleResearch}
            imageMode={imageMode}
            onToggleImage={onToggleImage}
          />
        </div>
      </div>
    </div>
  );
}
