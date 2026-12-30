/**
 * The calculator's result as a picture (1080 × 1350), in Aurora Glass. Drawn in
 * the visitor's own browser: nothing is uploaded.
 */
export type PictureText = { unit: string; l1: string; l2: string; gain: string; ask: string; path: string; file: string };

const W = 1080;
const H = 1350;
const SHIELD =
  'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z';

export async function drawResult(text: PictureText, years: string, gain: string | null): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return null;

  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue('--font-display').trim() || 'sans-serif';
  const body = getComputedStyle(document.body).fontFamily || 'sans-serif';
  await Promise.all([document.fonts.load(`800 200px ${display}`), document.fonts.load(`500 50px ${body}`)]).catch(() => {});

  c.fillStyle = '#070A12';
  c.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, rgb: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
  glow(80, 60, 720, '56,189,248', 0.32);
  glow(1060, 520, 700, '168,85,247', 0.3);
  glow(420, 1350, 720, '16,185,129', 0.28);

  const line = (s: string, y: number, font: string, color: string | CanvasGradient) => {
    c.font = font;
    // Never wider than the picture, whatever the language or the number.
    const size = Number(/(\d+)px/.exec(font)![1]);
    const width = c.measureText(s).width;
    if (width > W - 160) c.font = font.replace(/\d+px/, `${Math.floor((size * (W - 160)) / width)}px`);
    c.fillStyle = color;
    c.fillText(s, 80, y);
  };

  // Logo and name
  c.save();
  c.translate(80, 84);
  c.scale(0.3, 0.3);
  const s = c.createLinearGradient(20, 20, 252, 306);
  s.addColorStop(0, '#6F6BFF');
  s.addColorStop(0.5, '#9A5CF6');
  s.addColorStop(1, '#C77DFF');
  const shield = new Path2D(SHIELD);
  c.fillStyle = 'rgba(124,108,255,.12)';
  c.fill(shield);
  c.strokeStyle = s;
  c.lineWidth = 30;
  c.lineJoin = 'round';
  c.stroke(shield);
  c.fillStyle = '#F1EDFF';
  c.beginPath();
  c.roundRect(95, 116, 32, 98, 16);
  c.roundRect(145, 116, 32, 98, 16);
  c.fill();
  c.restore();
  c.font = `700 44px ${display}`;
  c.fillStyle = '#F3F6FF';
  c.fillText('ScreenLimit: Screen Time Guard', 186, 148);

  const g = c.createLinearGradient(80, 0, 900, 0);
  g.addColorStop(0, '#34D399');
  g.addColorStop(1, '#38BDF8');
  line(`${years} ${text.unit}`, 580, `800 230px ${display}`, g);
  line(text.l1, 700, `500 54px ${body}`, '#F3F6FF');
  line(text.l2, 772, `500 54px ${body}`, '#F3F6FF');
  if (gain) line(text.gain.replace('{gain}', gain), 900, `500 42px ${body}`, '#A7B0C8');
  line(text.ask, 1180, `500 40px ${body}`, '#A7B0C8');
  line(text.path, 1244, `700 44px ${body}`, '#7DD3FC');

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
