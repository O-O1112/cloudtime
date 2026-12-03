import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../src/App';
import { OnboardingWizard } from '../src/components/OnboardingWizard';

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
          floating_x: 1220,
          floating_y: 640,
          whitelist_counts_for_break: true,
          blacklist_warning_enabled: true,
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
          floating_x: 1220,
          floating_y: 640,
          whitelist_counts_for_break: true,
          blacklist_warning_enabled: true,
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
});
