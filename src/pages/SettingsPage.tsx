import React, { useEffect, useRef, useState } from 'react';
import { MascotCloud } from '../components/MascotCloud';
import {
  ClockIcon,
  EyeIcon,
  MoonIcon,
  PauseIcon,
  TrashIcon,
  UploadIcon,
} from '../components/icons/GeometricIcons';
import { useI18n } from '../i18n/translations';
import type {
  AppCategory,
  AppSettings,
  MascotMood,
  RuleImportSummary,
  RuleItem,
  RuntimeInfo,
  SettingsPatch,
} from '../types/models';

interface SettingsPageProps {
  settings: AppSettings;
  rules: RuleItem[];
  runtimeInfo: RuntimeInfo | null;
  onUpdateSettings: (patch: SettingsPatch) => Promise<void>;
  onAddRule: (pattern: string, matchType: 'exe' | 'title', category: AppCategory) => Promise<void>;
  onDeleteRule: (id: number) => Promise<void>;
  onUploadMascot: (file: File) => Promise<void>;
  onClearMascot: () => Promise<void>;
  onClearHistory: () => Promise<void>;
  onReplayOnboarding: () => Promise<void>;
  onToggleAutostart: (enabled: boolean) => Promise<void>;
  onExportData: () => Promise<string>;
  onExportRules?: () => Promise<string>;
  onImportRules?: (rawJson: string) => Promise<RuleImportSummary>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  rules,
  runtimeInfo,
  onUpdateSettings,
  onAddRule,
  onDeleteRule,
  onUploadMascot,
  onClearMascot,
  onClearHistory,
  onReplayOnboarding,
  onToggleAutostart,
  onExportData,
  onExportRules,
  onImportRules,
}) => {
  const { locale, t } = useI18n();
  const [whiteInput, setWhiteInput] = useState('');
  const [whiteType, setWhiteType] = useState<'exe' | 'title'>('exe');
  const [blackInput, setBlackInput] = useState('');
  const [blackType, setBlackType] = useState<'exe' | 'title'>('title');
  const [redactInput, setRedactInput] = useState('');
  const [previewMood, setPreviewMood] = useState<MascotMood>('normal');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const rulesFileInputRef = useRef<HTMLInputElement | null>(null);
  const [dialogueDraft, setDialogueDraft] = useState(settings.custom_dialogue);
  const [sliderDraft, setSliderDraft] = useState({
    daily_limit_min: settings.daily_limit_min,
    session_min: settings.session_min,
    rest_min: settings.rest_min,
    snooze_min: settings.snooze_min,
    idle_threshold_sec: settings.idle_threshold_sec,
  });
  const sliderTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDialogueDraft(settings.custom_dialogue);
  }, [settings.custom_dialogue]);

  useEffect(() => {
    setSliderDraft({
      daily_limit_min: settings.daily_limit_min,
      session_min: settings.session_min,
      rest_min: settings.rest_min,
      snooze_min: settings.snooze_min,
      idle_threshold_sec: settings.idle_threshold_sec,
    });
  }, [
    settings.daily_limit_min,
    settings.session_min,
    settings.rest_min,
    settings.snooze_min,
    settings.idle_threshold_sec,
  ]);

  useEffect(() => {
    if (!confirmClear) return;
    const id = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirmClear]);

  useEffect(() => {
    return () => {
      if (sliderTimerRef.current) window.clearTimeout(sliderTimerRef.current);
    };
  }, []);

  const updateSlider = (
    key: 'daily_limit_min' | 'session_min' | 'rest_min' | 'snooze_min' | 'idle_threshold_sec',
    value: number,
  ) => {
    setSliderDraft((prev) => ({ ...prev, [key]: value }));
    if (sliderTimerRef.current) window.clearTimeout(sliderTimerRef.current);
    sliderTimerRef.current = window.setTimeout(() => {
      onUpdateSettings({ [key]: value });
    }, 200);
  };

  const flushSlider = (
    key: 'daily_limit_min' | 'session_min' | 'rest_min' | 'snooze_min' | 'idle_threshold_sec',
    value: number,
  ) => {
    if (sliderTimerRef.current) {
      window.clearTimeout(sliderTimerRef.current);
      sliderTimerRef.current = null;
    }
    onUpdateSettings({ [key]: value });
  };

  const handleAddRedact = () => {
    const clean = redactInput.trim();
    if (!clean) return;
    if (!settings.redact_keywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      onUpdateSettings({ redact_keywords: [...settings.redact_keywords, clean] });
    }
    setRedactInput('');
  };

  const handleRemoveRedact = (kw: string) => {
    onUpdateSettings({
      redact_keywords: settings.redact_keywords.filter((k) => k !== kw),
    });
  };

  const commitDialogue = () => {
    const clean = dialogueDraft.trim();
    if (!clean) {
      setDialogueDraft(settings.custom_dialogue);
      return;
    }
    if (clean !== settings.custom_dialogue) {
      onUpdateSettings({ custom_dialogue: clean });
    }
  };

  const whiteRules = rules.filter((r) => r.category === 'white');
  const blackRules = rules.filter((r) => r.category === 'black');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      await onUploadMascot(file);
    } catch (err) {
      setUploadError(String(err));
    }
    e.target.value = '';
  };

  return (
    <div className="pop-in grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Variable Duration & Rules Dark Card */}
      <div
        className="lg:col-span-5 rounded-[28px] p-6 text-white dark-bento-shadow space-y-3.5"
        style={{ backgroundColor: '#151D2E' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">{t.rulesHeading}</h2>
          <div className="inline-flex p-0.5 rounded-full bg-white/10">
            <button
              onClick={() => onUpdateSettings({ locale: 'zh-TW' })}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                locale === 'zh-TW' ? 'bg-[#2DD4BF] text-[#0F172A]' : 'text-slate-300'
              }`}
            >
              {t.langLabelZh}
            </button>
            <button
              onClick={() => onUpdateSettings({ locale: 'en' })}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                locale === 'en' ? 'bg-[#2DD4BF] text-[#0F172A]' : 'text-slate-300'
              }`}
            >
              {t.langLabelEn}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <ClockIcon className="w-4 h-4 text-[#2DD4BF]" />
              {t.dailyLimit}
            </span>
            <span className="text-xs font-extrabold text-[#2DD4BF] tabular-nums">
              {Math.round((sliderDraft.daily_limit_min / 60) * 10) / 10}h
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.dailyLimitHint}</div>
          <input
            type="range"
            min={30}
            max={720}
            step={30}
            value={sliderDraft.daily_limit_min}
            onChange={(e) => updateSlider('daily_limit_min', Number(e.target.value))}
            onPointerUp={(e) =>
              flushSlider('daily_limit_min', Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#2DD4BF] cursor-pointer"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <EyeIcon className="w-4 h-4 text-[#2DD4BF]" />
              {t.sessionDuration}
            </span>
            <span className="text-xs font-extrabold text-[#2DD4BF] tabular-nums">
              {sliderDraft.session_min}m
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.sessionDurationHint}</div>
          <input
            type="range"
            min={5}
            max={120}
            step={5}
            value={sliderDraft.session_min}
            onChange={(e) => updateSlider('session_min', Number(e.target.value))}
            onPointerUp={(e) =>
              flushSlider('session_min', Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#2DD4BF] cursor-pointer"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <ClockIcon className="w-4 h-4 text-[#5EEAD4]" />
              {t.restDuration}
            </span>
            <span className="text-xs font-extrabold text-[#5EEAD4] tabular-nums">
              {sliderDraft.rest_min}m
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.restDurationHint}</div>
          <input
            type="range"
            min={1}
            max={30}
            step={1}
            value={sliderDraft.rest_min}
            onChange={(e) => updateSlider('rest_min', Number(e.target.value))}
            onPointerUp={(e) =>
              flushSlider('rest_min', Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#5EEAD4] cursor-pointer"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <ClockIcon className="w-4 h-4 text-[#FB7185]" />
              {t.snoozeDuration}
            </span>
            <span className="text-xs font-extrabold text-[#FB7185] tabular-nums">
              {sliderDraft.snooze_min}m
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.snoozeDurationHint}</div>
          <input
            type="range"
            min={1}
            max={30}
            step={1}
            value={sliderDraft.snooze_min}
            onChange={(e) => updateSlider('snooze_min', Number(e.target.value))}
            onPointerUp={(e) =>
              flushSlider('snooze_min', Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#FB7185] cursor-pointer"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <PauseIcon className="w-4 h-4 text-[#8B8BFF]" />
              {t.idlePause}
            </span>
            <span className="text-xs font-extrabold text-[#8B8BFF] tabular-nums">
              {Math.round(sliderDraft.idle_threshold_sec / 60)}m
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.idlePauseHint}</div>
          <input
            type="range"
            min={60}
            max={900}
            step={60}
            value={sliderDraft.idle_threshold_sec}
            onChange={(e) => updateSlider('idle_threshold_sec', Number(e.target.value))}
            onPointerUp={(e) =>
              flushSlider('idle_threshold_sec', Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#8B8BFF] cursor-pointer"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1E293B] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-2">
              <MoonIcon className="w-4 h-4 text-[#8B8BFF]" />
              {t.reportTime}
            </span>
            <input
              type="time"
              value={settings.report_time}
              onChange={(e) => onUpdateSettings({ report_time: e.target.value })}
              className="px-3 py-1 rounded-full bg-white/10 text-xs font-extrabold text-white focus:outline-none tabular-nums"
            />
          </div>
          <div className="text-[11px] font-semibold text-slate-400">{t.reportTimeHint}</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            onClick={() => onUpdateSettings({ floating_enabled: !settings.floating_enabled })}
            className={`py-2.5 px-2.5 rounded-2xl text-[11px] font-extrabold cursor-pointer transition ${
              settings.floating_enabled ? 'bg-[#2DD4BF] text-[#0F172A]' : 'bg-[#1E293B] text-slate-300'
            }`}
          >
            {t.toggleFloating(settings.floating_enabled)}
          </button>

          <button
            onClick={() =>
              onUpdateSettings({
                blacklist_warning_enabled: !settings.blacklist_warning_enabled,
              })
            }
            className={`py-2.5 px-2.5 rounded-2xl text-[11px] font-extrabold cursor-pointer transition ${
              settings.blacklist_warning_enabled
                ? 'bg-[#FB7185] text-[#151D2E]'
                : 'bg-[#1E293B] text-slate-300'
            }`}
          >
            {t.toggleBlacklistWarn(settings.blacklist_warning_enabled)}
          </button>

          <button
            onClick={() =>
              onUpdateSettings({
                whitelist_counts_for_break: !settings.whitelist_counts_for_break,
              })
            }
            className={`py-2.5 px-2.5 rounded-2xl text-[11px] font-extrabold cursor-pointer transition ${
              settings.whitelist_counts_for_break
                ? 'bg-[#4C6BFF] text-white'
                : 'bg-[#1E293B] text-slate-300'
            }`}
          >
            {t.toggleWhiteBreak(settings.whitelist_counts_for_break)}
          </button>

          <button
            onClick={() =>
              onUpdateSettings({
                smart_flow_protection: !settings.smart_flow_protection,
              })
            }
            className={`py-2.5 px-2.5 rounded-2xl text-[11px] font-extrabold cursor-pointer transition ${
              settings.smart_flow_protection
                ? 'bg-[#2DD4BF] text-[#0F172A]'
                : 'bg-[#1E293B] text-slate-300'
            }`}
          >
            {t.toggleSmartFlow(settings.smart_flow_protection)}
          </button>
        </div>
        <div className="p-3 rounded-2xl bg-[#1E293B] space-y-2">
          <div className="text-[11px] font-extrabold text-slate-300">{t.floatingBehaviorLabel}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'passthrough', label: t.floatingPassthrough },
                { id: 'dodge', label: t.floatingDodge },
                { id: 'fixed', label: t.floatingFixed },
              ] as const
            ).map((opt) => {
              const active = (settings.floating_behavior ?? 'passthrough') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!settings.floating_enabled}
                  onClick={() => onUpdateSettings({ floating_behavior: opt.id })}
                  className={`py-2 px-2 rounded-xl text-[11px] font-extrabold cursor-pointer transition disabled:opacity-40 ${
                    active ? 'bg-[#3B5BFF] text-white' : 'bg-white/10 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="text-[10px] font-semibold text-slate-400 leading-relaxed">
            {t.floatingBehaviorHint}
          </div>
        </div>
        <p className="text-[11px] font-semibold text-slate-400 leading-relaxed px-1">
          {t.rulesTogglesHint}
        </p>
      </div>

      {/* Right: Whitelist/Blacklist + Mascot Customizer */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        <div className="rounded-[28px] p-6 bg-white bento-shadow border border-slate-100 space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF]" />
                <span className="text-xs font-extrabold text-[#151D2E]">{t.whitelist}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {onExportRules && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const jsonText = await onExportRules();
                        const blob = new Blob([jsonText], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'cloudtime-rules.json';
                        a.click();
                        URL.revokeObjectURL(url);
                        setStatusNotice(t.rulesExportedNotice);
                      } catch (err) {
                        setStatusNotice(String(err));
                      }
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F3F6FB] text-slate-600 hover:bg-slate-200 cursor-pointer"
                  >
                    {t.exportRulesBtn}
                  </button>
                )}
                {onImportRules && (
                  <>
                    <input
                      ref={rulesFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const raw = await file.text();
                          const res = await onImportRules(raw);
                          setStatusNotice(t.rulesImportedNotice(res.imported, res.skipped));
                        } catch (err) {
                          setStatusNotice(String(err));
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => rulesFileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EEF2FF] text-[#3730A3] hover:opacity-80 cursor-pointer"
                    >
                      {t.importRulesBtn}
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {whiteRules.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold bg-[#D1FAE5] text-[#065F46]"
                >
                  <span className="opacity-60">{r.match_type}</span>
                  <span>{r.pattern}</span>
                  <button
                    onClick={() => onDeleteRule(r.id)}
                    className="hover:opacity-60 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 mt-2.5">
              <select
                value={whiteType}
                onChange={(e) => setWhiteType(e.target.value as 'exe' | 'title')}
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#F3F6FB] border border-slate-200"
              >
                <option value="exe">{t.matchExe}</option>
                <option value="title">{t.matchTitle}</option>
              </select>
              <input
                type="text"
                value={whiteInput}
                onChange={(e) => setWhiteInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter' && whiteInput.trim()) {
                    onAddRule(whiteInput.trim(), whiteType, 'white');
                    setWhiteInput('');
                  }
                }}
                placeholder={t.addRulePlaceholder}
                className="flex-1 px-3.5 py-1.5 rounded-full text-xs bg-[#F3F6FB] border border-slate-200 focus:outline-none focus:border-[#2DD4BF]"
              />
              <button
                onClick={() => {
                  if (!whiteInput.trim()) return;
                  onAddRule(whiteInput.trim(), whiteType, 'white');
                  setWhiteInput('');
                }}
                className="px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#2DD4BF] text-[#0F172A] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
              <span className="text-xs font-extrabold text-[#151D2E]">{t.blacklist}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {blackRules.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold bg-[#FFE4E6] text-[#9F1239]"
                >
                  <span className="opacity-60">{r.match_type}</span>
                  <span>{r.pattern}</span>
                  <button
                    onClick={() => onDeleteRule(r.id)}
                    className="hover:opacity-60 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 mt-2.5">
              <select
                value={blackType}
                onChange={(e) => setBlackType(e.target.value as 'exe' | 'title')}
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#F3F6FB] border border-slate-200"
              >
                <option value="title">{t.matchTitle}</option>
                <option value="exe">{t.matchExe}</option>
              </select>
              <input
                type="text"
                value={blackInput}
                onChange={(e) => setBlackInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter' && blackInput.trim()) {
                    onAddRule(blackInput.trim(), blackType, 'black');
                    setBlackInput('');
                  }
                }}
                placeholder={t.addRulePlaceholder}
                className="flex-1 px-3.5 py-1.5 rounded-full text-xs bg-[#F3F6FB] border border-slate-200 focus:outline-none focus:border-[#FB7185]"
              />
              <button
                onClick={() => {
                  if (!blackInput.trim()) return;
                  onAddRule(blackInput.trim(), blackType, 'black');
                  setBlackInput('');
                }}
                className="px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#FB7185] text-white cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#151D2E]">
                  {t.privacyRedactCount(settings.redact_keywords.length)}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  {t.privacyRedactHint}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {settings.redact_keywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F3F6FB] text-slate-600"
                  >
                    <span>{kw}</span>
                    <button
                      onClick={() => handleRemoveRedact(kw)}
                      aria-label={`remove-${kw}`}
                      className="hover:text-[#E11D48] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={redactInput}
                  onChange={(e) => setRedactInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    if (e.key === 'Enter' && redactInput.trim()) {
                      e.preventDefault();
                      handleAddRedact();
                    }
                  }}
                  placeholder={t.redactPlaceholder}
                  className="flex-1 px-3.5 py-1.5 rounded-full text-xs bg-[#F3F6FB] border border-slate-200 focus:outline-none focus:border-[#4C6BFF]"
                />
                <button
                  onClick={handleAddRedact}
                  className="px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#151D2E] text-white cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={onReplayOnboarding}
                className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#EEF2FF] text-[#3730A3] hover:opacity-80 cursor-pointer"
              >
                {t.replayOnboarding}
              </button>
              <button
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true);
                    return;
                  }
                  setConfirmClear(false);
                  onClearHistory();
                }}
                onBlur={() => setConfirmClear(false)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer flex items-center gap-1.5 transition ${
                  confirmClear
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-rose-50 text-[#E11D48] hover:bg-rose-100'
                }`}
              >
                <TrashIcon className="w-3.5 h-3.5" />
                {confirmClear ? t.clearHistoryConfirm : t.clearHistory}
              </button>
            </div>
          </div>
        </div>

        {/* Mascot Customizer Gradient Card */}
        <div
          className="rounded-[28px] p-6 text-white dark-bento-shadow flex flex-col sm:flex-row items-center gap-5"
          style={{ background: 'linear-gradient(135deg, #6E82FF 0%, #3B5BFF 100%)' }}
        >
          <div className="w-24 h-24 rounded-full bg-white/15 flex items-center justify-center p-2 shrink-0">
            <MascotCloud
              mood={previewMood}
              customImageUrl={settings.custom_mascot_data_url}
              className="w-20 h-20"
            />
          </div>
          <div className="flex-1 w-full space-y-3">
            <input
              type="text"
              value={dialogueDraft}
              onChange={(e) => setDialogueDraft(e.target.value)}
              onBlur={commitDialogue}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitDialogue();
                }
              }}
              maxLength={120}
              className="w-full px-4 py-2.5 rounded-2xl text-sm font-extrabold text-[#151D2E] bg-white shadow-sm focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              {(['normal', 'happy', 'angry'] as MascotMood[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setPreviewMood(m)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                    previewMood === m ? 'bg-white text-[#151D2E]' : 'bg-white/20 text-white'
                  }`}
                >
                  {m === 'normal' ? '| |' : m === 'happy' ? '^ ^' : '！'}
                </button>
              ))}

              <label className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white/20 hover:bg-white/30 text-white cursor-pointer flex items-center gap-1.5">
                <UploadIcon className="w-3.5 h-3.5" />
                {t.uploadImageBtn}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {settings.custom_mascot_data_url && (
                <button
                  onClick={onClearMascot}
                  className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-rose-500/80 text-white cursor-pointer"
                >
                  {t.restoreDefaultBtn}
                </button>
              )}
            </div>
            {uploadError && <p className="text-xs font-bold text-rose-200">{uploadError}</p>}
          </div>
        </div>

        {/* Store Compliance: Autostart, Export & Privacy Notice */}
        <div className="rounded-[28px] p-5 bg-white bento-shadow border border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B5BFF]" />
              <span className="text-xs font-extrabold text-[#151D2E]">
                CloudTime v{runtimeInfo?.version ?? '0.2.0'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#F3F6FB] text-slate-500">
                {runtimeInfo?.is_msix ? t.msixStoreBadge : t.desktopBadge}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={async () => {
                  try {
                    await onToggleAutostart(!(runtimeInfo?.autostart_enabled ?? false));
                    setStatusNotice(
                      !(runtimeInfo?.autostart_enabled ?? false)
                        ? t.autostartOnNotice
                        : t.autostartOffNotice,
                    );
                  } catch (err) {
                    setStatusNotice(String(err));
                  }
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition ${
                  runtimeInfo?.autostart_enabled
                    ? 'bg-[#2DD4BF] text-[#0F172A]'
                    : 'bg-[#F3F6FB] text-slate-600'
                }`}
              >
                {runtimeInfo?.is_msix
                  ? t.msixStartupBtn
                  : t.autostartBtn(runtimeInfo?.autostart_enabled ?? false)}
              </button>

              <button
                onClick={async () => {
                  try {
                    const out = await onExportData();
                    setStatusNotice(t.exportedNotice(out));
                  } catch (err) {
                    setStatusNotice(String(err));
                  }
                }}
                className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#151D2E] text-white cursor-pointer hover:opacity-90"
              >
                {t.exportJsonBtn}
              </button>

              <button
                onClick={() => setShowPrivacyModal(true)}
                className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#EEF2FF] text-[#3730A3] cursor-pointer hover:opacity-80"
              >
                {t.privacyLicenseBtn}
              </button>
            </div>
          </div>

          {statusNotice && (
            <div className="px-3.5 py-2 rounded-2xl bg-[#F3F6FB] text-xs font-bold text-slate-600 break-all">
              {statusNotice}
            </div>
          )}
        </div>
      </div>

      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
        >
          <div
            className="w-full max-w-lg rounded-[28px] p-6 space-y-4 shadow-2xl pop-in"
            style={{ backgroundColor: '#F3F6FB', color: '#151D2E' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">{t.privacyModalTitle}</h3>
              <button
                onClick={() => setShowPrivacyModal(false)}
                className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#151D2E] text-white cursor-pointer"
              >
                {t.closeBtn}
              </button>
            </div>
            <div className="rounded-2xl p-4 bg-white text-xs font-bold text-slate-600 space-y-2 leading-relaxed">
              {t.privacyLines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
