import { airExhibits } from "@/components/museum/air-space/exhibits"
import { americanHistory } from "@/components/museum/tour/rooms/american-history"
import { asianArt } from "@/components/museum/tour/rooms/asian-art"
import { hirshhorn } from "@/components/museum/tour/rooms/hirshhorn"
import { portrait } from "@/components/museum/tour/rooms/portrait"
import { type GuideHighlight, collectionSlug, museumGuides } from "./museum-guides"
import { type MuseumVisit, museumVisits } from "./museum-visit"
import { specimens } from "./natural-history-specimens"

// Pair the visitor guide with selected studies from each virtual room. Keep the full
// 3D catalogue on the server, sending only the selected piece to the viewer.
function studies(room: typeof americanHistory, ids: string[]): GuideHighlight[] {
  return room.artifacts
    .filter((item) => ids.includes(item.id))
    .map((item) => ({
      name: item.name,
      year: item.subtitle,
      place: item.category,
      text: item.description,
      image: item.image,
      alt: item.imageAlt,
      model: item.id,
    }))
}

const extras: Record<MuseumVisit["slug"], GuideHighlight[]> = {
  "lich-su-tu-nhien": specimens
    .filter((item) => ["mammoth", "eurypterid"].includes(item.id))
    .map((item) => ({
      name: item.nameVi,
      year: item.eraLabel,
      place: item.latin,
      text: item.description,
      image: item.image,
      alt: item.nameVi,
      model: item.id,
    })),
  "hang-khong-vu-tru": airExhibits
    .filter((item) => ["shuttle", "webb"].includes(item.id))
    .map((item) => ({
      name: item.name,
      year: String(item.year),
      place: item.category,
      text: item.description,
      image: item.image,
      alt: item.imageAlt,
      model: item.id,
    })),
  "lich-su-hoa-ky": studies(americanHistory, ["cher-ami", "lincoln-patent"]),
  "phong-tranh-chan-dung": studies(portrait, ["keller", "washington-houdon"]),
  hirshhorn: studies(hirshhorn, ["mobile"]),
  "nghe-thuat-chau-a": studies(asianArt, ["guang", "fangyi"]),
}
export const collection = museumVisits.flatMap((museum) =>
  [...museumGuides[museum.slug].highlights, ...extras[museum.slug]].map((item) => ({
    ...item,
    museum,
    slug: collectionSlug(item),
  }))
)
