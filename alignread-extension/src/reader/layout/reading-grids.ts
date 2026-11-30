const readingRegion = 'article,main,[role=main]';
const readableWidth = 160;
const squeezedWidth = 96;

function flexibleTracks(grid: HTMLElement) {
  const style = getComputedStyle(grid);
  if (style.display !== 'grid' && style.display !== 'inline-grid') return;
  const tracks = style.gridTemplateColumns.split(/(\[[^\]]*\])/);
  const widths = tracks.filter((_, index) => index % 2 === 0).join(' ').trim().split(/\s+/);
  if (widths.length !== 2 || !widths.every(width => width.endsWith('px') && Number.parseFloat(width) > 1)) return;

  // 按分栏前的比例收窄两列，保留命名网格线、行高和收起区域。
  return tracks.map((part, index) => index % 2 ? part :
    part.replace(/([\d.]+)px/g, 'minmax(0, $1fr)')).join('');
}

export function createReadingGridFit(root: HTMLElement) {
  const visited = new Set<HTMLElement>();
  const columns = new Map<HTMLElement, { grid: HTMLElement; tracks: string }>();

  // 在分栏前记录可读列，避免展开网站原本收起的内容。
  for (const text of root.querySelectorAll<HTMLElement>('p,pre')) {
    const region = text.closest(readingRegion);
    if (!region) continue;
    let column: HTMLElement | null = text;
    while (column && column !== region && column !== root && !visited.has(column)) {
      visited.add(column);
      const grid: HTMLElement | null = column.parentElement;
      if (!grid) break;
      const tracks = flexibleTracks(grid);
      if (tracks && column.getBoundingClientRect().width >= readableWidth) {
        columns.set(column, { grid, tracks });
      }
      column = grid;
    }
  }

  return (fit: (grid: HTMLElement, tracks: string) => void) => {
    for (const [column, { grid, tracks }] of columns) {
      if (column.parentElement !== grid || !root.contains(grid) || !column.getClientRects().length) continue;
      if (grid.clientWidth >= readableWidth && column.getBoundingClientRect().width < squeezedWidth &&
        getComputedStyle(grid).display.endsWith('grid')) fit(grid, tracks);
    }
  };
}
