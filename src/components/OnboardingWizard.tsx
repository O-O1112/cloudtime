import React, { useEffect, useRef, useState } from 'react';
import { MascotCloud } from './MascotCloud';
import {
  ClockIcon,
  EyeIcon,
  MoonIcon,
  ShieldAlertIcon,
  SparkIcon,
  UploadIcon,
} from './icons/GeometricIcons';
import { getTranslations } from '../i18n/translations';
import type { AppCategory, AppSettings, RuleItem, SettingsPatch } from '../types/models';

interface OnboardingWizardProps {
  settings: AppSettings;
  rules: RuleItem[];
  onUpdateSettings: (patch: SettingsPatch) => Promise<void>;
  onAddRule: (pattern: string, matchType: 'exe' | 'title', category: AppCategory) => Promise<void>;
  onDeleteRule: (id: number) => Promise<void>;
  onUploadMascot: (file: File) => Promise<void>;
  onFinish: () => Promise<void>;
}

const PRESET_WHITE: Array<{ label: string; pattern: string; matchType: 'exe' | 'title' }> = [
  { label: 'VS Code', pattern: 'Code.exe', matchType: 'exe' },
  { label: 'Figma', pattern: 'Figma.exe', matchType: 'exe' },
  { label: 'Notion', pattern: 'Notion.exe', matchType: 'exe' },
  { label: 'GitHub', pattern: 'GitHub', matchType: 'title' },
  { label: 'Obsidian', pattern: 'Obsidian.exe', matchType: 'exe' },
];

