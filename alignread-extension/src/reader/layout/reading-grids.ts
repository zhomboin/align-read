const readingRegion = 'article,main,[role=main]';
const readableWidth = 160;
const squeezedWidth = 96;

function hasTwoVisibleTracks(grid: HTMLElement) {
  const style = getComputedStyle(grid);
  if (style.display !== 'grid' && style.display !== 'inline-grid') return false;
  const tracks = style.gridTemplateColumns.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/);
  return tracks.length === 2 && tracks.every(track => Number.parseFloat(track) > 1);
}

export function createReadingGridFit(root: HTMLElement) {
  const visited = new Set<HTMLElement>();
  const columns = new Map<HTMLElement, HTMLElement>();

  // 在分栏前记录可读列，避免展开网站原本收起的内容。
  for (const text of root.querySelectorAll<HTMLElement>('p,pre')) {
    const region = text.closest(readingRegion);
    if (!region) continue;
    let column: HTMLElement | null = text;
    while (column && column !== region && column !== root && !visited.has(column)) {
      visited.add(column);
      const grid: HTMLElement | null = column.parentElement;
      if (!grid) break;
      if (hasTwoVisibleTracks(grid) && column.getBoundingClientRect().width >= readableWidth) {
        columns.set(column, grid);
      }
      column = grid;
    }
  }

  return (stack: (grid: HTMLElement) => void) => {
    for (const [column, grid] of columns) {
      if (column.parentElement !== grid || !root.contains(grid) || !column.getClientRects().length) continue;
      if (grid.clientWidth >= readableWidth && column.getBoundingClientRect().width < squeezedWidth &&
        getComputedStyle(grid).display.endsWith('grid')) stack(grid);
    }
  };
}
