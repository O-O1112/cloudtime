import React, { useCallback, useEffect, useState } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { MascotCloud } from './components/MascotCloud';
import { OnboardingWizard } from './components/OnboardingWizard';
import { getTranslations, I18nProvider } from './i18n/translations';
import { isTauriRuntime, tauriApi } from './services/tauriApi';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BlacklistWarningPage } from './pages/BlacklistWarningPage';
import { EveningReportPage } from './pages/EveningReportPage';
import { FloatingMascotPage } from './pages/FloatingMascotPage';
import { FullscreenAlertPage } from './pages/FullscreenAlertPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrayPopoverPage } from './pages/TrayPopoverPage';
import type {
  AppCategory,
  AppSettings,
  DeepAnalytics,
  EveningReport,
  LiveState,
  OverviewStats,
  RuleItem,
  RuntimeInfo,
  SettingsPatch,
  SmartInsights,
  TodoItem,
} from './types/models';

type MainTab = 'overview' | 'analytics' | 'settings' | 'report';

function getWindowViewMode(): { view: string; isPrimary: boolean } {
  const params = new URLSearchParams(window.location.search);
  const queryView = params.get('view');
  if (isTauriRuntime()) {
    try {
      const label = getCurrentWebviewWindow().label;
      if (label === 'tray-popover') return { view: 'tray', isPrimary: true };
      if (label === 'floating-mascot') return { view: 'floating', isPrimary: true };
      if (label.startsWith('blacklist-warn-')) {
        return { view: 'blacklist-warning', isPrimary: label === 'blacklist-warn-0' || params.get('primary') !== '0' };
      }
      if (label === 'evening-report') return { view: 'report', isPrimary: true };
      if (label.startsWith('alert-')) {
        return { view: 'alert', isPrimary: label === 'alert-0' || params.get('primary') !== '0' };
      }
      if (label === 'main') return { view: 'main', isPrimary: true };
    } catch {
      // fallback to query params
    }
  }
  return {
    view: queryView ?? 'main',
    isPrimary: params.get('primary') !== '0',
  };
}

function getInitialTab(): MainTab {
  const raw = new URLSearchParams(window.location.search).get('tab');
  if (raw === 'overview' || raw === 'analytics' || raw === 'settings' || raw === 'report') {
    return raw;
  }
  return 'overview';
}

