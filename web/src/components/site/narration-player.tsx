"use client"

import { Headphones, Play, RotateCcw, Square } from "lucide-react"
import { type CSSProperties, type ChangeEvent, useEffect, useRef, useState } from "react"

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, "0")}`
}

function readDuration(el: HTMLAudioElement | null): number {
  if (!el) return 0
  return Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0
}

export function NarrationPlayer({
  slug,
  name,
  story,
  compact = false,
}: {
  slug: string
  name: string
  story: string
  compact?: boolean
}) {
  const [playing, setPlaying] = useState(false)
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

  function syncDuration(el: HTMLAudioElement | null) {
    const next = readDuration(el)
    if (next > 0) setDuration(next)
  }

  function stopSpeaking() {
    if (speaking.current) {
      window.speechSynthesis?.cancel()
      speaking.current = false
    }
  }

  async function toggle() {
    const el = audio.current
    if (!el) return
    const n = ++version.current
    if (playing) {
      el.pause()
      stopSpeaking()
      setPlaying(false)
      return
    }
    setNotice("")
    setUsingFallback(false)
    setPlaying(true)
    try {
      el.playbackRate = speed
      const dur = readDuration(el)
      if (dur > 0 && el.currentTime >= dur - 0.15) {
        el.currentTime = 0
        setCurrentTime(0)
      }
      await el.play()
      if (version.current === n) syncDuration(el)
    } catch {
      if (version.current !== n) return
      const vi = window.speechSynthesis?.getVoices().find((v) => /^vi([-_]|$)/i.test(v.lang))
      if (!vi) {
        setPlaying(false)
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
          setPlaying(false)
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
    setPlaying(true)
    void el
      .play()
      .then(() => {
        if (version.current === n) syncDuration(el)
      })
      .catch(() => {
        if (version.current !== n) return
        setPlaying(false)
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

  const pausedMidway =
    !playing && currentTime > 0.2 && (duration === 0 || currentTime < duration - 0.15)
  const expanded = playing || pausedMidway || usingFallback
  const showBar = expanded && !usingFallback && (duration > 0 || currentTime > 0)
  const ratio = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  return (
    <div
      className={compact ? "narration-inline narration-inline--compact" : "narration-inline"}
      data-expanded={expanded}
    >
      <audio
        ref={audio}
        preload="metadata"
        src={`/narration/${slug}.mp3`}
        onLoadedMetadata={(event) => syncDuration(event.currentTarget)}
        onDurationChange={(event) => syncDuration(event.currentTarget)}
        onCanPlay={(event) => syncDuration(event.currentTarget)}
        onTimeUpdate={(event) => {
          setCurrentTime(event.currentTarget.currentTime)
          syncDuration(event.currentTarget)
        }}
        onEnded={() => {
          setPlaying(false)
          const dur = readDuration(audio.current)
          if (dur > 0) setCurrentTime(dur)
        }}
        onError={() => {
          if (!speaking.current) setPlaying(false)
        }}
      />
      <div className="narration-inline__row">
        <button
          type="button"
          className="narration-inline__play"
          onClick={toggle}
          aria-pressed={playing}
        >
          {playing ? (
            <>
              <span className="study-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <Square size={12} aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          ) : pausedMidway ? (
            <>
              <Play size={15} aria-hidden="true" />
              <span>Nghe tiếp</span>
            </>
          ) : (
            <>
              <Headphones size={15} aria-hidden="true" />
              <span>Nghe giới thiệu</span>
            </>
          )}
        </button>

        {expanded && !usingFallback && (
          <>
            <button
              type="button"
              className="narration-inline__icon"
              onClick={replay}
              aria-label="Nghe lại từ đầu"
              title="Nghe lại từ đầu"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
            <select
              aria-label="Tốc độ đọc tiếng Việt"
              value={speed}
              onChange={(event) => {
                const rate = Number(event.target.value)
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
          </>
        )}
      </div>

      {showBar && (
        <div className="narration-inline__bar">
          <span className="study-listen__time">{formatTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration || Math.max(currentTime, 1)}
            step={0.1}
            value={Math.min(currentTime, duration || Math.max(currentTime, 1))}
            aria-label="Tiến độ bản đọc"
            style={{ "--pct": `${ratio}%` } as CSSProperties}
            onChange={scrub}
          />
          <span className="study-listen__time">
            {duration > 0 ? formatTime(duration) : "--:--"}
          </span>
        </div>
      )}

      {notice && <small role="status">{notice}</small>}
    </div>
  )
}
