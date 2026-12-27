/**
 * The internship journey: apply, interview, answer. Every step is done signed in as that member, through the same
 * functions the pages use, so it checks the code and the live security rules together. No emails are sent.
 */
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"
import { applicationIdOf, APPLICATIONS, buildApplication, saveApplication, stageUpdate } from "../../Interns/applications"
import { answerInterview, interviewId, INTERVIEWS, proposeInterview, watchInterviews } from "../../Interns/interviews"
import { buildMeetingAvailableDates } from "../../Interns/interviewSlots"
import { loadBookings } from "../../Interns/internCalendar"
import { callLink, ONLINE, placeText } from "../../shared/calendar/meetingPlace"
import { matchForHost, matchForIntern } from "../../Interns/internMatch"
import { APPLY_RULES } from "../../Interns/internModel"
import { buildSummary, DEFAULT_SHARE, summaryAsProfile } from "../../Interns/sharing/sharing"
import { answerInvite } from "../../messages/service"
import { loadHostInterviews } from "../../mos/services/ecosystemEvents"
import { INTERNS, INTERNSHIPS } from "../cast"
import { expect, firstFrom, refused } from "../run"

const [person] = INTERNS
const [job] = INTERNSHIPS
const STAGE = "Contacted/Interview"
const NO_SCORES = { academic: 0, bigInternScore: 0, professionalPresentation: 0, professionalSkills: 0, workExperience: 0, lastUpdated: null, updatedAt: null }

/** Two times a host could offer: 7 and 8 days from now. */
export function offer(now = new Date()) {
  const day = (n) => { const d = new Date(now); d.setDate(d.getDate() + n); d.setHours(0, 0, 0, 0); return d }
  const slot = (n, start, end) => ({ date: day(n), timeSlots: [{ start, end }], timeZone: "Africa/Johannesburg", status: "available" })
  return [slot(7, "10:00", "10:30"), slot(8, "14:00", "14:30")]
}
const CALL = "https://meet.google.com/sim-test-run" // made up: nobody opens it
const propose = ({ host, intern, applicationId }, slots) => proposeInterview({
  applicationId, internId: intern.uid, internName: person.name, sponsorId: host.uid, userId: host.uid, hostName: job.host,
  purpose: "Simulated interview", location: placeText({ kind: ONLINE, link: CALL }), note: "Simulated interview", slots, timeZone: "Africa/Johannesburg",
}, host.db)
const inviteFor = ({ intern, applicationId }, status) => firstFrom((cb) => watchInterviews(intern.uid, cb, intern.db),
  (list) => list.some((i) => i.docId === interviewId(applicationId) && i.status === status), "The interview didn't reach the intern's My Messages.")
  .then((list) => list.find((i) => i.docId === interviewId(applicationId)))
const messagesTo = async ({ host }) => (await getDocs(query(collection(host.db, "messages"), where("to", "==", host.uid)))).docs.map((d) => d.data()).filter((m) => m.type === "inbox") // not the sender's own copy