export const App: React.FC = () => {
  const { view, isPrimary } = getWindowViewMode();
  const [tab, setTab] = useState<MainTab>(getInitialTab);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [reportDate, setReportDate] = useState<string>('');

  const [live, setLive] = useState<LiveState>({
    mode: 'tracking',
    active_app: 'CloudTime',
    active_title: '',
    active_category: 'white',
    session_elapsed_sec: 0,
    session_limit_sec: 2700,
    rest_remaining_sec: 0,
    pause_remaining_sec: 0,
    daily_used_sec: 0,
    daily_limit_sec: 21600,
    blacklist_used_sec: 0,
    today_violations: 0,
    mascot_mood: 'normal',
    custom_dialogue: '時間到囉！起來喝水吧～',
    smart_grace_active: false,
    smart_grace_reason: '',
    smart_grace_count: 0,
  });
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [analytics, setAnalytics] = useState<DeepAnalytics | null>(null);
  const [smartInsights, setSmartInsights] = useState<SmartInsights | null>(null);
  const [report, setReport] = useState<EveningReport | null>(null);
  const [rules, setRules] = useState<RuleItem[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [runtimeInfo, setRuntimeInfo] = useState<RuntimeInfo | null>(null);

  useEffect(() => {
    if (view === 'floating' || view === 'tray') {
      document.body.classList.add('transparent-view');
    } else {
      document.body.classList.remove('transparent-view');
    }
  }, [view]);

  const refreshData = useCallback(async () => {
    try {
      const [liveRes, settingsRes, todosRes] = await Promise.allSettled([
        tauriApi.getLiveState(),
        tauriApi.getSettings(),
        tauriApi.listTodos(true),
      ]);
      if (liveRes.status === 'fulfilled') setLive(liveRes.value);
      if (settingsRes.status === 'fulfilled') setSettings(settingsRes.value);
      if (todosRes.status === 'fulfilled') setTodos(todosRes.value);

      if (view === 'main' || view === 'tray') {
        tauriApi.getOverviewStats().then(setStats).catch(() => {});
      }
      if (view === 'main') {
        const [rulesRes, analyticsRes, reportRes, runtimeRes, smartRes] = await Promise.allSettled([
          tauriApi.listRules(),
          tauriApi.getDeepAnalytics(rangeDays),
          tauriApi.getEveningReport(reportDate || undefined),
          tauriApi.getRuntimeInfo(),
          tauriApi.getSmartInsights(rangeDays),
        ]);
        if (rulesRes.status === 'fulfilled') setRules(rulesRes.value);
        if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value);
        if (reportRes.status === 'fulfilled') setReport(reportRes.value);
        if (runtimeRes.status === 'fulfilled') setRuntimeInfo(runtimeRes.value);
        if (smartRes.status === 'fulfilled') setSmartInsights(smartRes.value);
      }
      if (view === 'report') {
        tauriApi.getEveningReport(reportDate || undefined).then(setReport).catch(() => {});
      }
    } catch {
      // keep existing UI state resilient
    }
  }, [view, rangeDays, reportDate]);

  useEffect(() => {
    refreshData();
    const timer = window.setInterval(() => {
      if (view === 'main') {
        tauriApi.getOverviewStats().then(setStats).catch(() => {});
        tauriApi.getEveningReport(reportDate || undefined).then(setReport).catch(() => {});
      }
    }, 10000);

    let unlistenTick: (() => void) | undefined;
    let unlistenTodos: (() => void) | undefined;
    let unlistenViolations: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
    let unlistenNav: (() => void) | undefined;

    tauriApi.onTick(setLive).then((fn) => (unlistenTick = fn));
    tauriApi
      .onTodosUpdated(() => tauriApi.listTodos(true).then(setTodos).catch(() => {}))
      .then((fn) => (unlistenTodos = fn));
    tauriApi
      .onViolationsUpdated(() => {
        if (view === 'main') {
          tauriApi.getOverviewStats().then(setStats).catch(() => {});
          tauriApi.getDeepAnalytics(rangeDays).then(setAnalytics).catch(() => {});
          tauriApi.getEveningReport().then(setReport).catch(() => {});
        } else if (view === 'tray') {
          tauriApi.getOverviewStats().then(setStats).catch(() => {});
        } else if (view === 'report') {
          tauriApi.getEveningReport().then(setReport).catch(() => {});
        }
      })
      .then((fn) => (unlistenViolations = fn));
    tauriApi.onSettingsUpdated(setSettings).then((fn) => (unlistenSettings = fn));
    tauriApi
      .onNavigate((target) => {
        if (target === 'overview' || target === 'analytics' || target === 'settings' || target === 'report') {
          setTab(target);
        }
      })
      .then((fn) => (unlistenNav = fn));

    return () => {
      window.clearInterval(timer);
      unlistenTick?.();
      unlistenTodos?.();
      unlistenViolations?.();
      unlistenSettings?.();
      unlistenNav?.();
    };
  }, [refreshData, view]);

  useEffect(() => {
    if (view === 'main') {
      tauriApi.getDeepAnalytics(rangeDays).then(setAnalytics).catch(() => {});
    }
  }, [rangeDays, view]);

  const handleUpdateSettings = async (patch: SettingsPatch) => {
    const updated = await tauriApi.updateSettings(patch);
    setSettings(updated);
    setLive(await tauriApi.getLiveState());
  };

  const handleUploadMascot = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('圖片不可超過 5 MB');
    }
    const buf = await file.arrayBuffer();
    const updated = await tauriApi.uploadCustomMascot(Array.from(new Uint8Array(buf)));
    setSettings(updated);
  };

  const handleClearMascot = async () => {
    setSettings(await tauriApi.clearCustomMascot());
  };

  const handleAddRule = async (
    pattern: string,
    matchType: 'exe' | 'title',
    category: AppCategory,
  ) => {
    await tauriApi.addRule(pattern, matchType, category);
    setRules(await tauriApi.listRules());
    if (view === 'main') {
      tauriApi.getOverviewStats().then(setStats).catch(() => {});
      tauriApi.getSmartInsights(rangeDays).then(setSmartInsights).catch(() => {});
    }
  };

  const handleDeleteRule = async (id: number) => {
    await tauriApi.deleteRule(id);
    setRules(await tauriApi.listRules());
    if (view === 'main') {
      tauriApi.getOverviewStats().then(setStats).catch(() => {});
      tauriApi.getSmartInsights(rangeDays).then(setSmartInsights).catch(() => {});
    }
  };

  const handleAddTodo = async (content: string, source: 'lock_screen' | 'manual') => {
    await tauriApi.addTodo(content, source);
    setTodos(await tauriApi.listTodos(true));
  };

  const handleToggleTodo = async (id: number) => {
    await tauriApi.toggleTodo(id);
    setTodos(await tauriApi.listTodos(true));
  };

  const handleDeleteTodo = async (id: number) => {
    await tauriApi.deleteTodo(id);
    setTodos(await tauriApi.listTodos(true));
  };

  const handleDismissAlert = useCallback(
    async (method: 'button' | 'esc') => {
      await tauriApi.dismissAlert(method);
      await refreshData();
    },
    [refreshData],
  );

  const handleDismissBlacklistWarning = useCallback(async (method: 'button' | 'esc') => {
    await tauriApi.dismissBlacklistWarning(method);
  }, []);

  const handleStartRest = useCallback(async (restMin?: number) => {
    setLive(await tauriApi.startRest(restMin));
  }, []);

  const locale = settings?.locale === 'en' ? 'en' : 'zh-TW';
  const t = getTranslations(locale);

  const renderContent = () => {
    if (view === 'floating') {
      return (
        <FloatingMascotPage
          live={live}
          settings={settings}
          onOpenDashboard={() => tauriApi.openMainTab('overview')}
        />
      );
    }

    if (view === 'tray') {
      return (
        <div className="p-2 bg-transparent">
          <TrayPopoverPage
            live={live}
            settings={settings}
            focusPct={stats?.focus_quality_pct ?? 100}
            onPause15m={() =>
              tauriApi.pauseTracking(live.mode === 'paused' ? 0 : 15).then(setLive)
            }
            onStartRest={() => handleStartRest(settings?.rest_min)}
            onOpenOverview={() => tauriApi.openMainTab('overview')}
            onOpenReport={() => tauriApi.openEveningReport()}
          />
        </div>
      );
    }

    if (view === 'blacklist-warning') {
      return (
        <BlacklistWarningPage
          live={live}
          settings={settings}
          onDismiss={handleDismissBlacklistWarning}
          onStartRest={() => handleStartRest(settings?.rest_min)}
        />
      );
    }

    if (view === 'alert') {
      return (
        <FullscreenAlertPage
          live={live}
          settings={settings}
          todos={todos}
          isPrimary={isPrimary}
          onAddTodo={(c) => handleAddTodo(c, 'lock_screen')}
          onStartRest={handleStartRest}
          onDismiss={handleDismissAlert}
        />
      );
    }

    if (view === 'report') {
      return (
        <div className="min-h-screen p-4" style={{ backgroundColor: '#F3F6FB' }}>
          <EveningReportPage
            report={report}
            settings={settings}
            selectedDate={reportDate}
            onSelectDate={async (dk) => {
              setReportDate(dk);
              setReport(await tauriApi.getEveningReport(dk));
            }}
            onCopyImage={tauriApi.copyReportImage}
            onSavePng={tauriApi.saveReportPng}
          />
        </div>
      );
    }

    return (
      <div className="min-h-screen p-4 md:p-7" style={{ backgroundColor: '#F3F6FB', color: '#151D2E' }}>
        <div className="max-w-6xl mx-auto">
          <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-3">
              <MascotCloud
                mood={live.mascot_mood}
                customImageUrl={settings?.custom_mascot_data_url}
                className="w-10 h-10 shrink-0"
                animate={false}
              />
              <h1 className="text-xl font-extrabold tracking-tight text-[#151D2E]">CloudTime</h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <nav className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-full bg-white bento-shadow border border-slate-100">
                {(
                  [
                    ['overview', t.navOverview],
                    ['analytics', t.navAnalytics],
                    ['settings', t.navSettings],
                    ['report', t.navReport],
                  ] as [MainTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                      tab === id ? 'bg-[#151D2E] text-white' : 'text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              <div className="inline-flex p-1 rounded-full bg-white bento-shadow border border-slate-100">
                <button
                  onClick={() => handleUpdateSettings({ locale: 'zh-TW' })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                    locale === 'zh-TW' ? 'bg-[#151D2E] text-white' : 'text-slate-400'
                  }`}
                >
                  {t.langLabelZh}
                </button>
                <button
                  onClick={() => handleUpdateSettings({ locale: 'en' })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                    locale === 'en' ? 'bg-[#151D2E] text-white' : 'text-slate-400'
                  }`}
                >
                  {t.langLabelEn}
                </button>
              </div>
            </div>
          </header>

          {tab === 'overview' && (
            <OverviewPage
              live={live}
              stats={stats}
              settings={settings}
              todos={todos}
              smartInsights={smartInsights}
              onToggleTodo={handleToggleTodo}
              onDeleteTodo={handleDeleteTodo}
              onAddTodo={(c) => handleAddTodo(c, 'manual')}
              onTogglePause={async () => {
                setLive(await tauriApi.pauseTracking(live.mode === 'paused' ? 0 : 15));
              }}
              onStartRest={() => handleStartRest(settings?.rest_min)}
              onQuickAddRule={async (pattern, matchType, category) => {
                await handleAddRule(pattern, matchType, category);
                setStats(await tauriApi.getOverviewStats());
                tauriApi.getSmartInsights(rangeDays).then(setSmartInsights).catch(() => {});
              }}
            />
          )}

          {tab === 'analytics' && (
            <AnalyticsPage
              analytics={analytics}
              smartInsights={smartInsights}
              settings={settings}
              rangeDays={rangeDays}
              onChangeRange={setRangeDays}
              onApplyRhythm={async (sessionMin, restMin) => {
                await handleUpdateSettings({ session_min: sessionMin, rest_min: restMin });
                tauriApi.getSmartInsights(rangeDays).then(setSmartInsights).catch(() => {});
              }}
            />
          )}

          {tab === 'settings' && settings && (
            <SettingsPage
              settings={settings}
              rules={rules}
              runtimeInfo={runtimeInfo}
              onUpdateSettings={handleUpdateSettings}
              onAddRule={handleAddRule}
              onDeleteRule={handleDeleteRule}
              onUploadMascot={handleUploadMascot}
              onClearMascot={handleClearMascot}
              onClearHistory={async () => {
                await tauriApi.clearHistoryData();
                await refreshData();
              }}
              onReplayOnboarding={async () => {
                await handleUpdateSettings({ onboarding_completed: false });
              }}
              onToggleAutostart={async (enabled) => {
                setRuntimeInfo(await tauriApi.setAutostartEnabled(enabled));
              }}
              onExportData={() => tauriApi.exportUserData()}
              onExportRules={() => tauriApi.exportRulesJson()}
              onImportRules={async (rawJson) => {
                const res = await tauriApi.importRulesJson(rawJson);
                setRules(await tauriApi.listRules());
                tauriApi.getSmartInsights(rangeDays).then(setSmartInsights).catch(() => {});
                return res;
              }}
            />
          )}

          {tab === 'report' && (
            <EveningReportPage
              report={report}
              settings={settings}
              selectedDate={reportDate}
              onSelectDate={async (dk) => {
                setReportDate(dk);
                setReport(await tauriApi.getEveningReport(dk));
              }}
              onCopyImage={tauriApi.copyReportImage}
              onSavePng={tauriApi.saveReportPng}
            />
          )}
        </div>

        {/* First-Run Onboarding Wizard */}
        {settings && !settings.onboarding_completed && (
          <OnboardingWizard
            settings={settings}
            rules={rules}
            onUpdateSettings={handleUpdateSettings}
            onAddRule={handleAddRule}
            onDeleteRule={handleDeleteRule}
            onUploadMascot={handleUploadMascot}
            onFinish={async () => {
              await handleUpdateSettings({ onboarding_completed: true });
              await refreshData();
            }}
          />
        )}

        {/* Browser preview fallback when testing triggerTestAlert or rest outside Tauri */}
        {!isTauriRuntime() && (live.mode === 'alerting' || live.mode === 'resting') && (
          <FullscreenAlertPage
            live={live}
            settings={settings}
            todos={todos}
            isPrimary
            onAddTodo={(c) => handleAddTodo(c, 'lock_screen')}
            onStartRest={handleStartRest}
            onDismiss={handleDismissAlert}
          />
        )}
      </div>
    );
  };

  return <I18nProvider locale={locale}>{renderContent()}</I18nProvider>;
};

export default App;
