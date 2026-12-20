const HOSTED_KEY_RE = /^([a-f0-9-]{36})\/([a-f0-9-]{36})\.(webp|txt)$/
const BASE64_RE = /^[A-Za-z0-9+/]{1,1850}={0,2}$/

export type MediaKind = "webp" | "txt"

export function buildSafeHostedAttachmentUrl(hostedKey: string | undefined): string | null {
  if (!hostedKey) return null
  const match = HOSTED_KEY_RE.exec(hostedKey)
  if (!match) return null
  try {
    const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
    const parsed = new URL(`/api/v1/attachments/${match[1]}/${match[2]}.${match[3]}`, base)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null
    return parsed.href
  } catch {
    return null
  }
}

export function base64ToBlob(base64: string, kind: MediaKind): Blob | null {
  if (!BASE64_RE.test(base64)) return null
  try {
    const binary = atob(base64)
    if (kind === "webp" && !(binary.startsWith("RIFF") && binary.slice(8, 12) === "WEBP")) {
      return null
    }
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new Blob([bytes], {
      type: kind === "webp" ? "image/webp" : "text/plain;charset=utf-8",
    })
  } catch {
    return null
  }
}

// Resolve server attachments and keep older inline previews readable.
export function splitMedia(value: string): {
  text: string
  media: string
  kind?: MediaKind
  url?: string
  hostedKey?: string
  inlineBase64?: string
} {
  const remote = /\[file:([a-f0-9-]{36}\/[a-f0-9-]{36}\.(webp|txt))\]/.exec(value)
  if (remote) {
    const safeUrl = buildSafeHostedAttachmentUrl(remote[1])
    if (safeUrl) {
      const before = value.slice(0, remote.index)
      const after = value.slice(remote.index + remote[0].length)
      const joined = `${before}\n${after}`.replace(/[ \t]*\n[ \t]*\n+/g, "\n").trim()
      return {
        text: joined,
        media: remote[0],
        kind: remote[2] as MediaKind,
        url: safeUrl,
        hostedKey: remote[1],
      }
    }
  }
  const match = /\n?\[sota:(webp|txt):([A-Za-z0-9+/]{1,1850}={0,2})\]$/.exec(value)
  if (!match) return { text: value, media: "" }
  const kind = match[1] as MediaKind
  try {
    const bytes = atob(match[2])
    if (kind === "webp" && !(bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP"))
      return { text: value, media: "" }
    return {
      text: value.slice(0, match.index),
      media: match[0].trim(),
      url: `data:${kind === "webp" ? "image/webp" : "text/plain"};base64,${match[2]}`,
      kind,
      inlineBase64: match[2],
    }
  } catch {
    return { text: value, media: "" }
  }
}
