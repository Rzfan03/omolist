export const GENRE_OPTIONS = [
  { id: "rock", label: "Rock" },
  { id: "pop", label: "Pop" },
  { id: "jazz", label: "Jazz" },
  { id: "classical", label: "Classical" },
  { id: "electronic", label: "Electronic" },
  { id: "hip-hop", label: "Hip-Hop" },
] as const;

export function genreLabel(id: string): string {
  return GENRE_OPTIONS.find((genre) => genre.id === id)?.label ?? id;
}
