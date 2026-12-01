function parseChannels(color: string): [number, number, number, number] | null {
  const match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/i.exec(color.trim());
  if (!match) return null;
  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] === undefined ? 1 : Number(match[4]),
  ];
}

function relativeLuminance(r: number, g: number, b: number) {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function detectPageTheme(): 'light' | 'dark' | undefined {
  for (const element of [document.body, document.documentElement]) {
    if (!element) continue;
    const style = getComputedStyle(element);
    const parsed = parseChannels(style.backgroundColor);
    if (parsed && parsed[3] >= 0.5) {
      return relativeLuminance(parsed[0], parsed[1], parsed[2]) < 0.25 ? 'dark' : 'light';
    }
    if (style.colorScheme === 'only dark' || style.colorScheme === 'dark') return 'dark';
  }
  return undefined;
}

export function applyHostTheme(host: HTMLElement) {
  const theme = detectPageTheme();
  if (theme) host.dataset.theme = theme;
  else delete host.dataset.theme;
}
