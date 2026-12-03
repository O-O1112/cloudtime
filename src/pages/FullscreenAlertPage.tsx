import React, { useEffect, useRef, useState } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { MascotCloud } from '../components/MascotCloud';
import { ClockIcon } from '../components/icons/GeometricIcons';
import { useI18n } from '../i18n/translations';
import { isTauriRuntime, tauriApi } from '../services/tauriApi';
import type { AppSettings, LiveState, TodoItem } from '../types/models';
import { formatClockMMSS } from '../utils/formatters';

interface FullscreenAlertPageProps {
  live: LiveState;
  settings: AppSettings | null;
  todos: TodoItem[];
  isPrimary?: boolean;
  onAddTodo: (content: string) => Promise<void>;
  onStartRest: (restMinutes?: number) => Promise<void>;
  onDismiss: (method: 'button' | 'esc') => Promise<void>;
}

export const FullscreenAlertPage: React.FC<FullscreenAlertPageProps> = ({
  live,
  settings,
  todos,
  isPrimary = true,
  onAddTodo,
  onStartRest,
  onDismiss,
}) => {
  const { t } = useI18n();
  const [todoText, setTodoText] = useState('');
  const [selectedRest, setSelectedRest] = useState<number>(settings?.rest_min ?? 5);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings?.rest_min) {
      setSelectedRest(settings.rest_min);
    }
  }, [settings?.rest_min]);

  useEffect(() => {
    const focusNow = () => {
      if (isPrimary && !document.hidden) {
        try {
          window.focus();
        } catch {
          // ignore in non-browser test env
        }
        inputRef.current?.focus();
      }
    };
    focusNow();
    const timer = window.setTimeout(focusNow, 80);

    let unlistenFocus: (() => void) | undefined;
    tauriApi.onFocusOverlay(focusNow).then((fn) => (unlistenFocus = fn));

    let rafId = 0;
    if (isTauriRuntime()) {
      rafId = window.requestAnimationFrame(() => {
        try {
          const label = getCurrentWebviewWindow().label;
          tauriApi.notifyOverlayReady(label).catch(() => {});
        } catch {
          // ignore outside Tauri webview
        }
      });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss('esc');
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      unlistenFocus?.();
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isPrimary, onDismiss]);

  const submitTodo = async () => {
    const clean = todoText.trim();
    if (!clean) return;
    await onAddTodo(clean);
    setTodoText('');
  };

  const isResting = live.mode === 'resting';
  const clockText = isResting
    ? formatClockMMSS(live.rest_remaining_sec)
    : formatClockMMSS(Math.max(live.session_elapsed_sec, live.session_limit_sec));
  const restOptions = Array.from(new Set([3, settings?.rest_min ?? 5, 10, 15])).sort((a, b) => a - b);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
      style={{ backgroundColor: '#0F172A' }}
    >
      <div className="absolute top-6 left-8 w-24 h-24 rounded-3xl bg-[#4C6BFF]/35 pointer-events-none" />
      <div className="absolute bottom-8 right-10 w-28 h-28 rounded-3xl bg-[#8B8BFF]/30 pointer-events-none" />

      <div
        className="relative w-full max-w-lg rounded-[36px] overflow-hidden shadow-2xl pop-in grid grid-cols-2"
        style={{ backgroundColor: '#F3F6FB' }}
      >
        <div className="col-span-1 h-56 bg-[#F3F6FB]" />
        <div className="col-span-1 h-56 bg-[#151D2E]" />
        <div className="col-span-1 h-60 bg-[#151D2E]" />
        <div className="col-span-1 h-60 bg-[#F3F6FB]" />

        <div className="absolute inset-0 flex flex-col items-center justify-between p-6 md:p-7">
          <div className="flex flex-col items-center gap-1.5">
            <div className="rounded-full px-5 py-1.5 bg-white text-[#151D2E] shadow-lg text-sm font-extrabold max-w-xs truncate">
              {isResting ? t.restingDialogue : live.custom_dialogue}
            </div>
            <MascotCloud
              mood={isResting ? 'happy' : 'alert'}
              customImageUrl={settings?.custom_mascot_data_url}
              className="w-28 h-28"
            />
          </div>

          <div className="flex items-center rounded-2xl overflow-hidden shadow-lg bg-white border border-slate-200/50">
            <div className="px-5 py-1.5 text-xl font-extrabold text-[#151D2E] bg-[#F3F6FB] tabular-nums">
              {clockText}
            </div>
            <div
              className="px-4 py-1.5 text-sm font-extrabold"
              style={{
                backgroundColor: isResting ? '#2DD4BF' : '#151D2E',
                color: isResting ? '#0F172A' : '#FFFFFF',
              }}
            >
              {isResting ? t.restingBadge : t.timeUpBadge}
            </div>
          </div>

          {/* Unfinished To-Do Quick Note during Lock & Rest */}
          <div className="w-full max-w-sm space-y-2">
            <div className="flex items-center gap-2 p-1.5 rounded-full bg-white shadow-lg border border-slate-200/80">
              <input
                ref={inputRef}
                type="text"
                value={todoText}
                onChange={(e) => setTodoText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitTodo();
                  }
                }}
                maxLength={160}
                placeholder={t.todoPlaceholder}
                className="flex-1 px-3 py-1 text-xs font-bold text-[#151D2E] bg-transparent focus:outline-none"
              />
              <button
                onClick={submitTodo}
                className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#4C6BFF] text-white cursor-pointer shrink-0"
              >
                {t.addTodoBtn}
              </button>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 max-h-12 overflow-hidden">
              {todos
                .filter((td) => !td.completed_at)
                .slice(0, 3)
                .map((td) => (
                  <span
                    key={td.id}
                    className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white/95 text-[#151D2E] shadow max-w-[140px] truncate"
                  >
                    {td.content}
                  </span>
                ))}
            </div>
          </div>

          {isResting ? (
            <div className="flex items-center justify-center w-full">
              <button
                onClick={() => onDismiss('button')}
                className="px-6 py-2.5 rounded-full text-sm font-extrabold text-white bg-[#334155] hover:bg-[#1E293B] shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
                {t.exitRestBtn}
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 w-full">
              <div className="flex items-center gap-1.5">
                {restOptions.map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedRest(m)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                      selectedRest === m
                        ? 'bg-[#2DD4BF] text-[#0F172A]'
                        : 'bg-white/80 text-slate-600'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-3 w-full">
                <button
                  onClick={() => onStartRest(selectedRest)}
                  className="px-6 py-2.5 rounded-full text-sm font-extrabold text-[#0F172A] shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-2"
                  style={{ background: 'linear-gradient(135deg, #5EEAD4, #2DD4BF)' }}
                >
                  <ClockIcon className="w-4 h-4" />
                  {t.restBtn(selectedRest)}
                </button>
                <button
                  onClick={() => onDismiss('button')}
                  className="px-5 py-2.5 rounded-full text-sm font-extrabold text-white bg-[#334155] hover:bg-[#1E293B] shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
                  {t.dismissViolationBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
