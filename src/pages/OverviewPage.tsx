import React, { useState } from 'react';
import { MascotCloud } from '../components/MascotCloud';
import { ClockIcon, PauseIcon, ShieldAlertIcon, TrashIcon } from '../components/icons/GeometricIcons';
import { DonutRatioChart } from '../components/charts/DonutRatioChart';
import { FocusRadarChart } from '../components/charts/FocusRadarChart';
import { Timeline24hChart } from '../components/charts/Timeline24hChart';
import { ViolationSpikeChart } from '../components/charts/ViolationSpikeChart';
import { useI18n } from '../i18n/translations';
import type {
  AppCategory,
  AppSettings,
  LiveState,
  OverviewStats,
  SmartInsights,
  TodoItem,
} from '../types/models';
import { categoryColor, formatClockMMSS, formatDurationShort } from '../utils/formatters';

interface OverviewPageProps {
  live: LiveState;
  stats: OverviewStats | null;
  settings: AppSettings | null;
  todos: TodoItem[];
  smartInsights?: SmartInsights | null;
  onToggleTodo: (id: number) => void;
  onDeleteTodo: (id: number) => void;
  onAddTodo: (content: string) => Promise<void>;
  onTogglePause: () => Promise<void>;
  onStartRest: () => Promise<void>;
  onQuickAddRule: (pattern: string, matchType: 'exe' | 'title', category: AppCategory) => void;
}

