"use client"

import { api } from "@/lib/api/client"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"

/** Who is reading: still being checked, a guest, or a signed-in member with the name their entries are signed with. */
export type Viewer =
  | { status: "checking" }
  | { status: "guest" }
  | { status: "member"; id: string; name: string | null }

export function useViewer(): Viewer {
  const [viewer, setViewer] = useState<Viewer>({ status: "checking" })

  useEffect(() => {
    let active = true
    const supabase = createClient()

    let request = 0
    async function identify(userId: string | undefined) {
      const generation = ++request
      if (!userId) {
        if (active) setViewer({ status: "guest" })
        return
      }
      if (active)
        setViewer((known) =>
          known.status === "member" && known.id === userId
            ? known
            : { status: "member", id: userId, name: null }
        )
      try {
        const { data } = await api.me.get()
        if (active && generation === request)
          setViewer({ status: "member", id: data.id, name: data.display_name })
      } catch {
        // The profile could not be read: entries are still signed, only without a name shown here.
      }
    }

    const refresh = () => {
      supabase.auth
        .getSession()
        .then(({ data }) => identify(data.session?.user.id))
        .catch(() => {
          if (active) setViewer({ status: "guest" })
        })
    }
    refresh()
    window.addEventListener("sota-profile", refresh)
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return
      // Deferred: asking for the session again from inside this callback would wait on itself.
      setTimeout(() => void identify(session?.user.id), 0)
    })
    return () => {
      window.removeEventListener("sota-profile", refresh)
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  return viewer
}
