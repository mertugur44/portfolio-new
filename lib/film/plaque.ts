/** Ekran pikselinin kaç katı çizilir: iki ara katman (mip) atlayınca bire bir, keskin yazı kalır. */
const FINE = 4;

/**
 * Etiketin yazısını, ekrandaki boyuna göre bir dokuya çizer; levhayı ve mürekkebi gölgelendirici verir.
 * w, h: etiketin ölçüsü, piksel. size, role: iki satırın harf boyu, etiket boyunun yüzdesi.
 */
export async function drawPlaque(text: { name: string; role: string }, w: number, h: number, size = 40, role = 20.5) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-plaque') || 'Georgia, serif';
  const c = document.createElement('canvas');
  c.width = w * FINE;
  c.height = h * FINE;
  await document.fonts.load(`100px ${family}`, text.name + text.role).catch(() => undefined);
  const g = c.getContext('2d')!;
  const u = c.height / 100;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = g.strokeStyle = '#fff';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  const put = (s: string, height: number, y: number, bold: number, spacing: number) => {
    g.font = `${height * u}px ${family}`;
    if ('letterSpacing' in g) g.letterSpacing = `${spacing * u}px`;
    g.fillText(s, c.width / 2 + (spacing * u) / 2, y * u);
    // küçük boyda ince çizgiler kaybolmasın
    g.lineWidth = bold * u;
    g.strokeText(s, c.width / 2 + (spacing * u) / 2, y * u);
  };
  put(text.name, size, 33 + size * 0.44, 0.6, 1.25);
  put(text.role, role, 80, 0.45, 1);
  return c;
}
