"use client"

import { Headphones, Play, RotateCcw, Share2, Shuffle, Square } from "lucide-react"
import { useRouter } from "next/navigation"
import { type ChangeEvent, useEffect, useRef, useState } from "react"

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, "0")}`
}

export function StudyControls({
  name,
  slug,
  story,
  others,
}: { slug: string; name: string; story: string; others: string[] }) {
  const router = useRouter()
  const [playing, play] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [usingFallback, setUsingFallback] = useState(false)
  const [notice, setNotice] = useState("")
  const audio = useRef<HTMLAudioElement>(null)
  const speaking = useRef(false)
  const version = useRef(0)

  useEffect(() => {
    const el = audio.current
    return () => {
      version.current++
      el?.pause()
      if (speaking.current) window.speechSynthesis?.cancel()
    }
  }, [])

  function stopSpeaking() {
    if (speaking.current) {
      window.speechSynthesis?.cancel()
      speaking.current = false
    }
  }

  async function listen() {
    const el = audio.current
    if (!el) return
    const n = ++version.current
    if (playing) {
      el.pause()
      stopSpeaking()
      play(false)
      return
    }
    setNotice("")
    setUsingFallback(false)
    play(true)
    try {
      el.playbackRate = speed
      if (duration > 0 && el.currentTime >= duration - 0.15) {
        el.currentTime = 0
        setCurrentTime(0)
      }
      await el.play()
      if (version.current === n && Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration)
      }
    } catch {
      if (version.current !== n) return
      const vi = window.speechSynthesis?.getVoices().find((v) => /^vi([-_]|$)/i.test(v.lang))
      if (!vi) {
        play(false)
        setNotice("Không tải được bản đọc tiếng Việt. Vui lòng thử lại.")
        return
      }
      const speech = new SpeechSynthesisUtterance(`${name}. ${story}`)
      speech.voice = vi
      speech.lang = vi.lang
      speech.rate = speed
      speech.onend = speech.onerror = () => {
        if (n === version.current) {
          speaking.current = false
          setUsingFallback(false)
          play(false)
        }
      }
      speaking.current = true
      setUsingFallback(true)
      window.speechSynthesis.speak(speech)
    }
  }

  function replay() {
    const el = audio.current
    if (!el) return
    const n = ++version.current
    stopSpeaking()
    el.currentTime = 0
    setCurrentTime(0)
    el.playbackRate = speed
    setNotice("")
    play(true)
    void el.play().catch(() => {
      if (version.current !== n) return
      play(false)
      setNotice("Không tải được bản đọc tiếng Việt. Vui lòng thử lại.")
    })
  }

  function scrub(event: ChangeEvent<HTMLInputElement>) {
    const next = Number(event.target.value)
    setCurrentTime(next)
    if (audio.current && Number.isFinite(next)) {
      audio.current.currentTime = next
    }
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: name, url: location.href })
      else {
        await navigator.clipboard.writeText(location.href)
        setNotice("Đã chép liên kết hiện vật.")
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setNotice("Không thể chia sẻ. Bạn có thể sao chép địa chỉ trang.")
    }
  }

  const ratio = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const hasAudioProgress = !usingFallback && (duration > 0 || currentTime > 0)

  return (
    <aside className="study-listen" aria-label="Nghe giới thiệu hiện vật">
      <audio
        ref={audio}
        preload="metadata"
        src={`/narration/${slug}.mp3`}
        onLoadedMetadata={(event) => {
          const nextDuration = event.currentTarget.duration
          if (Number.isFinite(nextDuration) && nextDuration > 0) setDuration(nextDuration)
        }}
        onDurationChange={(event) => {
          const nextDuration = event.currentTarget.duration
          if (Number.isFinite(nextDuration) && nextDuration > 0) setDuration(nextDuration)
        }}
        onCanPlay={(event) => {
          const nextDuration = event.currentTarget.duration
          if (Number.isFinite(nextDuration) && nextDuration > 0) setDuration(nextDuration)
        }}
        onTimeUpdate={(event) => {
          setCurrentTime(event.currentTarget.currentTime)
          const nextDuration = event.currentTarget.duration
          if (Number.isFinite(nextDuration) && nextDuration > 0) setDuration(nextDuration)
        }}
        onEnded={() => {
          play(false)
          if (audio.current && Number.isFinite(audio.current.duration)) {
            setCurrentTime(audio.current.duration)
          }
        }}
        onError={() => {
          if (!speaking.current) play(false)
        }}
      />
      <div className="study-listen__row">
        <button
          type="button"
          className="study-listen__play"
          onClick={listen}
          aria-pressed={playing}
        >
          {playing ? (
            <>
              <span className="study-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <Square size={14} aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          ) : currentTime > 0.2 && duration > 0 && currentTime < duration - 0.15 ? (
            <>
              <Play size={16} aria-hidden="true" />
              <span>Nghe tiếp</span>
            </>
          ) : (
            <>
              <Headphones size={17} aria-hidden="true" />
              <span>Nghe giới thiệu</span>
            </>
          )}
        </button>

        {hasAudioProgress && currentTime > 0.2 && (
          <button
            type="button"
            className="study-listen__icon"
            onClick={replay}
            aria-label="Nghe lại từ đầu"
            title="Nghe lại từ đầu"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        )}

        <select
          aria-label="Tốc độ đọc tiếng Việt"
          value={speed}
          onChange={(e) => {
            const rate = Number(e.target.value)
            setSpeed(rate)
            if (audio.current) audio.current.playbackRate = rate
          }}
        >
          {[0.8, 1, 1.15, 1.3].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            router.push(`/bo-suu-tap/${others[Math.floor(Math.random() * others.length)]}`)
          }
        >
          <Shuffle size={16} aria-hidden="true" />
          Ngẫu nhiên
        </button>
        <button type="button" onClick={share}>
          <Share2 size={16} aria-hidden="true" />
          Chia sẻ
        </button>
      </div>

      {hasAudioProgress && (
        <div className="study-listen__bar">
          <span className="study-listen__time">{formatTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            aria-label="Tiến độ bản đọc"
            style={{ "--pct": `${ratio}%` } as React.CSSProperties}
            onChange={scrub}
          />
          <span className="study-listen__time">{formatTime(duration)}</span>
        </div>
      )}

      {notice && <small role="status">{notice}</small>}
    </aside>
  )
}
