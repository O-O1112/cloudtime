import React, { useEffect, useState } from 'react';
import { DualAreaTrendChart } from '../components/charts/DualAreaTrendChart';
import { Heatmap7x24 } from '../components/charts/Heatmap7x24';
import { TreemapBlocks } from '../components/charts/TreemapBlocks';
import { WeeklyStackedChart } from '../components/charts/WeeklyStackedChart';
import { useI18n } from '../i18n/translations';
import { tauriApi } from '../services/tauriApi';
import type { AppSettings, DeepAnalytics, DrilldownItem, SmartInsights } from '../types/models';
import { categoryColor, formatDurationShort } from '../utils/formatters';

interface AnalyticsPageProps {
  analytics: DeepAnalytics | null;
  smartInsights?: SmartInsights | null;
  settings?: AppSettings | null;
  rangeDays: 7 | 30;
  onChangeRange: (days: 7 | 30) => void;
  onApplyRhythm?: (sessionMin: number, restMin: number) => Promise<void>;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  analytics,
  smartInsights,
  settings,
  rangeDays,
  onChangeRange,
  onApplyRhythm,
}) => {
  const { t } = useI18n();
  const apps = analytics?.available_apps ?? [];
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [drillItems, setDrillItems] = useState<DrilldownItem[]>([]);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (apps.length > 0 && (!selectedApp || !apps.includes(selectedApp))) {
      setSelectedApp(apps[0]);
    }
  }, [apps, selectedApp]);

  useEffect(() => {
    if (!selectedApp) {
      setDrillItems([]);
      return;
    }
    tauriApi
      .getAppDrilldown(selectedApp, rangeDays)
      .then(setDrillItems)
      .catch(() => setDrillItems([]));
  }, [selectedApp, rangeDays]);

  const peakHourLabel =
    analytics?.violation_insights.peak_hour !== null &&
    analytics?.violation_insights.peak_hour !== undefined
      ? `${String(analytics.violation_insights.peak_hour).padStart(2, '0')}:00`
      : '--:--';

  return (
    <div className="pop-in space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[#4C6BFF]" />
          <h2 className="text-sm font-extrabold text-[#151D2E]">{t.analyticsGallery}</h2>
        </div>
        <div className="inline-flex p-1 rounded-full bg-white bento-shadow border border-slate-100">
          <button
            onClick={() => onChangeRange(7)}
            className={`px-4 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
              rangeDays === 7 ? 'bg-[#151D2E] text-white' : 'text-slate-500'
            }`}
          >
            7D
          </button>
          <button
            onClick={() => onChangeRange(30)}
            className={`px-4 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
              rangeDays === 30 ? 'bg-[#151D2E] text-white' : 'text-slate-500'
            }`}
          >
            30D
          </button>
        </div>
      </div>

      {smartInsights && (
        <div className="rounded-[24px] p-5 bg-white bento-shadow border border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF]" />
              <h3 className="text-xs font-extrabold text-[#151D2E]">{t.smartInsightsTitle}</h3>
            </div>
            <p className="text-xs font-bold text-slate-600">
              {t.adviceMessage(
                smartInsights.advice_code,
                smartInsights.best_focus_window,
                smartInsights.distraction_peak_window,
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-2xl bg-[#F3F6FB] text-center">
              <div className="text-[10px] font-bold text-slate-400">{t.bestFocusWindowLabel}</div>
              <div className="text-xs font-extrabold text-[#065F46] tabular-nums">
                {smartInsights.best_focus_window ?? '--:--'}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-[#FFF1F2] text-center">
              <div className="text-[10px] font-bold text-[#9F1239]">{t.distractionPeakLabel}</div>
              <div className="text-xs font-extrabold text-[#E11D48] tabular-nums">
                {smartInsights.distraction_peak_window ?? '--:--'}
              </div>
            </div>
            {onApplyRhythm &&
              (!settings ||
                settings.session_min !== smartInsights.recommended_session_min ||
                settings.rest_min !== smartInsights.recommended_rest_min) && (
                <button
                  onClick={async () => {
                    await onApplyRhythm(
                      smartInsights.recommended_session_min,
                      smartInsights.recommended_rest_min,
                    );
                    setAppliedMsg(
                      t.appliedCycleNotice(
                        smartInsights.recommended_session_min,
                        smartInsights.recommended_rest_min,
                      ),
                    );
                    window.setTimeout(() => setAppliedMsg(null), 2600);
                  }}
                  className="px-4 py-2 rounded-full text-xs font-extrabold bg-[#151D2E] text-[#2DD4BF] hover:opacity-90 cursor-pointer"
                >
                  {t.applyCycleBtn(
                    smartInsights.recommended_session_min,
                    smartInsights.recommended_rest_min,
                  )}
                </button>
              )}
            {appliedMsg && (
              <span className="text-xs font-extrabold text-[#065F46] bg-[#D1FAE5] px-3 py-1 rounded-full">
                {appliedMsg}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-[28px] p-5 bg-white bento-shadow border border-slate-100">
          <WeeklyStackedChart
            trend={analytics?.trend ?? []}
            title={`${rangeDays}D`}
          />
        </div>

        <div className="lg:col-span-4 rounded-[28px] p-5 bg-white bento-shadow border border-slate-100">
          <TreemapBlocks items={analytics?.treemap ?? []} />
        </div>

        <div
          className="lg:col-span-3 rounded-[28px] p-5 text-white dark-bento-shadow"
          style={{ background: 'linear-gradient(145deg, #8B8BFF 0%, #3B5BFF 100%)' }}
        >
          <DualAreaTrendChart
            currentWeek={analytics?.current_week_focus ?? []}
            prevWeek={analytics?.prev_week_focus ?? []}
          />
        </div>

        <div className="lg:col-span-7 rounded-[28px] p-5 bg-white bento-shadow border border-slate-100">
          <Heatmap7x24 matrix={analytics?.heatmap ?? []} />
        </div>

        <div
          className="lg:col-span-5 rounded-[28px] p-5 text-white dark-bento-shadow flex flex-col justify-between gap-4"
          style={{ backgroundColor: '#151D2E' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold shrink-0">{t.windowDrilldown}</h3>
            <div className="flex flex-wrap gap-1.5 justify-end">
              {apps.slice(0, 8).map((app) => (
                <button
                  key={app}
                  onClick={() => setSelectedApp(app)}
                  className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer truncate max-w-[110px] ${
                    selectedApp === app
                      ? 'bg-[#4C6BFF] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {app}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
            {drillItems.map((item) => (
              <div key={item.title}>
                <div className="flex justify-between text-xs font-extrabold mb-1 gap-2">
                  <span className="truncate">{item.title}</span>
                  <span className="text-slate-300 tabular-nums shrink-0">
                    {formatDurationShort(item.duration_sec)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, Math.round(item.percentage))}%`,
                      backgroundColor: categoryColor(item.category),
                    }}
                  />
                </div>
              </div>
            ))}
            {drillItems.length === 0 && (
              <div className="text-xs font-bold text-slate-400">{t.noDrilldown}</div>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl p-2 bg-white/5">
              <div className="text-[11px] font-bold text-slate-400">{t.peakHour}</div>
              <div className="text-sm font-extrabold tabular-nums">{peakHourLabel}</div>
            </div>
            <div className="rounded-xl p-2 bg-white/5">
              <div className="text-[11px] font-bold text-slate-400">{t.topTriggerApp}</div>
              <div className="text-sm font-extrabold truncate">
                {analytics?.violation_insights.top_trigger_app ?? '--'}
              </div>
            </div>
            <div className="rounded-xl p-2 bg-[#FB7185]/15">
              <div className="text-[11px] font-bold text-[#FB7185]">{t.streakSnooze}</div>
              <div className="text-sm font-extrabold text-[#FB7185] tabular-nums">
                {analytics?.streak_days ?? 0}d / +{analytics?.violation_insights.avg_extra_min ?? 0}m
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
