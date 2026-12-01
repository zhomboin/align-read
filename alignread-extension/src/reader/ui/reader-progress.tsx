import { errors, type ReaderState } from '../../shared/reader-messages';

const labels = {
  preparing: '正在提取页面内容', translating: '正在翻译', partial: '正在翻译',
  paused: '已暂停', ready: '翻译完成', error: '翻译遇到问题',
};

export function ReaderProgress({ state, collapseOnReady = false }: { state: ReaderState; collapseOnReady?: boolean }) {
  const { status, total, done, failed, error } = state;
  const completedCleanly = status === 'ready' && !error && failed === 0;
  if (collapseOnReady && completedCleanly && total > 0) return null;

  let label: string = labels[status];
  if (error) label = errors[error];
  else if (status === 'ready' && !total) label = '已显示原文';
  else if (status === 'partial' && failed && done + failed === total) label = done ? '部分翻译失败' : '翻译失败';
  const count = `已完成 ${done}/${total} 段`;
  const isError = Boolean(error) || (failed > 0 && done + failed === total);

  return (
    <div className="reader-progress" data-error={isError || undefined}>
      <div className="status">
        <span role={error ? 'alert' : 'status'}>{label}</span>
        {total > 0 && (
          <span className="progress-count">
            {done}/{total} 段
            {failed > 0 && <span className="progress-failures"> · 失败 {failed}</span>}
          </span>
        )}
      </div>
      {total > 0 && !completedCleanly && (
        <progress aria-label="翻译进度" aria-valuetext={failed ? `${count}，失败 ${failed} 段` : count}
          value={done} max={total} />
      )}
      {!total && status === 'preparing' && <progress aria-label="正在提取页面内容" />}
    </div>
  );
}
