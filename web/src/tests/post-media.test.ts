import { base64ToBlob, buildSafeHostedAttachmentUrl, splitMedia } from "@/lib/post-media"
import { expect, it } from "vitest"

it("parses hosted photos without exposing paths in the message", () => {
  const key = `${"a".repeat(36)}/${"b".repeat(36)}.webp`
  const post = splitMedia(`Hi\n[file:${key}]`)
  expect(post.text).toBe("Hi")
  expect(post.url).toContain(`/api/v1/attachments/${key}`)
  expect(post.hostedKey).toBe(key)
})

it("extracts hosted attachments even when followed by trailing text", () => {
  const key = `${"c".repeat(36)}/${"d".repeat(36)}.webp`
  const post = splitMedia(`Đầu bài\n[file:${key}]\nCuối bài`)
  expect(post.text).toBe("Đầu bài\nCuối bài")
  expect(post.text).not.toContain("[file:")
  expect(post.hostedKey).toBe(key)
  expect(post.url).toContain(`/api/v1/attachments/${key}`)
})

it("leaves arbitrary external file references as text", () => {
  const text = "[file:https://example.org/file.txt]"
  expect(splitMedia(text)).toEqual({ text, media: "" })
})

it("preserves inline text attachments on older posts", () => {
  const post = splitMedia("[sota:txt:SGk=]")
  expect(post.url).toBe("data:text/plain;base64,SGk=")
  expect(post.inlineBase64).toBe("SGk=")
})

it("rejects unsafe hosted keys and creates safe blobs for valid inline base64", () => {
  expect(buildSafeHostedAttachmentUrl("javascript:alert(1)")).toBeNull()
  expect(buildSafeHostedAttachmentUrl("data:text/html,<script>alert(1)</script>")).toBeNull()
  expect(buildSafeHostedAttachmentUrl("../../etc/passwd.txt")).toBeNull()
  expect(base64ToBlob("SGk=", "txt")).toBeInstanceOf(Blob)
  expect(base64ToBlob("SGk=", "webp")).toBeNull()
})