const PRESET_BLACK: Array<{ label: string; pattern: string; matchType: 'exe' | 'title' }> = [
  { label: 'YouTube', pattern: 'YouTube', matchType: 'title' },
  { label: 'Roblox', pattern: 'Roblox', matchType: 'title' },
  { label: 'Steam', pattern: 'steam.exe', matchType: 'exe' },
  { label: 'Twitch', pattern: 'Twitch', matchType: 'title' },
  { label: 'Discord', pattern: 'Discord.exe', matchType: 'exe' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  settings,
  rules,
  onUpdateSettings,
  onAddRule,
  onDeleteRule,
  onUploadMascot,
  onFinish,
}) => {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const [closing, setClosing] = useState(false);
  const [customBlack, setCustomBlack] = useState('');
  const [customWhite, setCustomWhite] = useState('');
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [dialogueDraft, setDialogueDraft] = useState(settings.custom_dialogue);
  const [sliderDraft, setSliderDraft] = useState({
    daily_limit_min: settings.daily_limit_min,
    session_min: settings.session_min,
    rest_min: settings.rest_min,
  });
  const sliderTimerRef = useRef<number | null>(null);
  const t = getTranslations(settings.locale);
  const curLocale = settings.locale === 'en' ? 'en' : 'zh-TW';

  useEffect(() => {
    setDialogueDraft(settings.custom_dialogue);
  }, [settings.custom_dialogue]);

  useEffect(() => {
    setSliderDraft({
      daily_limit_min: settings.daily_limit_min,
      session_min: settings.session_min,
      rest_min: settings.rest_min,
    });
  }, [settings.daily_limit_min, settings.session_min, settings.rest_min]);

  useEffect(() => {
    return () => {
      if (sliderTimerRef.current) window.clearTimeout(sliderTimerRef.current);
    };
  }, []);

  const updateSlider = (
    key: 'daily_limit_min' | 'session_min' | 'rest_min',
    value: number,
  ) => {
    setSliderDraft((prev) => ({ ...prev, [key]: value }));
    if (sliderTimerRef.current) window.clearTimeout(sliderTimerRef.current);
    sliderTimerRef.current = window.setTimeout(() => {
      onUpdateSettings({ [key]: value });
    }, 200);
  };

  const flushSlider = (
    key: 'daily_limit_min' | 'session_min' | 'rest_min',
    value: number,
  ) => {
    if (sliderTimerRef.current) {
      window.clearTimeout(sliderTimerRef.current);
      sliderTimerRef.current = null;
    }
    onUpdateSettings({ [key]: value });
  };

  const commitDialogue = async () => {
    const clean = dialogueDraft.trim();
    if (!clean) {
      setDialogueDraft(settings.custom_dialogue);
      return;
    }
    if (clean !== settings.custom_dialogue) {
      await onUpdateSettings({ custom_dialogue: clean });
    }
  };

  const goStep = (nextStep: number) => {
    setDir(nextStep >= step ? 'next' : 'prev');
    setStep(nextStep);
  };

  const handleComplete = async () => {
    if (closing) return;
    setClosing(true);
    await commitDialogue();
    setTimeout(async () => {
      await onFinish();
    }, 240);
  };

  const findRule = (pattern: string, category: AppCategory) =>
    rules.find(
      (r) => r.pattern.toLowerCase() === pattern.toLowerCase() && r.category === category,
    );

  const togglePreset = async (
    pattern: string,
    matchType: 'exe' | 'title',
    category: AppCategory,
  ) => {
    const existing = findRule(pattern, category);
    if (existing) {
      await onDeleteRule(existing.id);
    } else {
      await onAddRule(pattern, matchType, category);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploadErr(null);
    try {
      await onUploadMascot(f);
    } catch (err) {
      setUploadErr(String(err));
    }
    e.target.value = '';
  };

  const sessionRatio = Math.min(1, sliderDraft.session_min / 120);
  const restRatio = Math.min(1, sliderDraft.rest_min / 30);
  const animClass = dir === 'next' ? 'step-enter-next' : 'step-enter-prev';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 transition-all duration-300 ${
        closing ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.86)', backdropFilter: 'blur(12px)' }}
    >
      {/* Decorative Geometric Floating Shapes */}
      <div className="absolute top-10 left-12 w-28 h-28 rounded-[28px] bg-[#4C6BFF]/25 pointer-events-none aura-pulse" />
      <div className="absolute bottom-12 right-14 w-32 h-32 rounded-[32px] bg-[#2DD4BF]/20 pointer-events-none aura-pulse" />

      <div
        className="relative w-full max-w-2xl rounded-[36px] overflow-hidden shadow-2xl border border-white/10 pop-in"
        style={{ backgroundColor: '#F3F6FB', color: '#151D2E' }}
      >
        {/* Top Progress Header */}
        <div className="px-7 pt-6 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MascotCloud
              mood={step === 3 ? 'happy' : 'normal'}
              customImageUrl={settings.custom_mascot_data_url}
              className="w-9 h-9"
              animate={false}
            />
            <span className="text-sm font-extrabold tracking-tight">CloudTime</span>
          </div>

          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                onClick={() => goStep(idx)}
                aria-label={t.stepAria(idx + 1)}
                className="h-2 rounded-full transition-all duration-300 cursor-pointer"
                style={{
                  width: step === idx ? '28px' : '10px',
                  backgroundColor:
                    step === idx ? '#3B5BFF' : idx < step ? '#2DD4BF' : '#CBD5E1',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 rounded-full bg-white shadow-sm border border-slate-200">
              <button
                onClick={() => onUpdateSettings({ locale: 'zh-TW' })}
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                  curLocale === 'zh-TW' ? 'bg-[#151D2E] text-white' : 'text-slate-400'
                }`}
              >
                {t.langLabelZh}
              </button>
              <button
                onClick={() => onUpdateSettings({ locale: 'en' })}
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                  curLocale === 'en' ? 'bg-[#151D2E] text-white' : 'text-slate-400'
                }`}
              >
                {t.langLabelEn}
              </button>
            </div>
            <button
              onClick={handleComplete}
              className="text-xs font-extrabold text-slate-400 hover:text-[#151D2E] transition cursor-pointer"
            >
              {t.skipBtn}
            </button>
          </div>
        </div>

        {/* Step Body */}
        <div key={step} className={`px-7 pb-6 min-h-[360px] flex flex-col justify-between ${animClass}`}>
          {step === 0 && (
            <div className="flex flex-col items-center text-center py-4 space-y-6">
              <div className="relative flex items-center justify-center">
                <div
                  className="absolute w-36 h-36 rounded-full blur-2xl aura-pulse pointer-events-none"
                  style={{ background: 'linear-gradient(135deg, #A79BFF, #2DD4BF)' }}
                />
                <MascotCloud
                  mood="happy"
                  customImageUrl={settings.custom_mascot_data_url}
                  className="relative w-36 h-36"
                />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-2xl font-extrabold text-[#151D2E]">{t.welcomeTitle}</h2>
                <p className="text-xs font-bold text-slate-500">{t.welcomeSub}</p>
              </div>

              <div className="grid grid-cols-3 gap-3 w-full">
                <div className="rounded-[24px] p-4 bg-[#151D2E] text-white dark-bento-shadow flex flex-col items-center gap-2 transition-transform hover:-translate-y-0.5">
                  <EyeIcon className="w-5 h-5 text-[#2DD4BF]" />
                  <span className="text-xs font-extrabold">{t.pillarStats}</span>
                </div>
                <div
                  className="rounded-[24px] p-4 text-white dark-bento-shadow flex flex-col items-center gap-2 transition-transform hover:-translate-y-0.5"
                  style={{ background: 'linear-gradient(135deg, #6E82FF, #3B5BFF)' }}
                >
                  <ShieldAlertIcon className="w-5 h-5 text-white" />
                  <span className="text-xs font-extrabold">{t.pillarGuard}</span>
                </div>
                <div className="rounded-[24px] p-4 bg-white bento-shadow flex flex-col items-center gap-2 transition-transform hover:-translate-y-0.5">
                  <SparkIcon className="w-5 h-5 text-[#FB7185]" />
                  <span className="text-xs font-extrabold text-[#151D2E]">{t.pillarReport}</span>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-2 items-stretch">
              <div
                className="md:col-span-7 rounded-[28px] p-5 text-white dark-bento-shadow space-y-3.5"
                style={{ backgroundColor: '#151D2E' }}
              >
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <ClockIcon className="w-4 h-4 text-[#2DD4BF]" />
                      {t.dailyLimit}
                    </span>
                    <span className="text-[#2DD4BF] tabular-nums">
                      {Math.round((sliderDraft.daily_limit_min / 60) * 10) / 10}h
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={720}
                    step={30}
                    value={sliderDraft.daily_limit_min}
                    onChange={(e) =>
                      updateSlider('daily_limit_min', Number(e.target.value))
                    }
                    onPointerUp={(e) =>
                      flushSlider('daily_limit_min', Number((e.target as HTMLInputElement).value))
                    }
                    className="w-full accent-[#2DD4BF] cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <EyeIcon className="w-4 h-4 text-[#2DD4BF]" />
                      {t.sessionDuration}
                    </span>
                    <span className="text-[#2DD4BF] tabular-nums">{sliderDraft.session_min}m</span>
                  </div>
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

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <ClockIcon className="w-4 h-4 text-[#5EEAD4]" />
                      {t.restDuration}
                    </span>
                    <span className="text-[#5EEAD4] tabular-nums">{sliderDraft.rest_min}m</span>
                  </div>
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

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-extrabold flex items-center gap-1.5">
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
              </div>

              <div className="md:col-span-5 rounded-[28px] p-5 bg-white bento-shadow flex flex-col items-center justify-center gap-4">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="48" fill="none" stroke="#E2E8F0" strokeWidth="10" />
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      fill="none"
                      stroke="#3B5BFF"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray="301.6"
                      strokeDashoffset={301.6 * (1 - sessionRatio)}
                      className="transition-all duration-300"
                    />
                    <circle cx="60" cy="60" r="34" fill="none" stroke="#E2E8F0" strokeWidth="8" />
                    <circle
                      cx="60"
                      cy="60"
                      r="34"
                      fill="none"
                      stroke="#2DD4BF"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="213.6"
                      strokeDashoffset={213.6 * (1 - restRatio)}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <div className="text-lg font-extrabold text-[#151D2E] tabular-nums">
                      {sliderDraft.session_min}m
                    </div>
                    <div className="text-xs font-extrabold text-[#0D9488] tabular-nums">
                      {t.restShort(sliderDraft.rest_min)}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-400">{t.rhythmPreview}</span>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 py-2">
              <div className="rounded-[24px] p-5 bg-white bento-shadow space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF]" />
                  <span className="text-xs font-extrabold">{t.whiteFocusTitle}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_WHITE.map((p) => {
                    const active = Boolean(findRule(p.pattern, 'white'));
                    return (
                      <button
                        key={p.pattern}
                        onClick={() => togglePreset(p.pattern, p.matchType, 'white')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all duration-200 cursor-pointer active:scale-95 ${
                          active
                            ? 'bg-[#2DD4BF] text-[#0F172A] shadow-sm scale-100'
                            : 'bg-[#F3F6FB] text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customWhite}
                    onChange={(e) => setCustomWhite(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === 'Enter' && customWhite.trim()) {
                        onAddRule(customWhite.trim(), 'title', 'white');
                        setCustomWhite('');
                      }
                    }}
                    placeholder={t.whiteCustomPlaceholder}
                    className="flex-1 px-3.5 py-1.5 rounded-full text-xs bg-[#F3F6FB] focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!customWhite.trim()) return;
                      onAddRule(customWhite.trim(), 'title', 'white');
                      setCustomWhite('');
                    }}
                    className="px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#151D2E] text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="rounded-[24px] p-5 bg-white bento-shadow space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
                  <span className="text-xs font-extrabold">{t.blackWarnTitle}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_BLACK.map((p) => {
                    const active = Boolean(findRule(p.pattern, 'black'));
                    return (
                      <button
                        key={p.pattern}
                        onClick={() => togglePreset(p.pattern, p.matchType, 'black')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all duration-200 cursor-pointer active:scale-95 ${
                          active
                            ? 'bg-[#FB7185] text-white shadow-sm'
                            : 'bg-[#F3F6FB] text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customBlack}
                    onChange={(e) => setCustomBlack(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === 'Enter' && customBlack.trim()) {
                        onAddRule(customBlack.trim(), 'title', 'black');
                        setCustomBlack('');
                      }
                    }}
                    placeholder={t.blackCustomPlaceholder}
                    className="flex-1 px-3.5 py-1.5 rounded-full text-xs bg-[#F3F6FB] focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!customBlack.trim()) return;
                      onAddRule(customBlack.trim(), 'title', 'black');
                      setCustomBlack('');
                    }}
                    className="px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#FB7185] text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 py-2">
              <div
                className="rounded-[28px] p-5 text-white dark-bento-shadow flex items-center gap-4"
                style={{ background: 'linear-gradient(135deg, #6E82FF 0%, #3B5BFF 100%)' }}
              >
                <div className="w-20 h-20 rounded-full bg-white/15 flex items-center justify-center p-1.5 shrink-0">
                  <MascotCloud
                    mood="alert"
                    customImageUrl={settings.custom_mascot_data_url}
                    className="w-18 h-18"
                  />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="text-xs font-extrabold text-white/85">{t.dialogueLabel}</div>
                  <input
                    type="text"
                    value={dialogueDraft}
                    maxLength={120}
                    onChange={(e) => setDialogueDraft(e.target.value)}
                    onBlur={() => {
                      commitDialogue();
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitDialogue();
                      }
                    }}
                    className="w-full px-4 py-2 rounded-2xl text-sm font-extrabold text-[#151D2E] bg-white focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold bg-white/20 hover:bg-white/30 cursor-pointer">
                    <UploadIcon className="w-3.5 h-3.5" />
                    {t.uploadOptionalMascot}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFile}
                      className="hidden"
                    />
                  </label>
                  {uploadErr && <div className="text-xs text-rose-200">{uploadErr}</div>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() =>
                    onUpdateSettings({ floating_enabled: !settings.floating_enabled })
                  }
                  className={`rounded-[22px] p-4 text-left transition-all cursor-pointer bento-shadow ${
                    settings.floating_enabled
                      ? 'bg-[#151D2E] text-white'
                      : 'bg-white text-slate-500'
                  }`}
                >
                  <div className="text-xs font-extrabold text-[#2DD4BF]">
                    {settings.floating_enabled ? t.statusOn : t.statusOff}
                  </div>
                  <div className="text-sm font-extrabold mt-1">{t.floatingMascotLabel}</div>
                </button>

                <button
                  onClick={() =>
                    onUpdateSettings({
                      blacklist_warning_enabled: !settings.blacklist_warning_enabled,
                    })
                  }
                  className={`rounded-[22px] p-4 text-left transition-all cursor-pointer bento-shadow ${
                    settings.blacklist_warning_enabled
                      ? 'bg-[#151D2E] text-white'
                      : 'bg-white text-slate-500'
                  }`}
                >
                  <div className="text-xs font-extrabold text-[#FB7185]">
                    {settings.blacklist_warning_enabled ? t.statusOn : t.statusOff}
                  </div>
                  <div className="text-sm font-extrabold mt-1">{t.blacklistFullscreenLabel}</div>
                </button>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between pt-4">
            <button
              onClick={() => goStep(Math.max(0, step - 1))}
              disabled={step === 0}
              className={`px-5 py-2.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                step === 0
                  ? 'opacity-0 pointer-events-none'
                  : 'bg-white bento-shadow text-[#151D2E] hover:bg-slate-100'
              }`}
            >
              {t.prevStep}
            </button>

            {step < 3 ? (
              <button
                onClick={() => goStep(step + 1)}
                className="px-7 py-2.5 rounded-full text-xs font-extrabold text-white shadow-md transition-transform active:scale-95 cursor-pointer"
                style={{ backgroundColor: '#151D2E' }}
              >
                {t.nextStep}
              </button>
            ) : (
              <button
                onClick={handleComplete}
                className="px-7 py-2.5 rounded-full text-xs font-extrabold text-[#0F172A] shadow-md transition-transform active:scale-95 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #5EEAD4, #2DD4BF)' }}
              >
                {t.finishOnboarding}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
