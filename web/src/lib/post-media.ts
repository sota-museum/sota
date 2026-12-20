// Resolve server attachments and keep older inline previews readable.
export function splitMedia(value: string) {
  const remote = /\n?\[file:([a-f0-9-]{36}\/[a-f0-9-]{36}\.(webp|txt))\]$/.exec(value)
  if (remote)
    return {
      text: value.slice(0, remote.index),
      media: remote[0].trim(),
      kind: remote[2],
      url:
        (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000") +
        "/api/v1/attachments/" +
        remote[1],
    }
  const match = /\n?\[sota:(webp|txt):([A-Za-z0-9+/]{1,1850}={0,2})\]$/.exec(value)
  if (!match) return { text: value, media: "" }
  try {
    const bytes = atob(match[2])
    if (match[1] === "webp" && !(bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP"))
      return { text: value, media: "" }
    return {
      text: value.slice(0, match.index),
      media: match[0].trim(),
      url: "data:" + (match[1] === "webp" ? "image/webp" : "text/plain") + ";base64," + match[2],
      kind: match[1],
    }
  } catch {
    return { text: value, media: "" }
  }
}
