import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../src/App';
import { OnboardingWizard } from '../src/components/OnboardingWizard';
import { AnalyticsPage } from '../src/pages/AnalyticsPage';
import { EveningReportPage } from '../src/pages/EveningReportPage';
import { FullscreenAlertPage } from '../src/pages/FullscreenAlertPage';
import { OverviewPage } from '../src/pages/OverviewPage';
import { SettingsPage } from '../src/pages/SettingsPage';

describe('App view rendering smoke tests', () => {
  it('renders all window views without throwing', () => {
    const views = ['', 'main', 'floating', 'tray', 'alert', 'blacklist-warning', 'report'];
    for (const v of views) {
      const search = v ? `?view=${v}` : '';
      window.history.replaceState({}, '', `/${search}`);
      const { unmount, container } = render(<App />);
      expect(container.innerHTML.length).toBeGreaterThan(0);
      unmount();
    }
  });

  it('steps through OnboardingWizard smoothly', async () => {
    const noop = vi.fn().mockResolvedValue(undefined);
    render(
      <OnboardingWizard
        settings={{
          daily_limit_min: 360,
          session_min: 45,
          rest_min: 5,
          snooze_min: 5,
          idle_threshold_sec: 180,
          report_time: '22:00',
          last_report_date: '',
          custom_dialogue: '時間到囉！',
          custom_mascot_data_url: null,
          floating_enabled: true,
          floating_behavior: 'passthrough',
          floating_x: 1220,
          floating_y: 640,
          whitelist_counts_for_break: true,
          blacklist_warning_enabled: true,
          smart_flow_protection: true,
          onboarding_completed: false,
          locale: 'zh-TW',
          redact_keywords: [],
        }}
        rules={[]}
        onUpdateSettings={noop}
        onAddRule={noop}
        onDeleteRule={noop}
        onUploadMascot={noop}
        onFinish={noop}
      />,
    );

    expect(screen.getByText('歡迎來到 CloudTime')).toBeTruthy();
    fireEvent.click(screen.getByText('下一步'));
    expect(screen.getByText('可變節奏預覽')).toBeTruthy();
    fireEvent.click(screen.getByText('下一步'));
    expect(screen.getByText('白名單（專注軟體）')).toBeTruthy();
    fireEvent.click(screen.getByText('下一步'));
    expect(screen.getByText('完成並開始使用')).toBeTruthy();
  });

  it('renders OnboardingWizard in English when locale is en', () => {
    const noop = vi.fn().mockResolvedValue(undefined);
    render(
      <OnboardingWizard
        settings={{
          daily_limit_min: 360,
          session_min: 45,
          rest_min: 5,
          snooze_min: 5,
          idle_threshold_sec: 180,
          report_time: '22:00',
          last_report_date: '',
          custom_dialogue: 'Time for a break!',
          custom_mascot_data_url: null,
          floating_enabled: true,
          floating_behavior: 'passthrough',
          floating_x: 1220,
          floating_y: 640,
          whitelist_counts_for_break: true,
          blacklist_warning_enabled: true,
          smart_flow_protection: true,
          onboarding_completed: false,
          locale: 'en',
          redact_keywords: [],
        }}
        rules={[]}
        onUpdateSettings={noop}
        onAddRule={noop}
        onDeleteRule={noop}
        onUploadMascot={noop}
        onFinish={noop}
      />,
    );

    expect(screen.getByText('Welcome to CloudTime')).toBeTruthy();
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Live Rhythm Preview')).toBeTruthy();
  });

  it('ignores Escape while IME composition is active on FullscreenAlertPage', () => {
    const onDismiss = vi.fn().mockResolvedValue(undefined);
    const noop = vi.fn().mockResolvedValue(undefined);
    render(
      <FullscreenAlertPage
        live={{
          mode: 'alerting',
          active_app: 'Code.exe',
          active_title: 'cloudtime',
          active_category: 'white',
          session_elapsed_sec: 2700,
          session_limit_sec: 2700,
          rest_remaining_sec: 0,
          pause_remaining_sec: 0,
          daily_used_sec: 3600,
          daily_limit_sec: 21600,
          blacklist_used_sec: 0,
          today_violations: 0,
          mascot_mood: 'alert',
          custom_dialogue: '時間到囉！',
          smart_grace_active: false,
          smart_grace_reason: '',
          smart_grace_count: 0,
        }}
        settings={null}
        todos={[]}
        onAddTodo={noop}
        onStartRest={noop}
        onDismiss={onDismiss}
      />,
    );

    const imeEsc = new KeyboardEvent('keydown', { key: 'Escape', isComposing: true });
    window.dispatchEvent(imeEsc);
    expect(onDismiss).not.toHaveBeenCalled();

    const realEsc = new KeyboardEvent('keydown', { key: 'Escape', isComposing: false });
    window.dispatchEvent(realEsc);
    expect(onDismiss).toHaveBeenCalledWith('esc');
  });

  it('requires two-click confirmation for clearHistory and drafts dialogue changes', () => {
    const onClearHistory = vi.fn().mockResolvedValue(undefined);
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const noop = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsPage
        settings={{
          daily_limit_min: 360,
          session_min: 45,
          rest_min: 5,
          snooze_min: 5,
          idle_threshold_sec: 180,
          report_time: '22:00',
          last_report_date: '',
          custom_dialogue: '時間到囉！',
          custom_mascot_data_url: null,
          floating_enabled: true,
          floating_behavior: 'passthrough',
          floating_x: 1220,
          floating_y: 640,
          whitelist_counts_for_break: true,
          blacklist_warning_enabled: true,
          smart_flow_protection: true,
          onboarding_completed: true,
          locale: 'zh-TW',
          redact_keywords: [],
        }}
        rules={[]}
        runtimeInfo={{ version: '0.2.0', is_msix: false, autostart_enabled: false }}
        onUpdateSettings={onUpdateSettings}
        onAddRule={noop}
        onDeleteRule={noop}
        onUploadMascot={noop}
        onClearMascot={noop}
        onClearHistory={onClearHistory}
        onReplayOnboarding={noop}
        onToggleAutostart={noop}
        onExportData={vi.fn().mockResolvedValue('backup.json')}
      />,
    );

    fireEvent.click(screen.getByText('清除紀錄'));
    expect(onClearHistory).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('再按一次確認清除'));
    expect(onClearHistory).toHaveBeenCalledTimes(1);

    const dialogueInput = screen.getByDisplayValue('時間到囉！') as HTMLInputElement;
    fireEvent.change(dialogueInput, { target: { value: '' } });
    expect(dialogueInput.value).toBe('');
    expect(onUpdateSettings).not.toHaveBeenCalled();
    fireEvent.change(dialogueInput, { target: { value: '喝水伸懶腰！' } });
    fireEvent.blur(dialogueInput);
    expect(onUpdateSettings).toHaveBeenCalledWith({ custom_dialogue: '喝水伸懶腰！' });

    const redactInput = screen.getByPlaceholderText('+ 隱私關鍵字（如 銀行、keepass）');
    fireEvent.change(redactInput, { target: { value: 'metamask' } });
    fireEvent.keyDown(redactInput, { key: 'Enter' });
    expect(onUpdateSettings).toHaveBeenCalledWith({ redact_keywords: ['metamask'] });

    fireEvent.click(screen.getByText('智慧心流緩衝：開'));
    expect(onUpdateSettings).toHaveBeenCalledWith({ smart_flow_protection: false });

    fireEvent.click(screen.getByText('智慧閃身'));
    expect(onUpdateSettings).toHaveBeenCalledWith({ floating_behavior: 'dodge' });
  });

  it('supports manual quick-note add and pause/rest controls on OverviewPage', () => {
    const onAddTodo = vi.fn().mockResolvedValue(undefined);
    const onTogglePause = vi.fn().mockResolvedValue(undefined);
    const onStartRest = vi.fn().mockResolvedValue(undefined);
    const onQuickAddRule = vi.fn();
    const noop = vi.fn().mockResolvedValue(undefined);

    render(
      <OverviewPage
        live={{
          mode: 'tracking',
          active_app: 'Code.exe',
          active_title: 'cloudtime',
          active_category: 'white',
          session_elapsed_sec: 300,
          session_limit_sec: 2700,
          rest_remaining_sec: 0,
          pause_remaining_sec: 0,
          daily_used_sec: 600,
          daily_limit_sec: 21600,
          blacklist_used_sec: 0,
          today_violations: 0,
          mascot_mood: 'normal',
          custom_dialogue: '時間到囉！',
          smart_grace_active: false,
          smart_grace_reason: '',
          smart_grace_count: 0,
        }}
        stats={null}
        settings={null}
        todos={[]}
        smartInsights={{
          best_focus_window: '14:00-16:00',
          distraction_peak_window: null,
          recommended_session_min: 55,
          recommended_rest_min: 10,
          avg_focus_pct: 90,
          peak_focus_pct: 95,
          advice_code: 'extend_flow',
          suggestions: [
            {
              pattern: 'Cursor.exe',
              match_type: 'exe',
              suggested_category: 'white',
              duration_sec: 1800,
              reason_key: 'dev_tool',
              confidence_pct: 96,
            },
          ],
        }}
        onToggleTodo={noop}
        onDeleteTodo={noop}
        onAddTodo={onAddTodo}
        onTogglePause={onTogglePause}
        onStartRest={onStartRest}
        onQuickAddRule={onQuickAddRule}
      />,
    );

    fireEvent.click(screen.getByText('設白名單'));
    expect(onQuickAddRule).toHaveBeenCalledWith('Cursor.exe', 'exe', 'white');

    fireEvent.click(screen.getByText('暫停 15m'));
    expect(onTogglePause).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('立即休息 5m'));
    expect(onStartRest).toHaveBeenCalledTimes(1);

    const todoInput = screen.getByPlaceholderText('+ 新增未完成小記（Enter）');
    fireEvent.change(todoInput, { target: { value: '補齊單元測試' } });
    fireEvent.keyDown(todoInput, { key: 'Enter' });
    expect(onAddTodo).toHaveBeenCalledWith('補齊單元測試');
  });

  it('switches historical dates on EveningReportPage', () => {
    const onSelectDate = vi.fn();
    render(
      <EveningReportPage
        report={{
          date_key: '2026-12-04',
          rank: 'S',
          badge_title: '自律大師',
          total_sec: 3600,
          focus_pct: 95,
          violations: 0,
          top_apps: [],
          peak_24h: new Array(12).fill(10),
          radar: { focus: 95, stability: 90, goal: 50, routine: 95, restraint: 100 },
        }}
        settings={null}
        selectedDate="2026-12-04"
        onSelectDate={onSelectDate}
        onCopyImage={vi.fn().mockResolvedValue(undefined)}
        onSavePng={vi.fn().mockResolvedValue('out.png')}
      />,
    );

    expect(screen.getByText(/今天專注比率與自律度都在高檔/)).toBeTruthy();
    fireEvent.click(screen.getByText('< 前一天'));
    expect(onSelectDate).toHaveBeenCalledWith('2026-12-03');
  });

  it('renders smart insights and one-click rhythm apply on AnalyticsPage', async () => {
    const onApplyRhythm = vi.fn().mockResolvedValue(undefined);
    render(
      <AnalyticsPage
        analytics={null}
        smartInsights={{
          best_focus_window: '14:00-16:00',
          distraction_peak_window: '21:00-23:00',
          recommended_session_min: 55,
          recommended_rest_min: 10,
          avg_focus_pct: 91,
          peak_focus_pct: 96,
          advice_code: 'extend_flow',
          suggestions: [],
        }}
        rangeDays={7}
        onChangeRange={vi.fn()}
        onApplyRhythm={onApplyRhythm}
      />,
    );

    expect(screen.getByText('14:00-16:00')).toBeTruthy();
    expect(screen.getByText('21:00-23:00')).toBeTruthy();
    fireEvent.click(screen.getByText('一鍵套用 55m / 10m'));
    expect(await screen.findByText('已套用 55m 專注 / 10m 休息')).toBeTruthy();
    expect(onApplyRhythm).toHaveBeenCalledWith(55, 10);
  });

  it('supports rules JSON export/import and dynamic smart reason labels', async () => {
    const onExportRules = vi.fn().mockResolvedValue('{"rules":[]}');
    const onImportRules = vi.fn().mockResolvedValue({ imported: 2, skipped: 1 });
    const noop = vi.fn().mockResolvedValue(undefined);
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-rules');
    URL.revokeObjectURL = vi.fn();

    try {
      render(
        <SettingsPage
          settings={{
            daily_limit_min: 360,
            session_min: 45,
            rest_min: 5,
            snooze_min: 5,
            idle_threshold_sec: 180,
            report_time: '22:00',
            last_report_date: '',
            custom_dialogue: '時間到囉！',
            custom_mascot_data_url: null,
            floating_enabled: true,
            floating_behavior: 'passthrough',
            floating_x: 1220,
            floating_y: 640,
            whitelist_counts_for_break: true,
            blacklist_warning_enabled: true,
            smart_flow_protection: true,
            onboarding_completed: true,
            locale: 'zh-TW',
            redact_keywords: [],
          }}
          rules={[]}
          runtimeInfo={null}
          onUpdateSettings={noop}
          onAddRule={noop}
          onDeleteRule={noop}
          onUploadMascot={noop}
          onClearMascot={noop}
          onClearHistory={noop}
          onReplayOnboarding={noop}
          onToggleAutostart={noop}
          onExportData={vi.fn().mockResolvedValue('backup.json')}
          onExportRules={onExportRules}
          onImportRules={onImportRules}
        />,
      );

      fireEvent.click(screen.getByText('匯出規則'));
      expect(await screen.findByText('已匯出規則 JSON（cloudtime-rules.json）')).toBeTruthy();
      expect(onExportRules).toHaveBeenCalledTimes(1);

      const fileInput = document.querySelector('input[type="file"][accept=".json,application/json"]') as HTMLInputElement;
      const mockFile = { text: vi.fn().mockResolvedValue('{"rules":[]}') } as unknown as File;
      fireEvent.change(fileInput, { target: { files: [mockFile] } });
      expect(await screen.findByText('已匯入 2 筆新規則，略過 1 筆重複／無效項目')).toBeTruthy();
      expect(onImportRules).toHaveBeenCalledWith('{"rules":[]}');
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });
});
