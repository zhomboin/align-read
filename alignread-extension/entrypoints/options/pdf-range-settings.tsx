import { useEffect, useState, type FormEvent } from 'react';
import { request } from '../../src/shared/extension';
import { DEFAULT_PDF_LOOK_AHEAD, errors, isPdfLookAhead, type PdfLookAhead } from '../../src/shared/reader-messages';
import type { FormFeedback } from './ai-provider-form';

export function PdfRangeSettings({ value, disabled, onSaved }: {
  value: PdfLookAhead; disabled: boolean; onSaved: (value: PdfLookAhead) => void;
}) {
  const [all, setAll] = useState(value === 'all');
  const [count, setCount] = useState(String(value === 'all' ? DEFAULT_PDF_LOOK_AHEAD : value));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>();

  useEffect(() => {
    setAll(value === 'all');
    if (value !== 'all') setCount(String(value));
  }, [value]);

  async function persist(range: PdfLookAhead) {
    setSaving(true);
    const result = await request<PdfLookAhead>({ type: 'save-pdf-range', pdfLookAhead: range });
    if (result.ok) {
      onSaved(result.value);
      setFeedback({ text: '已保存。', tone: 'success' });
    } else {
      setFeedback({ text: errors[result.error], tone: 'error' });
    }
    setSaving(false);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const range = all ? 'all' : Number(count);
    if ((!all && count === '') || !isPdfLookAhead(range)) {
      setFeedback({ text: '请输入 0 或更大的整数页数。', tone: 'error' });
      return;
    }
    void persist(range);
  }

  return <form className="preference-form" onSubmit={handleSubmit}>
    <section className="panel">
      <label className="field">默认翻译范围
        <select id="pdf-range" value={all ? 'all' : 'pages'} disabled={disabled || saving}
          onChange={(event) => {
            const nextAll = event.target.value === 'all';
            setAll(nextAll);
            setFeedback(undefined);
            if (nextAll) void persist('all');
            else {
              const parsed = Number(count);
              if (count !== '' && isPdfLookAhead(parsed)) void persist(parsed);
            }
          }}>
          <option value="pages">当前页及后续页</option><option value="all">整份 PDF</option>
        </select>
      </label>
      {!all && <label className="field">向后预译页数
        <input id="pdf-look-ahead" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" required
          value={count} disabled={disabled || saving}
          onChange={(event) => { setCount(event.target.value); setFeedback(undefined); }} />
      </label>}
      <div className="actions">
        <button type="submit" className="primary" disabled={disabled || saving}>保存</button>
        <p className="feedback" data-tone={feedback?.tone} role={feedback?.tone === 'error' ? 'alert' : 'status'}>
          {feedback?.text ?? ''}
        </p>
      </div>
    </section>
  </form>;
}
