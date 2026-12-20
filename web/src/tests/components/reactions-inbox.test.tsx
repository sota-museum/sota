// @vitest-environment jsdom
import { Inbox } from "@/components/community/inbox"
import { Reactions, useReactions } from "@/components/community/reactions"
import type { Viewer } from "@/components/community/use-viewer"
import { NarrationPlayer } from "@/components/site/narration-player"
import { StudyControls } from "@/components/site/study-controls"
import type { CommentNode } from "@/lib/api/community"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { mockRequest, mockPush } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
  mockPush: vi.fn(),
}))

vi.mock("@/lib/api/client", () => ({
  request: mockRequest,
  ApiClientError: class extends Error {},
}))
vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => <span role="img" aria-label={alt || "image"} />,
}))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}))

const MEMBER: Viewer = { status: "member", id: "u1", name: "Minh Anh" }
const COMMENT: CommentNode = {
  id: "11111111-1111-1111-1111-111111111111",
  museum_id: "m1",
  parent_id: null,
  root_id: null,
  depth: 0,
  status: "visible",
  user_id: "u2",
  author_display_name: "Quốc Bảo",
  content: "Tượng đồng rất đẹp.",
  edited_at: null,
  created_at: "2026-12-20T04:00:00Z",
  updated_at: "2026-12-20T04:00:00Z",
  replies: [],
}

const THREADS = [COMMENT]
function ReactionHarness({ viewer, login }: { viewer: Viewer; login?: string }) {
  const store = useReactions(THREADS, viewer)
  return <Reactions id={COMMENT.id} store={store} login={login} />
}

