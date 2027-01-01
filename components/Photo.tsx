import photos from '@/config/photos.generated.json';
export type PhotoKey = keyof typeof photos;
export const photo = (k: string) => photos[(k in photos ? k : 'pyeonjong') as PhotoKey];
export function Photo({ name, sizes, priority, className, decorative }: { name: string; sizes: string; priority?: boolean; className?: string; decorative?: boolean }) {
  const p = photo(name), key = name in photos ? name : 'pyeonjong', set = (ext: string) => p.widths.map(w => `/photos/${key}-${w}.${ext} ${w}w`).join(', ');
  return <picture className={className}>
    <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
    { }
    <img src={`/photos/${key}-900.webp`} srcSet={set('webp')} sizes={sizes} width={p.width} height={p.height} alt={decorative ? '' : p.alt} fetchPriority={priority ? 'high' : undefined} loading={priority ? 'eager' : 'lazy'} decoding="async" />
  </picture>;
}
