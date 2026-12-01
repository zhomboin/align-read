import { type KeyboardEvent, useRef } from 'react';
import type { ReaderMode } from './reader-messages';
import { READER_MODE_OPTIONS } from './reader-mode-options';

type Props = {
  className: string;
  mode: ReaderMode;
  disabled: boolean;
  onChange: (mode: ReaderMode) => void;
};

export function ReaderModeSelector({ className, mode, disabled, onChange }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const index = READER_MODE_OPTIONS.findIndex((option) => option.value === mode);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = (index + delta + READER_MODE_OPTIONS.length) % READER_MODE_OPTIONS.length;
    const next = READER_MODE_OPTIONS[nextIndex]!;
    buttons.current[nextIndex]?.focus({ preventScroll: true });
    if (next.value !== mode) onChange(next.value);
  }

  return (
    <div className={`mode-selector ${className}`} role="radiogroup" aria-label="翻译模式"
      aria-disabled={disabled || undefined} onKeyDown={handleKeyDown}>
      {READER_MODE_OPTIONS.map((option, itemIndex) => {
        const active = option.value === mode;
        return (
          <button
            key={option.value}
            ref={(element) => { buttons.current[itemIndex] = element; }}
            type="button"
            role="radio"
            className="mode-name"
            data-mode={option.value}
            data-active-mode={active || undefined}
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => { if (!active) onChange(option.value); }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
