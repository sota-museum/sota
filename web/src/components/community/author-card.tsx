"use client"

import { usePhotos } from "@/components/account/photos"
import { GalleryDialog } from "@/components/site/gallery-dialog"
import { type CommentNode, community } from "@/lib/api/community"
import { initials, requestCommunityMuseums, timeAgo } from "@/lib/guestbook"
import { museumVisits } from "@/lib/museum-visit"
import Image from "next/image"

import { useEffect, useRef, useState } from "react"
import { PostBody } from "./post-tools"

type Post = { node: CommentNode; slug: string }
export function AuthorCard({
  node,
  name,
  slug,
}: { node: CommentNode; name: string; slug: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="sota-author"
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <strong>{name}</strong>
      </button>
      {open && <PublicPosts node={node} slug={slug} name={name} close={() => setOpen(false)} />}
    </>
  )
}
function PublicPosts({ node, slug, name, close }: Post & { name: string; close: () => void }) {
  const photos = usePhotos(node.user_id ?? "")
  const modal = useRef<HTMLDialogElement>(null)
  const [posts, setPosts] = useState<Post[]>([{ node, slug }])
  const [status, setStatus] = useState("Đang tìm bài viết công khai…")
  useEffect(() => {
    modal.current?.showModal()
    let active = true
    async function load() {
      try {
        const museums = await requestCommunityMuseums()
        const found = new Map<string, Post>()
        let partial = false
        function visit(items: CommentNode[], room: string) {
          for (const item of items) {
            if (item.status === "visible" && item.user_id === node.user_id)
              found.set(item.id, { node: item, slug: room })
            visit(item.replies, room)
          }
        }
        await Promise.all(
          museums.map(async (museum) => {
            try {
              let offset = 0
              while (active) {
                const page = await community.comments(museum.id, {
                  limit: 50,
                  offset,
                  sort: "newest",
                })
                visit(page.data, museum.slug)
                offset += page.data.length
                if (!page.data.length || offset >= page.pagination.total) break
              }
            } catch {
              partial = true
            }
          })
        )
        if (!active) return
        if (!found.has(node.id)) found.set(node.id, { node, slug })
        setPosts(
          Array.from(found.values()).sort((a, b) =>
            b.node.created_at.localeCompare(a.node.created_at)
          )
        )
        setStatus(
          partial ? "Một số sổ chưa tải được." : "Bài viết và phản hồi công khai tại các bảo tàng."
        )
      } catch {
        if (active) setStatus("Chưa tải được các bài viết khác.")
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [node, slug])
  return (
    <GalleryDialog dialogRef={modal} title="Hồ sơ cộng đồng" onClose={close}>
      <div className="sota-public">
        {photos?.cover && (
          <Image unoptimized src={photos.cover} width={640} height={256} alt="Ảnh bìa" />
        )}
        <div>
          <b>
            {photos?.avatar ? (
              <Image unoptimized src={photos.avatar} width={60} height={60} alt="" />
            ) : (
              initials(name)
            )}
          </b>
          <h3>{name}</h3>
        </div>
        <p role="status">{status}</p>
        {posts.map(({ node: item, slug: room }) => (
          <article key={item.id}>
            <small>
              {item.depth ? "Phản hồi" : "Chủ đề"} · {timeAgo(item.created_at)}
            </small>
            <p>
              <PostBody content={item.content ?? ""} />
            </p>
            <a
              className="sota-link"
              href={"/cong-dong?phong=" + encodeURIComponent(room) + "#binh-luan-" + item.id}
              onClick={(event) => {
                event.preventDefault()
                const dest = event.currentTarget.href
                modal.current?.close()
                if (
                  location.pathname === "/cong-dong" &&
                  location.search === new URL(dest).search
                ) {
                  location.hash = new URL(dest).hash
                  location.reload()
                } else location.assign(dest)
              }}
            >
              {museumVisits.find((m) => m.slug === room)?.name ?? "Mở sổ"} ↗
            </a>
          </article>
        ))}
      </div>
    </GalleryDialog>
  )
}
