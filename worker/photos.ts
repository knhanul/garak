import fs from 'node:fs/promises';
import sharp from 'sharp';
import { fileSource, listZip, readEntry } from './zip.ts';
/** node worker/photos.ts <gugak_image_instrument.zip> : 국립국악원 악기 사진에서 화면용 조각을 만든다. 색과 형태는 고치지 않는다. */
const src = await fileSource(process.argv[2]), map = new Map((await listZip(src)).map(e => [e.name, e]));
const list = JSON.parse(await fs.readFile('config/photos.json', 'utf8')), out: Record<string, unknown> = JSON.parse(await fs.readFile('config/photos.generated.json', 'utf8').catch(() => '{}'));
await fs.mkdir('public/photos', { recursive: true });
for (const p of list) {
  if (out[p.key] && !process.argv.includes('--all')) continue; // 이미 만든 조각은 그대로 둔다
  const img = sharp(await readEntry(src, map.get(`${p.image}.jpg`)!), { limitInputPixels: false }); const m = await img.metadata();
  const [x, y, w, h] = p.crop.map((v: number, i: number) => Math.round(v <= 1 ? v * (i % 2 ? m.height! : m.width!) : v));
  const box = { left: x, top: y, width: Math.min(w, m.width! - x), height: Math.min(h, m.height! - y) };
  const cut = await img.extract(box).jpeg({ quality: 96 }).toBuffer(); const widths = [480, 900, 1500];
  for (const width of widths) { await sharp(cut).resize({ width }).webp({ quality: 80 }).toFile(`public/photos/${p.key}-${width}.webp`); await sharp(cut).resize({ width }).avif({ quality: 56 }).toFile(`public/photos/${p.key}-${width}.avif`); }
  const c = await sharp(await sharp(cut).extract({ left: 0, top: 0, width: 40, height: 40 }).png().toBuffer()).stats();
  out[p.key] = { width: box.width, height: box.height, widths, alt: p.alt, tone: '#' + c.channels.slice(0, 3).map(v => Math.round(v.mean).toString(16).padStart(2, '0')).join(''), credit: { provider: '국립국악원', title: p.title, id: p.image, license: '공공누리 제1유형', url: 'https://www.data.go.kr/data/15179596/fileData.do', changes: '잘라내기, 크기 축소, 형식 변환' } };
  console.log(p.key, out[p.key] && box.width, box.height);
}
await fs.writeFile('config/photos.generated.json', JSON.stringify(out, null, 1) + '\n');