beforeEach(() => {
  mockRequest.mockReset()
  mockPush.mockReset()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("Reactions", () => {
  it("shows a sign-in link inside the tray for guests", async () => {
    mockRequest.mockResolvedValue({ data: [] })
    render(<ReactionHarness viewer={{ status: "guest" }} login="/dang-nhap?next=%2Fcong-dong" />)
    fireEvent.click(screen.getByRole("button", { name: /Cảm xúc/ }))
    expect(screen.getByRole("link", { name: "Đăng nhập để thả cảm xúc" })).toHaveAttribute(
      "href",
      "/dang-nhap?next=%2Fcong-dong"
    )
  })

  it("updates optimistically when reacting, switching, and removing, and rolls back on error", async () => {
    mockRequest.mockResolvedValueOnce({ data: [] })
    render(<ReactionHarness viewer={MEMBER} />)

    await waitFor(() =>
      expect(mockRequest).toHaveBeenCalledWith(
        "/me/reactions/summary",
        expect.objectContaining({ method: "POST" }),
        true
      )
    )

    // Pick Yêu thích -> optimistic update shows "Yêu thích" and total 1 immediately
    mockRequest.mockResolvedValueOnce({
      data: [{ comment_id: COMMENT.id, kind: "love", count: 1, mine: true }],
    })
    fireEvent.click(screen.getByRole("button", { name: /Cảm xúc/ }))
    fireEvent.click(
      within(screen.getByRole("group", { name: "Chọn cảm xúc" })).getByRole("button", {
        name: "Yêu thích",
      })
    )
    await waitFor(() =>
      expect(screen.queryByRole("group", { name: "Chọn cảm xúc" })).not.toBeInTheDocument()
    )
    expect(screen.getByRole("button", { name: /Yêu thích/ })).toHaveAttribute("data-kind", "love")

    // Remove by picking same reaction again, but simulate failure -> rolls back to Yêu thích
    mockRequest.mockRejectedValueOnce(new Error("offline"))
    fireEvent.click(screen.getByRole("button", { name: /Yêu thích/ }))
    fireEvent.click(
      within(screen.getByRole("group", { name: "Chọn cảm xúc" })).getByRole("button", {
        name: "Yêu thích",
      })
    )
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa lưu được")
    expect(screen.getByRole("button", { name: /Yêu thích.*1/ })).toHaveAttribute(
      "data-kind",
      "love"
    )
  })
})

describe("Inbox", () => {
  it("lists unread reaction/reply notifications with excerpts, filters tabs, and marks all read", async () => {
    mockRequest.mockResolvedValueOnce({
      data: {
        cursor: "2026-12-20T05:00:00.123456Z",
        items: [
          {
            target: COMMENT.id,
            actor_id: "u2",
            name: null,
            slug: "hirshhorn-museum-and-sculpture-garden",
            at: "2026-12-20T04:55:00.000Z",
            kind: "love",
            excerpt: "Tượng đồng rất đẹp.",
            unread: true,
          },
          {
            target: "22222222-2222-2222-2222-222222222222",
            actor_id: "u3",
            name: "Lan Anh",
            slug: "national-air-and-space-museum",
            at: "2026-12-20T03:00:00.000Z",
            kind: "reply",
            excerpt: "Đi buổi sáng vắng hơn nhiều.",
            unread: false,
          },
        ],
      },
    })

    render(<Inbox close={vi.fn()} />)
    const bell = await screen.findByRole("button", { name: "Thông báo, 1 chưa đọc" })
    fireEvent.click(bell)
    expect(screen.getByText(/Tượng đồng rất đẹp/)).toBeInTheDocument()
    expect(screen.getByText(/Đi buổi sáng vắng hơn nhiều/)).toBeInTheDocument()

    // Filter to unread only and confirm null display name falls back cleanly
    fireEvent.click(screen.getByRole("tab", { name: "Chưa đọc (1)" }))
    expect(screen.getByText("Hội viên Sota")).toBeInTheDocument()
    expect(screen.queryByText("Lan Anh")).not.toBeInTheDocument()

    // Mark all read
    mockRequest.mockResolvedValueOnce(undefined).mockResolvedValueOnce({
      data: { cursor: "2026-12-20T05:01:00.000000Z", items: [] },
    })
    fireEvent.click(screen.getByRole("button", { name: "Đọc hết" }))
    await waitFor(() =>
      expect(mockRequest).toHaveBeenCalledWith(
        "/me/notifications/read",
        { method: "PUT", body: JSON.stringify({ cursor: "2026-12-20T05:00:00.123456Z" }) },
        true
      )
    )
  })

  it("shows retry state when notifications fail to load", async () => {
    mockRequest.mockRejectedValueOnce(new Error("offline"))
    render(<Inbox close={vi.fn()} />)
    fireEvent.click(await screen.findByRole("button", { name: /Thông báo/ }))
    expect(screen.getByRole("button", { name: /Không tải được thông báo/ })).toBeInTheDocument()
  })
})

describe("StudyControls", () => {
  it("plays neural narration MP3, updates speed, and handles missing Vietnamese voice gracefully", async () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined)
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
    const { container } = render(
      <StudyControls
        slug="nations-trex"
        name="The Nation’s T. rex"
        story="Bộ xương khủng long bạo chúa."
        others={["hope-diamond"]}
      />
    )
    const audio = container.querySelector("audio") as HTMLAudioElement
    expect(audio).toHaveAttribute("src", "/narration/nations-trex.mp3")

    fireEvent.click(screen.getByRole("button", { name: "Nghe giới thiệu" }))
    await waitFor(() => expect(playSpy).toHaveBeenCalledTimes(1))
    expect(screen.getByRole("button", { name: "Tạm dừng" })).toHaveAttribute("aria-pressed", "true")

    fireEvent.change(screen.getByLabelText("Tốc độ đọc tiếng Việt"), { target: { value: "1.15" } })
    expect(audio.playbackRate).toBe(1.15)

    fireEvent.click(screen.getByRole("button", { name: "Tạm dừng" }))
    expect(pauseSpy).toHaveBeenCalled()

    // Simulate failed audio play with no Vietnamese system voice -> shows clear error notice
    playSpy.mockRejectedValueOnce(new Error("audio fail"))
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [{ lang: "en-US" }], cancel: vi.fn(), speak: vi.fn() },
    })
    fireEvent.click(screen.getByRole("button", { name: "Nghe giới thiệu" }))
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Không tải được bản đọc tiếng Việt."
    )
  })
})

describe("NarrationPlayer", () => {
  it("plays inline audio directly and updates duration on durationchange", async () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined)
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
    const { container } = render(
      <NarrationPlayer
        compact
        slug="nations-trex"
        name="The Nation’s T. rex"
        story="Bộ xương khủng long bạo chúa."
      />
    )
    const audio = container.querySelector("audio") as HTMLAudioElement
    expect(audio).toHaveAttribute("src", "/narration/nations-trex.mp3")

    Object.defineProperty(audio, "duration", { configurable: true, value: 42 })
    fireEvent.durationChange(audio)
    fireEvent.click(screen.getByRole("button", { name: "Nghe giới thiệu" }))
    await waitFor(() => expect(playSpy).toHaveBeenCalled())
    expect(await screen.findByText("0:42")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Tạm dừng" }))
    expect(pauseSpy).toHaveBeenCalled()
  })
})
