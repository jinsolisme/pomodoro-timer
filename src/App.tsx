import { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical, ImagePlus, Minus, Plus } from 'lucide-react';
import { AnalogDial } from './components/AnalogDial';
import { Button } from './components/ui/button';
import { Card, CardContent, CardFooter } from './components/ui/card';
import { Textarea } from './components/ui/textarea';
import { useTimer } from './hooks/useTimer';
import { cn } from './lib/utils';
import './styles/app.css';
import { installAudioUnlock } from './utils/sound';

type ViewMode = 'setup' | 'session';

type PromptDraft = {
  id: string;
  text: string;
};

type SessionPage = {
  id: string;
  kind: 'welcome' | 'prompt' | 'closing';
  title: string;
  body: string;
  promptNumber?: number;
  promptDraftId?: string;
};

function createPromptDraft(text = ''): PromptDraft {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `prompt-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text,
  };
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function buildSessionPages(promptDrafts: PromptDraft[]): SessionPage[] {
  const promptPages = promptDrafts.map((draft, index) => ({
    id: `prompt-page-${index + 1}`,
    kind: 'prompt' as const,
    title: `발제문 ${index + 1}`,
    body: draft.text,
    promptNumber: index + 1,
    promptDraftId: draft.id,
  }));

  return [
    {
      id: 'welcome',
      kind: 'welcome',
      title: '환영합니다',
      body: '',
    },
    ...promptPages,
    {
      id: 'closing',
      kind: 'closing',
      title: '마무리',
      body: '',
    },
  ];
}

export default function App() {
  const { remainingSeconds, state, start, reset } = useTimer();
  const [viewMode, setViewMode] = useState<ViewMode>('setup');
  const [promptDrafts, setPromptDrafts] = useState<PromptDraft[]>(() => [createPromptDraft()]);
  const [sessionPages, setSessionPages] = useState<SessionPage[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [dragPreviewMinutes, setDragPreviewMinutes] = useState(0);
  const [isDialDragging, setIsDialDragging] = useState(false);
  const [backgroundSource, setBackgroundSource] = useState<string | null>(null);
  const [draggedPromptId, setDraggedPromptId] = useState<string | null>(null);
  const [dropTargetPromptId, setDropTargetPromptId] = useState<string | null>(null);
  const [editingPromptPageId, setEditingPromptPageId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadedBackgroundUrlRef = useRef<string | null>(null);

  useEffect(() => {
    installAudioUnlock();
  }, []);

  useEffect(() => {
    return () => {
      if (uploadedBackgroundUrlRef.current) {
        URL.revokeObjectURL(uploadedBackgroundUrlRef.current);
      }
    };
  }, []);

  const resetTimerPanel = useCallback(() => {
    reset();
    setTotalSeconds(0);
    setDragPreviewMinutes(0);
    setIsDialDragging(false);
  }, [reset]);

  const handleDragEnd = useCallback(
    (minutes: number) => {
      const seconds = minutes * 60;
      setTotalSeconds(seconds);
      start(seconds);
    },
    [start],
  );

  const handleDragPreview = useCallback(
    ({ isDragging, minutes }: { isDragging: boolean; minutes: number }) => {
      setIsDialDragging(isDragging);
      setDragPreviewMinutes(minutes);
    },
    [],
  );

  const handlePromptChange = useCallback((id: string, nextText: string) => {
    setPromptDrafts((prev) =>
      prev.map((draft) => (draft.id === id ? { ...draft, text: nextText } : draft)),
    );
  }, []);

  const handleAddPrompt = useCallback(() => {
    setPromptDrafts((prev) => [...prev, createPromptDraft()]);
  }, []);

  const handleRemovePrompt = useCallback((id: string) => {
    setPromptDrafts((prev) => {
      if (prev.length === 1) {
        return prev;
      }

      return prev.filter((draft) => draft.id !== id);
    });
  }, []);

  const reorderPromptDrafts = useCallback((sourceId: string, targetId: string) => {
    setPromptDrafts((prev) => {
      const sourceIndex = prev.findIndex((draft) => draft.id === sourceId);
      const targetIndex = prev.findIndex((draft) => draft.id === targetId);

      if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
        return prev;
      }

      const next = [...prev];
      const [moved] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }, []);

  const clearPromptDragState = useCallback(() => {
    setDraggedPromptId(null);
    setDropTargetPromptId(null);
  }, []);

  const handlePromptDragStart = useCallback(
    (event: React.DragEvent<HTMLElement>, id: string) => {
      setDraggedPromptId(id);
      setDropTargetPromptId(id);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    },
    [],
  );

  const handlePromptDragOver = useCallback(
    (event: React.DragEvent<HTMLElement>, targetId: string) => {
      if (!draggedPromptId || draggedPromptId === targetId) {
        return;
      }

      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';

      if (dropTargetPromptId !== targetId) {
        setDropTargetPromptId(targetId);
      }
    },
    [draggedPromptId, dropTargetPromptId],
  );

  const handlePromptDrop = useCallback(
    (event: React.DragEvent<HTMLElement>, targetId: string) => {
      event.preventDefault();
      const sourceId = draggedPromptId ?? event.dataTransfer.getData('text/plain');

      if (!sourceId || sourceId === targetId) {
        clearPromptDragState();
        return;
      }

      reorderPromptDrafts(sourceId, targetId);
      clearPromptDragState();
    },
    [clearPromptDragState, draggedPromptId, reorderPromptDrafts],
  );

  const startSession = useCallback(() => {
    const normalizedPrompts = promptDrafts
      .map((draft) => ({ ...draft, text: draft.text.trim() }))
      .filter((draft) => draft.text.length > 0);

    const pages = buildSessionPages(normalizedPrompts);
    setSessionPages(pages);
    setCurrentPageIndex(0);
    setEditingPromptPageId(null);
    resetTimerPanel();
    setViewMode('session');
  }, [promptDrafts, resetTimerPanel]);

  const goToPage = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= sessionPages.length) {
        return;
      }

      resetTimerPanel();
      setEditingPromptPageId(null);
      setCurrentPageIndex(nextIndex);
    },
    [resetTimerPanel, sessionPages.length],
  );

  const returnToSetup = useCallback(() => {
    resetTimerPanel();
    setEditingPromptPageId(null);
    setViewMode('setup');
    setCurrentPageIndex(0);
  }, [resetTimerPanel]);

  const handleBackgroundSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (uploadedBackgroundUrlRef.current) {
      URL.revokeObjectURL(uploadedBackgroundUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    uploadedBackgroundUrlRef.current = nextUrl;
    setBackgroundSource(nextUrl);
    event.target.value = '';
  }, []);

  const handleSessionPromptBodyChange = useCallback((pageId: string, draftId: string, nextText: string) => {
    setSessionPages((prev) =>
      prev.map((page) => (page.id === pageId ? { ...page, body: nextText } : page)),
    );
    setPromptDrafts((prev) =>
      prev.map((draft) => (draft.id === draftId ? { ...draft, text: nextText } : draft)),
    );
  }, []);

  const currentPage = sessionPages[currentPageIndex] ?? null;
  const promptPageCount = sessionPages.filter((page) => page.kind === 'prompt').length;
  const previewSeconds = isDialDragging ? dragPreviewMinutes * 60 : remainingSeconds;
  const shouldShowPlaceholder = state === 'idle' && totalSeconds === 0 && !isDialDragging;
  const displayMins = shouldShowPlaceholder ? '--' : pad(Math.floor(previewSeconds / 60));
  const displaySecs = shouldShowPlaceholder ? '--' : pad(previewSeconds % 60);
  const overlayPanelClassName =
    'rounded-3xl border border-border/35 bg-background/24 shadow-sm backdrop-blur-sm';
  const blackHighlightTitleClassName = 'session-highlight session-highlight--title';
  const blackHighlightBodyClassName = 'session-highlight session-highlight--body';
  const timerCardClassName =
    `w-full min-h-[22rem] ${overlayPanelClassName} sm:min-h-[24rem] lg:min-h-[60vh] lg:w-[360px]`;

  useEffect(() => {
    if (viewMode !== 'session') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        if (currentPageIndex < sessionPages.length - 1) {
          event.preventDefault();
          goToPage(currentPageIndex + 1);
        }
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (currentPageIndex === 0) {
          returnToSetup();
          return;
        }

        goToPage(currentPageIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentPageIndex, goToPage, returnToSetup, sessionPages.length, viewMode]);

  return (
    <div
      className="app-shell"
      style={{
        backgroundImage: backgroundSource ? `url(${backgroundSource})` : 'none',
      }}
    >
      {viewMode === 'setup' ? (
        <main className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-5xl items-center justify-center px-4 py-10 sm:px-6">
          <section className={`w-full max-w-4xl p-6 sm:p-8 ${overlayPanelClassName}`}>
            <header className="mb-10 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-medium text-foreground">
                  발제문을 입력해주세요
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBackgroundSelect}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="배경 이미지 선택"
                >
                  <ImagePlus />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleAddPrompt}
                  aria-label="발제문 추가"
                >
                  <Plus />
                </Button>
              </div>
            </header>

            <div className="space-y-5">
              {promptDrafts.map((draft, index) => (
                <div
                  key={draft.id}
                  className={cn(
                    'space-y-3 rounded-2xl transition-opacity',
                    draggedPromptId === draft.id && 'opacity-55',
                    dropTargetPromptId === draft.id &&
                      draggedPromptId !== draft.id &&
                      'ring-1 ring-foreground/20',
                  )}
                  onDragOver={(event) => handlePromptDragOver(event, draft.id)}
                  onDrop={(event) => handlePromptDrop(event, draft.id)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        draggable
                        onDragStart={(event) => handlePromptDragStart(event, draft.id)}
                        onDragEnd={clearPromptDragState}
                        className="inline-flex size-7 cursor-grab items-center justify-center text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
                        aria-label={`발제문 ${index + 1} 드래그해서 순서 변경`}
                      >
                        <GripVertical className="size-4" />
                      </button>

                      <span className="text-sm text-muted-foreground">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemovePrompt(draft.id)}
                        disabled={promptDrafts.length === 1}
                        aria-label={`발제문 ${index + 1} 삭제`}
                      >
                        <Minus />
                      </Button>
                    </div>
                  </div>

                  <Textarea
                    value={draft.text}
                    onChange={(event) => handlePromptChange(draft.id, event.target.value)}
                    placeholder="질문이나 문장을 입력하세요"
                    rows={6}
                    className="text-lg leading-8 sm:text-xl sm:leading-9"
                  />
                </div>
              ))}
            </div>

            <div className="mt-10 flex justify-end">
              <Button type="button" size="lg" onClick={startSession}>
                시작
              </Button>
            </div>
          </section>
        </main>
      ) : currentPage ? (
        <main className="mx-auto grid min-h-[calc(100vh-2rem)] w-full max-w-6xl gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center">
          <section className="flex min-h-0 flex-col justify-between py-1 sm:min-h-[46vh] sm:py-2 lg:min-h-[60vh]">
            <div className="flex min-h-5 items-center justify-between gap-4">
              {currentPage.kind === 'prompt' ? (
                <span className="text-sm font-medium text-foreground/85">
                  {currentPage.promptNumber} / {promptPageCount}
                </span>
              ) : <span />}
            </div>

            <div className="space-y-4 py-5 sm:space-y-5 sm:py-8 lg:py-12">
              {currentPage.kind === 'prompt' ? null : (
                <h1 className={`${blackHighlightTitleClassName} text-xl font-medium text-white sm:text-2xl`}>
                  {currentPage.title}
                </h1>
              )}

              {currentPage.body ? (
                currentPage.kind === 'prompt' && currentPage.promptDraftId && editingPromptPageId === currentPage.id ? (
                  <div className="max-w-[68ch]">
                    <Textarea
                      value={currentPage.body}
                      onChange={(event) =>
                        handleSessionPromptBodyChange(
                          currentPage.id,
                          currentPage.promptDraftId!,
                          event.target.value,
                        )}
                      onBlur={() => setEditingPromptPageId(null)}
                      autoFocus
                      rows={6}
                      className="min-h-[11rem] rounded-none border-transparent bg-black px-3 py-2 text-xl leading-9 text-white shadow-none focus-visible:border-transparent focus-visible:ring-0 sm:text-2xl sm:leading-10"
                    />
                  </div>
                ) : (
                  <p className="session-copy max-w-[68ch] text-xl leading-9 sm:text-2xl sm:leading-10">
                    <button
                      type="button"
                      className={`${blackHighlightBodyClassName} cursor-text text-left text-white`}
                      onClick={() => {
                        if (currentPage.kind === 'prompt') {
                          setEditingPromptPageId(currentPage.id);
                        }
                      }}
                    >
                      {currentPage.body}
                    </button>
                  </p>
                )
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                className="border-transparent bg-background/35 shadow-none backdrop-blur-sm hover:bg-background/50"
                onClick={() => {
                  if (currentPageIndex === 0) {
                    returnToSetup();
                    return;
                  }

                  goToPage(currentPageIndex - 1);
                }}
              >
                이전
              </Button>

              <Button
                type="button"
                variant="outline"
                className="border-transparent bg-background/35 shadow-none backdrop-blur-sm hover:bg-background/50"
                onClick={() => goToPage(currentPageIndex + 1)}
                disabled={currentPageIndex === sessionPages.length - 1}
              >
                다음
              </Button>
            </div>
          </section>

          <aside className="flex items-center lg:justify-self-end">
            <Card className={timerCardClassName}>
              <CardContent className="pt-6">
                <div className="timer-readout" role="timer" aria-live="polite" aria-label="남은 시간">
                  <span>{displayMins}</span>
                  <span className="timer-readout__colon">:</span>
                  <span>{displaySecs}</span>
                </div>

                <div className="timer-dial-wrap">
                  <AnalogDial
                    remainingSeconds={remainingSeconds}
                    totalSeconds={totalSeconds}
                    timerState={state}
                    onDragEnd={handleDragEnd}
                    onDragPreview={handleDragPreview}
                  />
                </div>
              </CardContent>

              <CardFooter className="justify-center border-t-0 bg-transparent pt-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetTimerPanel}
                  disabled={state === 'idle' && totalSeconds === 0}
                >
                  리셋
                </Button>
              </CardFooter>
            </Card>
          </aside>
        </main>
      ) : null}
    </div>
  );
}
