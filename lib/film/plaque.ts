/** Plakanın kazınacak yazısını bir dokuya çizer; metal görünümünü gölgelendirici verir. */
export async function drawPlaque(text: { name: string; role: string }) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-caslon') || 'Georgia, serif';
  const c = document.createElement('canvas');
  c.width = 1400;
  c.height = 400;
  await document.fonts.load(`100px ${family}`, text.name + text.role).catch(() => undefined);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = g.strokeStyle = '#fff';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  const put = (s: string, size: number, y: number, bold: number, spacing: number) => {
    g.font = `${size}px ${family}`;
    if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
    g.fillText(s, c.width / 2 + spacing / 2, y);
    // kalem ucu kadar kalınlık: küçük boyda da kazı kaybolmaz
    g.lineWidth = bold;
    g.strokeText(s, c.width / 2 + spacing / 2, y);
  };
  put(text.name, 158, 202, 3, 5);
  put(text.role, 82, 314, 2.5, 4);
  return c;
}
