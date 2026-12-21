import type { MuseumVisit } from "./museum-visit"

const STUDY_BY_ROOM_MODEL: Partial<Record<MuseumVisit["slug"], Record<string, string>>> = {
  "lich-su-tu-nhien": {
    trex: "nations-trex",
    elephant: "museum-elephant",
    mammoth: "mammoth",
    eurypterid: "eurypterid",
  },
  "hang-khong-vu-tru": {
    wright: "wright-flyer",
    columbia: "columbia",
    shuttle: "discovery-preview",
    webb: "webb-preview",
  },
  "lich-su-hoa-ky": {
    "jefferson-desk": "jefferson-desk",
    "cher-ami": "cher-ami",
    "lincoln-patent": "lincoln-patent",
  },
  "phong-tranh-chan-dung": {
    keller: "keller",
    "washington-houdon": "washington-houdon",
  },
  hirshhorn: {
    drum: "hirshhorn",
    courtyard: "hirshhorn-courtyard",
    mobile: "mobile",
  },
  "nghe-thuat-chau-a": {
    "cosmic-buddha": "cosmic-buddha",
    guang: "guang",
    fangyi: "fangyi",
  },
}

/**
 * Resolves the pre-generated Vietnamese narration MP3 slug for a 3D artifact,
 * or `null` when that artifact has no narration audio file.
 */
export function getStudySlug(room: MuseumVisit["slug"], modelId: string): string | null {
  return STUDY_BY_ROOM_MODEL[room]?.[modelId] ?? null
}
