/**
 * Signs in the made-up members beside the admin (24 Dec 2026). Each has its own connection held in memory only, so the
 * admin stays signed in as themselves and nothing is left in the browser.
 */
import { deleteApp, initializeApp } from "firebase/app"
import { inMemoryPersistence, initializeAuth, signInWithCustomToken } from "firebase/auth"
import { getFirestore } from "firebase/firestore"
import { auth, firebaseConfig } from "../firebaseConfig"

export async function call(path, body) {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch(`/api/simulator/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const answer = await r.json().catch(() => null)
  if (!r.ok || !answer?.success) throw Object.assign(new Error(answer?.error || "The simulator's server didn't answer."), { code: answer?.code, problems: answer?.problems || [] })
  return answer
}

export async function openSession() {
  const { run, people } = await call("start", {})
  const apps = []
  const close = async () => {
    await Promise.all(apps.map((a) => deleteApp(a).catch(() => {})))
    await call("finish", { run })
  }
  try {
    const members = {}
    for (const [who, { uid, token }] of Object.entries(people)) {
      const app = initializeApp(firebaseConfig, `sim-${run}-${who}`)
      apps.push(app)
      await signInWithCustomToken(initializeAuth(app, { persistence: inMemoryPersistence }), token)
      members[who] = { uid, db: getFirestore(app) }
    }
    return { run, members, close }
  } catch (error) {
    await close().catch(() => {}) // the leftovers button covers a clean-up that fails too
    throw error
  }
}
