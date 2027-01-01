export interface Sound {
  audioNo: string; v: number; title: string; piece: string; instrument: string; instrumentName: string; duration: number;
  jangdan: string | null; itemTitle: string | null; classification: string | null; segments: Segment[];
}
export interface Segment { id: string; audioNo: string; technique: string | null; name: string; start: number; end: number; note: string | null }
/** 화면에서 재생하는 한 구간. 목록·비교·글이 모두 이 모양을 쓴다. */
export interface Clip {
  id: string; audioNo: string; v: number; title: string; instrument: string; instrumentName: string; technique: string | null; techniqueName: string;
  start: number; end: number; duration: number; jangdan: string | null;
}
export interface Playlist {
  slug: string; youtubeId: string; title: string; blurb: string; sourceTitle: string | null; channelTitle: string | null; channelUrl: string | null;
  instruments: string[]; genres: string[]; genreSlugs: string[]; moods: string[]; itemCount: number | null; checkedAt: string | null; fresh: boolean; items: Video[];
}
export interface Video { position: number; videoId: string; title: string; channel: string | null; duration: number | null; availability: string; embeddable: boolean | null; featured: boolean; note: string | null }
export interface Pair { id: number; title: string; note: string; a: Clip; b: Clip }
export type Block =
  | { type: 'text'; text: string } | { type: 'heading'; text: string } | { type: 'quote'; text: string }
  | { type: 'segment'; segmentId: string; note?: string } | { type: 'track'; audioNo: string; note?: string } | { type: 'pair'; a: string; b: string; note?: string }
  | { type: 'video'; playlist: string; videoId: string; note?: string } | { type: 'playlist'; playlist: string; note?: string }
  | { type: 'story'; slug: string } | { type: 'instrument'; slug: string; text?: string } | { type: 'source'; text: string; url?: string };
export interface Story { slug: string; title: string; dek: string; photo: string | null; instruments: string[]; blocks: Block[]; publishedAt: string | null }
