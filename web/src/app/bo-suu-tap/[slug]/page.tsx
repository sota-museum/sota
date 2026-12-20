import { StudyControls } from "@/components/site/study-controls"
import { collection } from "@/lib/collection"
import { ArrowLeft, ArrowRight, Box, MessagesSquare } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { StudyImage } from "./study-image"
import "./study.css"

type Props = { params: Promise<{ slug: string }> }
export function generateStaticParams() {
  return collection.map(({ slug }) => ({ slug }))
}

async function findItem({ params }: Props) {
  const { slug } = await params
  return collection.find((entry) => entry.slug === slug) ?? notFound()
}
export async function generateMetadata(props: Props) {
  const item = await findItem(props)
  return {
    title: item.name,
    description: item.text,
    openGraph: { images: [{ url: item.image, alt: item.alt }] },
  }
}

async function Study(props: Props) {
  const item = await findItem(props)
  const room = collection.filter((entry) => entry.museum.slug === item.museum.slug)
  const index = room.indexOf(item)
  const next = room[(index + 1) % room.length]
  const previous = room[(index + room.length - 1) % room.length]
  return (
    <article className="gallery-wrap sota-study">
      <Link href={item.museum.detail} className="sota-link">
        <ArrowLeft size={17} /> {item.museum.name}
      </Link>
      <div className="sota-study-spread">
        <StudyImage key={item.slug} image={item.image} alt={item.alt} />
        <div className="gallery-enter">
          <div className="sota-engraving">{item.year}</div>
          <h1 className="gallery-title">{item.name}</h1>
          <p className="sota-study-place">{item.place}</p>
          <p className="gallery-lead">{item.text}</p>
          <StudyControls
            slug={item.slug}
            key={item.slug}
            name={item.name}
            story={item.text}
            others={collection.filter((i) => i.slug !== item.slug).map((i) => i.slug)}
          />
          <div className="sota-study-actions">
            {item.model && (
              <Link href={item.museum.tour + "#" + item.model} className="gallery-action">
                <Box size={18} />
                Xem 3D
              </Link>
            )}
            <Link
              className="sota-link"
              href={"/cong-dong?phong=" + item.museum.slug + "#so-luu-but"}
            >
              <MessagesSquare size={17} />
              Mở sổ lưu bút
            </Link>
          </div>
        </div>
      </div>
      <nav aria-label="Bộ sưu tập cùng bảo tàng">
        <Link
          href={"/bo-suu-tap/" + previous.slug}
          aria-label={"Trước · " + previous.name}
          className="gallery-icon-button"
        >
          <ArrowLeft size={19} />
        </Link>
        {room.map((entry) => (
          <Link
            key={entry.slug}
            href={"/bo-suu-tap/" + entry.slug}
            aria-current={entry === item ? "page" : undefined}
            title={entry.name}
          >
            <Image src={entry.image} alt={entry.name} width={94} height={72} />
          </Link>
        ))}
        <Link
          href={"/bo-suu-tap/" + next.slug}
          aria-label={"Tiếp · " + next.name}
          className="gallery-icon-button"
        >
          <ArrowRight size={19} />
        </Link>
      </nav>
    </article>
  )
}

export default function CollectionPage(props: Props) {
  return (
    <Suspense fallback={<div className="gallery-page" aria-busy="true" />}>
      <Study {...props} />
    </Suspense>
  )
}
