import { errors, type ErrorCode, type ReaderMode, type ReaderState } from '../../shared/reader-messages';
import { ReaderModeSelector } from '../../shared/reader-mode-selector';
import { ReaderProgress } from './reader-progress';

export type ReaderModeSwitch = {
  pending: boolean;
  error?: ErrorCode;
  change: (mode: ReaderMode) => void;
};

export function focusReaderMode(root: ShadowRoot) {
  root.querySelector<HTMLElement>('.reader-mode-field [data-active-mode="true"]')?.focus({ preventScroll: true });
}

export function ReaderModeControl({ mode, modeSwitch }: { mode: ReaderMode; modeSwitch: ReaderModeSwitch }) {
  return <ReaderModeSelector className="reader-mode-field" mode={mode} onChange={modeSwitch.change} disabled={modeSwitch.pending} />;
}

export function ReplacementControls({ mode, modeSwitch, close, state }: {
  mode: ReaderMode;
  modeSwitch: ReaderModeSwitch;
  close: () => void;
  state: ReaderState;
}) {
  return (
    <section className="replacement-controls" aria-label={mode === 'bilingual' ? 'AlignRead 段落双语' : 'AlignRead 原位翻译'}>
      <div className="controls" aria-busy={modeSwitch.pending}>
        <ReaderModeControl mode={mode} modeSwitch={modeSwitch} />
        <button type="button" className="close-btn" disabled={modeSwitch.pending} onClick={close}>
          {mode === 'bilingual' ? '关闭段落双语' : '恢复原文'}
        </button>
      </div>
      {modeSwitch.error && <p className="mode-switch-error" role="alert">{errors[modeSwitch.error]}</p>}
      <ReaderProgress state={state} />
    </section>
  );
}