export const INTERNSHIP = {
  id: "internship",
  title: "Internship: from applying to an interview",
  sides: { host: job.host, intern: person.name, stranger: "Someone else" },
  steps: [
    { id: "profile", who: "intern", title: "Saves a profile and a short summary", run: async ({ intern }) => {
      await setDoc(doc(intern.db, "internProfiles", intern.uid), { ...person.profile, simulated: true })
      await setDoc(doc(intern.db, "internSummaries", intern.uid), buildSummary(intern.uid, person.profile, { listed: false, showFullName: false }))
    } },
    { id: "post", who: "host", title: "Posts an internship", run: async (ctx) => {
      ctx.requestId = `${ctx.host.uid}-job`
      await setDoc(doc(ctx.host.db, "internApplicationsV2", ctx.requestId), { ...job.request, userId: ctx.host.uid, simulated: true })
      return job.title
    } },
    { id: "match", who: "intern", title: "Sees it as a match, with the same percentage the host sees", run: async (ctx) => {
      const request = (await getDoc(doc(ctx.intern.db, "internApplicationsV2", ctx.requestId))).data()
      const summary = (await getDoc(doc(ctx.host.db, "internSummaries", ctx.intern.uid))).data()
      expect(request && summary, "The internship or the intern's summary couldn't be read back.")
      const mine = matchForIntern(person.profile, request).score
      const theirs = matchForHost(request, summaryAsProfile(summary)).score
      expect(mine === theirs, `The intern sees ${mine}% and the host sees ${theirs}%.`)
      expect(mine >= APPLY_RULES.minMatch, `The match is ${mine}%, too low to apply.`)
      ctx.request = request
      return `${mine}% on both sides`
    } },
    { id: "apply", who: "intern", title: "Applies", run: async (ctx) => {
      const { application } = buildApplication({
        internId: ctx.intern.uid, sponsorId: ctx.host.uid, profile: person.profile, choices: DEFAULT_SHARE, accountEmail: "", request: ctx.request, scores: NO_SCORES,
        job: { applicationId: ctx.requestId, smseName: job.host, internshipRole: job.title, stipend: "not specified", startDate: job.request.internshipRequest.startDate },
      })
      await saveApplication(application, ctx.intern.db)
      ctx.applicationId = applicationIdOf(ctx.host.uid, ctx.intern.uid)
    } },
    { id: "received", who: "host", title: "Sees the application, with no contact details the intern didn't share", run: async ({ host, intern }) => {
      const rows = (await getDocs(query(collection(host.db, APPLICATIONS), where("sponsorId", "==", host.uid)))).docs.map((d) => d.data())
      const mine = rows.find((r) => r.applicantId === intern.uid)
      expect(mine, "The application isn't in the host's list.")
      expect(mine.applicantName === person.name && mine.applicantEmail === "Not shared", "The host sees the wrong details.")
      return `${mine.applicantName}, ${mine.matchAnalysis.overallScore}% match`
    } },
    { id: "propose", who: "host", title: "Moves it to an interview and offers two times", run: async (ctx) => {
      const availabilities = offer()
      const change = stageUpdate({ stage: STAGE, userId: ctx.host.uid, userRole: "owner", note: "Simulated interview", availabilities })
      await updateDoc(doc(ctx.host.db, APPLICATIONS, ctx.applicationId), change)
      await propose(ctx, buildMeetingAvailableDates(change.availableDates, "", "Africa/Johannesburg"))
    } },
    { id: "invited", who: "intern", title: "Finds both times in My Messages and the interview on the calendar", run: async (ctx) => {
      ctx.invite = await inviteFor(ctx, "pending")
      expect(ctx.invite.availableDates.length === 2, `My Messages shows ${ctx.invite.availableDates.length} times, not 2.`)
      expect(callLink(ctx.invite) === CALL, "The video link didn't reach the intern.")
      expect((await loadBookings(ctx.intern.uid, ctx.intern.db)).length === 1, "The interview isn't on the intern's calendar.")
    } },
    { id: "waiting", who: "host", title: "Sees it on the calendar as waiting for the intern", run: async ({ host }) => {
      const [event] = await loadHostInterviews(host.uid, host.db)
      expect(event, "The interview isn't on the host's calendar.")
      expect(event.status === "waiting for the intern" && event.with === person.name, `The calendar says "${event.status}" with "${event.with}".`)
    } },
    { id: "stranger", who: "stranger", title: "Can't open, answer or replace any of it", alone: true, run: async ({ stranger, host, intern, applicationId }) => {
      const at = (name, id) => doc(stranger.db, name, id)
      await refused(() => getDoc(at(INTERVIEWS, interviewId(applicationId))), "Opening the interview")
      await refused(() => getDoc(at(APPLICATIONS, applicationId)), "Opening the application")
      await refused(() => getDoc(at("internProfiles", intern.uid)), "Opening the intern's profile")
      await refused(() => updateDoc(at(INTERVIEWS, interviewId(applicationId)), { status: "cancelled", meetingStatus: "cancelled" }), "Answering the interview")
      await refused(() => propose({ host: { ...host, db: stranger.db }, intern, applicationId }, []), "Proposing times as the host")
      return "5 attempts, all refused"
    } },
    { id: "tamper", who: "intern", title: "Can't change what the host proposed", alone: true, run: async ({ intern, applicationId }) => {
      await refused(() => updateDoc(doc(intern.db, INTERVIEWS, interviewId(applicationId)), { status: "scheduled", meetingStatus: "scheduled", title: "Changed" }), "Changing the title")
    } },
    { id: "accept", who: "intern", title: "Accepts the second time", run: async (ctx) => {
      const slot = [...ctx.invite.availableDates].sort((a, b) => new Date(a.date) - new Date(b.date))[1]
      ctx.accepted = slot
      const { told } = await answerInvite({ invite: ctx.invite, slot, me: ctx.intern.uid, name: person.name, fromEmail: null }, ctx.intern.db)
      expect(told, "The answer is saved, but the message to the host failed.")
    } },
    { id: "booked", who: "host", title: "Sees it accepted, at the right time, and gets a message", run: async (ctx) => {
      const [event] = await loadHostInterviews(ctx.host.uid, ctx.host.db)
      expect(event?.status === "accepted", `The calendar says "${event?.status || "nothing"}".`)
      expect(event.time === "14:00" && +event.date === +new Date(ctx.accepted.date), `The calendar shows ${event.time}, not the accepted time.`)
      expect((await messagesTo(ctx)).some((m) => /confirmed/i.test(m.subject)), "No confirmation in the host's My Messages.")
      return event.date.toLocaleString("en-ZA", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    } },
    { id: "twice", who: "intern", title: "Can't answer the same interview twice", alone: true, run: async (ctx) => {
      try { await answerInterview({ id: interviewId(ctx.applicationId), reason: "Changed my mind" }, ctx.intern.db) } catch (e) {
        expect(/already been answered/.test(e.message), `Unclear message: "${e.message}"`)
        return
      }
      throw new Error("A second answer was accepted.")
    } },
    { id: "again", who: "host", title: "Offers a new time, which clears the old answer", run: async (ctx) => {
      await propose(ctx, buildMeetingAvailableDates(offer().slice(0, 1), "", "Africa/Johannesburg"))
      const saved = (await getDoc(doc(ctx.host.db, INTERVIEWS, interviewId(ctx.applicationId)))).data()
      expect(saved.status === "pending" && !saved.scheduledDate, "The old accepted time is still there.")
    } },
    { id: "decline", who: "intern", title: "Declines with a reason", run: async (ctx) => {
      const { told } = await answerInvite({ invite: await inviteFor(ctx, "pending"), reason: "I write an exam that week", me: ctx.intern.uid, name: person.name, fromEmail: null }, ctx.intern.db)
      expect(told, "The answer is saved, but the message to the host failed.")
    } },
    { id: "declined", who: "host", title: "Gets the reason, and it leaves both calendars", run: async (ctx) => {
      expect((await messagesTo(ctx)).some((m) => /declined/i.test(m.subject) && m.content.includes("exam")), "The reason isn't in the host's My Messages.")
      expect(!(await loadHostInterviews(ctx.host.uid, ctx.host.db)).length, "The declined interview is still on the host's calendar.")
      expect(!(await loadBookings(ctx.intern.uid, ctx.intern.db)).length, "The declined interview is still on the intern's calendar.")
    } },
  ],
}