function formatPrecise(sec: number): string {
  if (sec < 60) return `${Math.max(0, Math.floor(sec))}s`;
  return formatDurationShort(sec);
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  live,
  stats,
  settings,
  todos,
  smartInsights,
  onToggleTodo,
  onDeleteTodo,
  onAddTodo,
  onTogglePause,
  onStartRest,
  onQuickAddRule,
}) => {
  const { t } = useI18n();
  const [listMode, setListMode] = useState<'windows' | 'apps'>('windows');
  const [todoDraft, setTodoDraft] = useState('');
  const [dismissedPatterns, setDismissedPatterns] = useState<string[]>([]);
  const sessionElapsedMin = Math.floor(live.session_elapsed_sec / 60);
  const sessionLimitMin = Math.max(1, Math.floor(live.session_limit_sec / 60));
  const sessionPct = Math.min(100, Math.round((live.session_elapsed_sec / Math.max(1, live.session_limit_sec)) * 100));

  const dailyPct = Math.min(
    100,
    Math.round((live.daily_used_sec / Math.max(1, live.daily_limit_sec)) * 100),
  );
  const ringCirc = 219.91;
  const ringOffset = ringCirc - (ringCirc * dailyPct) / 100;

  const speechText =
    live.mode === 'resting'
      ? t.speechResting
      : live.smart_grace_active
      ? t.speechSmartGrace(live.smart_grace_reason)
      : live.active_category === 'black'
      ? t.speechBlackActive
      : dailyPct >= 85
      ? t.speechNearDailyLimit
      : live.today_violations >= 3
      ? t.speechViolations(live.today_violations)
      : live.active_category === 'white' && live.session_elapsed_sec >= 900
      ? t.speechHighFocus
      : t.speechSteady;

  const activeSuggestions = (smartInsights?.suggestions ?? []).filter(
    (s) => !dismissedPatterns.includes(s.pattern),
  );

  return (
    <div className="pop-in grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Hero Dark Navy Card */}
      <div
        className="lg:col-span-6 rounded-[28px] p-6 text-white dark-bento-shadow flex flex-col justify-between gap-4"
        style={{ backgroundColor: '#151D2E' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <MascotCloud
              mood={live.mascot_mood}
              customImageUrl={settings?.custom_mascot_data_url}
              className="w-24 h-24 shrink-0"
            />
            <div className="min-w-0">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold mb-2 max-w-full"
                style={{
                  backgroundColor: `${categoryColor(live.active_category)}26`,
                  color: categoryColor(live.active_category),
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: categoryColor(live.active_category) }}
                />
                <span className="truncate">{live.active_app}</span>
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl md:text-4xl font-extrabold tracking-tight tabular-nums">
                  {formatDurationShort(live.daily_used_sec)}
                </span>
                <span className="text-sm font-bold text-slate-400 tabular-nums">
                  / {formatDurationShort(live.daily_limit_sec)}
                </span>
              </div>
            </div>
          </div>

          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
              <circle cx="44" cy="44" r="35" fill="none" stroke="#243049" strokeWidth="10" />
              <circle
                cx="44"
                cy="44"
                r="35"
                fill="none"
                stroke="url(#overviewRingGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
              />
              <defs>
                <linearGradient id="overviewRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#2DD4BF" />
                  <stop offset="100%" stopColor="#8B8BFF" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute text-base font-extrabold tabular-nums">{dailyPct}%</span>
          </div>
        </div>

        <div className="rounded-2xl p-3.5 space-y-2.5" style={{ backgroundColor: '#1E293B' }}>
          <div
            className="grid gap-1 items-end h-7"
            style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
          >
            {(stats?.pulse_bars ?? Array.from({ length: 16 }, () => ['#334155', 25] as [string, number])).map(
              ([color, h], idx) => (
                <div
                  key={idx}
                  className="rounded-full"
                  style={{ height: `${h}%`, backgroundColor: color }}
                />
              ),
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold text-slate-200 shrink-0">{speechText}</span>
            <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${sessionPct}%`,
                  background: 'linear-gradient(90deg, #2DD4BF, #8B8BFF)',
                }}
              />
            </div>
            <span className="text-xs font-extrabold text-[#2DD4BF] tabular-nums shrink-0">
              {sessionElapsedMin}/{sessionLimitMin}m
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={onTogglePause}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition flex items-center gap-1.5 ${
                live.mode === 'paused'
                  ? 'bg-[#2DD4BF] text-[#0F172A]'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <PauseIcon className="w-3.5 h-3.5" />
              {live.mode === 'paused'
                ? t.resumeTrackingBtn(formatClockMMSS(live.pause_remaining_sec))
                : t.pauseBtn15m}
            </button>
            <button
              onClick={onStartRest}
              className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#4C6BFF] text-white hover:opacity-90 cursor-pointer transition flex items-center gap-1.5"
            >
              <ClockIcon className="w-3.5 h-3.5" />
              {t.startRestBtn(settings?.rest_min ?? 5)}
            </button>
          </div>
        </div>
      </div>

      {/* 24H Timeline Card */}
      <div className="lg:col-span-6 rounded-[28px] p-6 bg-white bento-shadow border border-slate-100">
        <Timeline24hChart hourly={stats?.hourly ?? []} />
      </div>

      {/* Donut + App Bars */}
      <div className="lg:col-span-5 rounded-[28px] p-5 bg-white bento-shadow border border-slate-100">
        <DonutRatioChart
          whiteSec={stats?.white_sec ?? 0}
          graySec={stats?.gray_sec ?? 0}
          blackSec={stats?.black_sec ?? 0}
          topApps={stats?.top_apps ?? []}
        />
      </div>

      {/* 5-Axis Focus Radar */}
      <div
        className="lg:col-span-4 rounded-[28px] p-5 text-white dark-bento-shadow flex items-center justify-between gap-2"
        style={{ background: 'linear-gradient(145deg, #7C8BFF 0%, #3B5BFF 100%)' }}
      >
        <div>
          <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-white/20">{t.focusRadar}</span>
          <div className="text-3xl font-extrabold mt-2 tabular-nums">
            {stats?.focus_quality_pct ?? 100}%
          </div>
          <div className="text-xs font-bold text-white/80 mt-1 tabular-nums">
            {t.switchesPerHr(stats?.switches_per_hour ?? 0)}
          </div>
        </div>
        <FocusRadarChart
          radar={stats?.radar ?? { focus: 100, stability: 90, goal: 50, routine: 95, restraint: 100 }}
        />
      </div>

      {/* Violation Counter + Spike Mini Chart */}
      <div
        className="lg:col-span-3 rounded-[28px] p-5 text-white dark-bento-shadow flex flex-col justify-between items-center text-center"
        style={{ backgroundColor: '#151D2E' }}
      >
        <div className="w-full flex items-center justify-between">
          <span className="text-xs font-extrabold text-[#FB7185]">{t.violation}</span>
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.max(5, live.today_violations) }).map((_, i) => (
              <span
                key={i}
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor:
                    i < live.today_violations ? '#FB7185' : 'rgba(255,255,255,0.16)',
                }}
              />
            ))}
          </div>
        </div>

        <div
          className="my-1 px-6 py-2.5 rounded-full flex items-center gap-2 shadow-lg"
          style={{ backgroundColor: '#FB7185', color: '#151D2E' }}
        >
          <span className="text-2xl font-extrabold tabular-nums">{live.today_violations}</span>
          <ShieldAlertIcon className="w-5 h-5" />
        </div>

        <ViolationSpikeChart hourlyCounts={stats?.violation_hourly ?? []} />
      </div>

      {/* Detailed Windows & Apps Usage Card */}
      <div className="lg:col-span-12 rounded-[28px] p-5 bg-white bento-shadow border border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF]" />
            <span className="text-sm font-extrabold text-[#151D2E]">{t.todayWindowsAndApps}</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#F3F6FB] text-slate-500 tabular-nums">
              {listMode === 'windows' ? stats?.top_windows.length ?? 0 : stats?.all_apps.length ?? 0}
            </span>
          </div>

          <div className="inline-flex p-1 rounded-full bg-[#F3F6FB]">
            <button
              onClick={() => setListMode('windows')}
              className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                listMode === 'windows' ? 'bg-[#151D2E] text-white' : 'text-slate-500'
              }`}
            >
              {t.tabWindows}
            </button>
            <button
              onClick={() => setListMode('apps')}
              className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                listMode === 'apps' ? 'bg-[#151D2E] text-white' : 'text-slate-500'
              }`}
            >
              {t.tabApps}
            </button>
          </div>
        </div>

        <div className="max-h-60 overflow-y-auto pr-1 space-y-2">
          {listMode === 'windows' ? (
            (stats?.top_windows ?? []).length === 0 ? (
              <div className="text-xs font-bold text-slate-400 py-4 text-center">{t.noWindowRecords}</div>
            ) : (
              (stats?.top_windows ?? []).map((w, idx) => (
                <div
                  key={`${w.app_name}-${w.window_title}-${idx}`}
                  className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#F3F6FB]/80 hover:bg-[#F3F6FB] transition"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: categoryColor(w.category) }}
                  />
                  <span className="w-28 text-xs font-extrabold text-[#151D2E] truncate shrink-0">
                    {w.app_name}
                  </span>
                  <span className="flex-1 text-xs font-bold text-slate-500 truncate min-w-0">
                    {w.window_title}
                  </span>
                  <div className="hidden sm:block w-28 h-2 rounded-full bg-slate-200 overflow-hidden shrink-0">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, Math.round(w.percentage))}%`,
                        backgroundColor: categoryColor(w.category),
                      }}
                    />
                  </div>
                  <span className="w-16 text-right text-xs font-extrabold text-[#151D2E] tabular-nums shrink-0">
                    {formatPrecise(w.duration_sec)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() =>
                        onQuickAddRule(
                          w.window_title === '[已遮罩]' ? w.app_name : w.window_title,
                          w.window_title === '[已遮罩]' ? 'exe' : 'title',
                          'white',
                        )
                      }
                      title={t.addWhiteTitle}
                      className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#D1FAE5] text-[#065F46] hover:opacity-80 cursor-pointer"
                    >
                      {t.btnPlusWhite}
                    </button>
                    <button
                      onClick={() =>
                        onQuickAddRule(
                          w.window_title === '[已遮罩]' ? w.app_name : w.window_title,
                          w.window_title === '[已遮罩]' ? 'exe' : 'title',
                          'black',
                        )
                      }
                      title={t.addBlackTitle}
                      className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFE4E6] text-[#9F1239] hover:opacity-80 cursor-pointer"
                    >
                      {t.btnPlusBlack}
                    </button>
                  </div>
                </div>
              ))
            )
          ) : (stats?.all_apps ?? []).length === 0 ? (
            <div className="text-xs font-bold text-slate-400 py-4 text-center">{t.noAppRecords}</div>
          ) : (
            (stats?.all_apps ?? []).map((app) => (
              <div
                key={app.app_name}
                className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#F3F6FB]/80 hover:bg-[#F3F6FB] transition"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: categoryColor(app.category) }}
                />
                <span className="w-36 text-xs font-extrabold text-[#151D2E] truncate shrink-0">
                  {app.app_name}
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, Math.round(app.percentage))}%`,
                      backgroundColor: categoryColor(app.category),
                    }}
                  />
                </div>
                <span className="w-12 text-right text-xs font-bold text-slate-400 tabular-nums shrink-0">
                  {Math.round(app.percentage)}%
                </span>
                <span className="w-16 text-right text-xs font-extrabold text-[#151D2E] tabular-nums shrink-0">
                  {formatPrecise(app.duration_sec)}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onQuickAddRule(app.app_name, 'exe', 'white')}
                    className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#D1FAE5] text-[#065F46] hover:opacity-80 cursor-pointer"
                  >
                    {t.btnPlusWhite}
                  </button>
                  <button
                    onClick={() => onQuickAddRule(app.app_name, 'exe', 'black')}
                    className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFE4E6] text-[#9F1239] hover:opacity-80 cursor-pointer"
                  >
                    {t.btnPlusBlack}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Smart Assistant Suggestions Strip */}
      {activeSuggestions.length > 0 && (
        <div className="lg:col-span-12 rounded-[24px] px-5 py-3.5 bg-white bento-shadow border border-indigo-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF]" />
              <span className="text-xs font-extrabold text-[#151D2E]">
                {t.smartAssistantTitle}
              </span>
            </div>
            {smartInsights?.best_focus_window && (
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {t.bestFocusWindowLabel}: {smartInsights.best_focus_window}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeSuggestions.slice(0, 2).map((s) => (
              <div
                key={`${s.match_type}-${s.pattern}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F3F6FB]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#151D2E] truncate">
                      {s.pattern}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-slate-500">
                      {t.smartReasonLabel(s.reason_key)}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {formatDurationShort(s.duration_sec)} · {s.confidence_pct}%
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() =>
                      onQuickAddRule(s.pattern, s.match_type, s.suggested_category)
                    }
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                      s.suggested_category === 'white'
                        ? 'bg-[#D1FAE5] text-[#065F46]'
                        : 'bg-[#FFE4E6] text-[#9F1239]'
                    }`}
                  >
                    {s.suggested_category === 'white' ? t.smartAcceptWhite : t.smartAcceptBlack}
                  </button>
                  <button
                    onClick={() => setDismissedPatterns((prev) => [...prev, s.pattern])}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {t.smartDismissBtn}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unfinished Todos Strip */}
      <div className="lg:col-span-12 rounded-[24px] px-5 py-3.5 bg-white bento-shadow border border-slate-100 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4C6BFF]" />
            <span className="text-xs font-extrabold text-[#151D2E]">{t.unfinishedTodos}</span>
          </div>
          <div className="flex items-center gap-1.5 w-full sm:w-auto sm:min-w-[260px]">
            <input
              type="text"
              value={todoDraft}
              onChange={(e) => setTodoDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter' && todoDraft.trim()) {
                  e.preventDefault();
                  onAddTodo(todoDraft.trim());
                  setTodoDraft('');
                }
              }}
              maxLength={160}
              placeholder={t.addManualTodoPlaceholder}
              className="flex-1 px-3 py-1 rounded-full text-xs bg-[#F3F6FB] border border-slate-200 focus:outline-none focus:border-[#4C6BFF]"
            />
            <button
              onClick={() => {
                if (!todoDraft.trim()) return;
                onAddTodo(todoDraft.trim());
                setTodoDraft('');
              }}
              className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#4C6BFF] text-white cursor-pointer shrink-0"
            >
              {t.addTodoBtn}
            </button>
          </div>
        </div>
        <div className="flex-1 flex flex-wrap items-center gap-2">
          {todos.length === 0 ? (
            <span className="text-xs font-bold text-slate-400">{t.noneLabel}</span>
          ) : (
            todos.map((td) => (
              <span
                key={td.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold transition ${
                  td.completed_at
                    ? 'bg-slate-100 text-slate-400 line-through'
                    : 'bg-[#EEF2FF] text-[#3730A3]'
                }`}
              >
                <button
                  onClick={() => onToggleTodo(td.id)}
                  className="cursor-pointer hover:opacity-75"
                >
                  {td.content}
                </button>
                <button
                  onClick={() => onDeleteTodo(td.id)}
                  aria-label={t.deleteLabel}
                  className="hover:text-[#FB7185] cursor-pointer ml-0.5"
                >
                  <TrashIcon className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
