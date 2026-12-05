import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { MascotCloud } from '../components/MascotCloud';
import { FocusRadarChart } from '../components/charts/FocusRadarChart';
import { DownloadIcon, ShareIcon } from '../components/icons/GeometricIcons';
import { useI18n } from '../i18n/translations';
import type { AppSettings, EveningReport } from '../types/models';
import { categoryColor, formatDurationShort } from '../utils/formatters';

interface EveningReportPageProps {
  report: EveningReport | null;
  settings: AppSettings | null;
  selectedDate?: string;
  onSelectDate?: (dateKey: string) => void;
  onCopyImage: (base64Png: string) => Promise<void>;
  onSavePng: (base64Png: string) => Promise<string>;
}

function localTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return localTodayKey();
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export const EveningReportPage: React.FC<EveningReportPageProps> = ({
  report,
  settings,
  selectedDate,
  onSelectDate,
  onCopyImage,
  onSavePng,
}) => {
  const { t } = useI18n();
  const cardRef = useRef<HTMLDivElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const todayKey = localTodayKey();
  const activeDate = selectedDate || report?.date_key || todayKey;

  const safeReport: EveningReport = report ?? {
    date_key: '2026-12-01',
    rank: 'S',
    badge_title: t.badgeTitles.S,
    total_sec: 0,
    focus_pct: 100,
    violations: 0,
    top_apps: [],
    peak_24h: new Array(12).fill(10),
    radar: { focus: 100, stability: 90, goal: 50, routine: 95, restraint: 100 },
  };
  const badgeTitle = t.badgeTitles[safeReport.rank] ?? safeReport.badge_title;

  const rankBg =
    safeReport.rank === 'S' || safeReport.rank === 'A+'
      ? '#5EEAD4'
      : safeReport.rank === 'B'
      ? '#FDE68A'
      : '#FDA4AF';

  const focusCirc = 106.8;
  const focusOffset = focusCirc * (1 - safeReport.focus_pct / 100);

  const capturePng = async (): Promise<string> => {
    if (!cardRef.current) throw new Error(t.reportNotReady);
    return toPng(cardRef.current, { pixelRatio: 2, backgroundColor: '#F3F6FB' });
  };

  const handleCopy = async () => {
    try {
      const png = await capturePng();
      await onCopyImage(png);
      setStatusMsg(t.copiedReportImg);
    } catch (err) {
      setStatusMsg(String(err));
    }
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const handleSave = async () => {
    try {
      const png = await capturePng();
      const path = await onSavePng(png);
      setStatusMsg(t.savedNotice(path));
    } catch (err) {
      setStatusMsg(String(err));
    }
    setTimeout(() => setStatusMsg(null), 3200);
  };

  return (
    <div className="pop-in flex flex-col items-center justify-center py-2">
      {onSelectDate && (
        <div className="mb-3 inline-flex items-center gap-2 p-1 rounded-full bg-white bento-shadow border border-slate-100">
          <button
            onClick={() => onSelectDate(shiftDateKey(activeDate, -1))}
            className="px-3 py-1 rounded-full text-xs font-extrabold text-slate-600 hover:bg-[#F3F6FB] cursor-pointer"
          >
            &lt; {t.prevDayBtn}
          </button>
          <span className="px-2 text-xs font-extrabold text-[#151D2E] tabular-nums">
            {activeDate}
            {activeDate === todayKey ? ` (${t.todayLabel})` : ''}
          </span>
          <button
            disabled={activeDate >= todayKey}
            onClick={() => onSelectDate(shiftDateKey(activeDate, 1))}
            className="px-3 py-1 rounded-full text-xs font-extrabold text-slate-600 hover:bg-[#F3F6FB] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            {t.nextDayBtn} &gt;
          </button>
        </div>
      )}
      <div
        ref={cardRef}
        className="w-full max-w-[400px] rounded-[32px] p-4 bg-white shadow-2xl border border-slate-100 space-y-3"
      >
        <div className="rounded-[24px] p-5 text-white" style={{ backgroundColor: '#151D2E' }}>
          <div className="flex items-center justify-between mb-4">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#F3F6FB] text-[#151D2E] tabular-nums">
              {safeReport.date_key} · {settings?.report_time ?? '22:00'}
            </span>
            <span className="text-xs font-extrabold text-[#2DD4BF]">{badgeTitle}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div
              className="w-22 h-22 px-5 py-4 rounded-[22px] flex items-center justify-center text-4xl font-extrabold text-[#151D2E] border-4 border-[#6E82FF]"
              style={{ backgroundColor: rankBg }}
            >
              {safeReport.rank}
            </div>
            <FocusRadarChart radar={safeReport.radar} compact />
            <MascotCloud
              mood={safeReport.violations <= 1 ? 'happy' : safeReport.violations >= 3 ? 'angry' : 'normal'}
              customImageUrl={settings?.custom_mascot_data_url}
              className="w-24 h-24"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[20px] p-4 bg-[#F3F6FB]">
            <div className="text-xs font-bold text-slate-400">{t.screenLabel}</div>
            <div className="text-2xl font-extrabold text-[#151D2E] mt-1 tabular-nums">
              {formatDurationShort(safeReport.total_sec)}
            </div>
          </div>

          <div className="rounded-[20px] p-4 bg-[#F3F6FB] flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-400">{t.focusLabel}</div>
              <div className="text-2xl font-extrabold text-[#151D2E] mt-1 tabular-nums">
                {safeReport.focus_pct}%
              </div>
            </div>
            <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
              <circle cx="22" cy="22" r="17" fill="none" stroke="#DCE3F0" strokeWidth="5" />
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="#2DD4BF"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={focusCirc}
                strokeDashoffset={focusOffset}
              />
            </svg>
          </div>
        </div>

        <div className="rounded-[20px] p-4 bg-[#FFF1F2] border-2 border-[#FB7185] flex items-center justify-between">
          <div>
            <div className="text-xs font-extrabold text-[#E11D48]">{t.violation}</div>
            <div className="text-2xl font-extrabold text-[#151D2E] mt-0.5 tabular-nums">
              {t.timesCount(safeReport.violations)}
            </div>
          </div>
          <div className="flex items-end gap-1.5 h-8">
            {[25, 45, 85, 60].map((pct, i) => (
              <span
                key={i}
                className="w-2 rounded-full"
                style={{
                  height: `${safeReport.violations > 0 ? pct : 20}%`,
                  backgroundColor: safeReport.violations > 0 ? '#FB7185' : '#FDA4AF',
                }}
              />
            ))}
          </div>
        </div>

        <div className="rounded-[24px] p-5 text-white space-y-3" style={{ backgroundColor: '#151D2E' }}>
          <div className="space-y-2 text-xs">
            {safeReport.top_apps.slice(0, 3).map((app) => (
              <div key={app.app_name} className="flex items-center gap-2">
                <span className="w-20 truncate font-bold">{app.app_name}</span>
                <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, Math.round(app.percentage))}%`,
                      backgroundColor: categoryColor(app.category),
                    }}
                  />
                </div>
                <span className="w-12 text-right tabular-nums text-slate-300">
                  {formatDurationShort(app.duration_sec)}
                </span>
              </div>
            ))}
            {safeReport.top_apps.length === 0 && (
              <div className="text-xs text-slate-400">{t.noUsageYet}</div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 grid grid-cols-12 gap-1.5 items-end h-8">
            {safeReport.peak_24h.map((v, i) => (
              <div
                key={i}
                className="rounded-full"
                style={{
                  height: `${Math.max(20, v)}%`,
                  backgroundColor: v > 65 ? '#FB7185' : v > 35 ? '#6E82FF' : 'rgba(255,255,255,0.18)',
                }}
              />
            ))}
          </div>

          <div className="pt-2 border-t border-white/10 text-[11px] leading-relaxed text-slate-300">
            <span className="font-extrabold text-[#2DD4BF] mr-1.5">{t.coachSummaryTitle}:</span>
            {safeReport.violations === 0 && safeReport.focus_pct >= 80
              ? t.coachGood
              : safeReport.violations >= 3
                ? t.coachWarn
                : t.coachBalanced}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 mt-4">
        <button
          onClick={handleCopy}
          className="px-5 py-2.5 rounded-full bg-white bento-shadow border border-slate-200 text-xs font-extrabold text-[#151D2E] hover:bg-slate-50 cursor-pointer flex items-center gap-2"
        >
          <ShareIcon className="w-4 h-4 text-[#4C6BFF]" />
          {t.copyReportBtn}
        </button>
        <button
          onClick={handleSave}
          className="px-5 py-2.5 rounded-full bg-[#151D2E] text-white text-xs font-extrabold hover:opacity-90 cursor-pointer flex items-center gap-2"
        >
          <DownloadIcon className="w-4 h-4 text-[#2DD4BF]" />
          {t.savePngBtn}
        </button>
      </div>

      {statusMsg && (
        <div className="mt-2 text-xs font-extrabold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full max-w-xs truncate">
          {statusMsg}
        </div>
      )}
    </div>
  );
};
