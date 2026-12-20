"use client"

import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react"
import Image from "next/image"
import { useRef, useState } from "react"

export function StudyImage({ image, alt }: { image: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(false)
  return (
    <>
      <button
        type="button"
        className="sota-study-photo"
        onClick={() => dialog.current?.showModal()}
        aria-label="Xem ảnh toàn màn hình"
      >
        <Image src={image} alt={alt} fill sizes="(max-width:767px) 100vw, 50vw" preload />
        <Maximize2 size={44} />
      </button>
      <dialog
        ref={dialog}
        className="sota-study-dialog"
        aria-label={alt}
        onClose={() => setZoom(false)}
      >
        <div className="sota-study-tools">
          <button
            type="button"
            className="gallery-icon-button"
            aria-label={zoom ? "Thu nhỏ" : "Phóng to"}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            type="button"
            className="gallery-icon-button"
            aria-label="Đóng ảnh"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="sota-study-lens" data-zoom={zoom}>
          <div>
            <Image src={image} alt={alt} fill sizes="100vw" />
          </div>
        </div>
      </dialog>
    </>
  )
}
