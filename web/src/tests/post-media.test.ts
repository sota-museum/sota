import { splitMedia } from "@/lib/post-media"
import { expect, it } from "vitest"
it("parses hosted photos without exposing paths in the message", () => {
  const key = "a".repeat(36) + "/" + "b".repeat(36) + ".webp"
  const post = splitMedia("Hi\n[file:" + key + "]")
  expect(post.text).toBe("Hi")
  expect(post.url).toContain("/api/v1/attachments/" + key)
})
it("leaves arbitrary external file references as text", () => {
  const text = "[file:https://example.org/file.txt]"
  expect(splitMedia(text)).toEqual({ text, media: "" })
})
it("preserves inline text attachments on older posts", () => {
  expect(splitMedia("[sota:txt:SGk=]").url).toBe("data:text/plain;base64,SGk=")
})
