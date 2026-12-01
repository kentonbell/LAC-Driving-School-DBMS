import { useEffect, useRef, useState } from "react"
import { call } from "./api"
import {
  day,
  stamp,
  money,
  type services as schoolServices,
} from "./catalog"
import { teaching, type Person, type State } from "./domain"

export type BookingPrefill = {
  staff: string
  service: string
  date: string
  time: string
}
type Reply = {
  message: string
  rows: Record<string, unknown>[]
  retrievedAt?: string
  operation?: string
}
type ChatTurn = {
  id: string
  question: string
  reply?: Reply
  error?: string
}

function ReplyBody({
  reply,
  onBook,
  onSchedule,
  moneyPrices = false,
}: {
  reply: Reply
  onBook?: (prefill: BookingPrefill) => void
  onSchedule?: () => void
  moneyPrices?: boolean
}) {
  return (
    <>
      <p>{reply.message}</p>
      {reply.retrievedAt && (
        <small>Retrieved {stamp(Date.parse(reply.retrievedAt))} Pacific</small>
      )}
      {reply.rows.map((row, i) => (
        <dl className="card" key={i}>
          {Object.entries(row)
            .filter(([key, value]) => !key.endsWith("_id") && value != null)
            .map(([key, value]) => (
              <div className="line" key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>
                  {key.endsWith("_at")
                    ? stamp(Date.parse(String(value))) + " Pacific"
                    : moneyPrices &&
                        (key === "base_price" || key === "package_price")
                      ? money(Number(value))
                      : String(value)}
                </dd>
              </div>
            ))}
          {reply.operation === "find_available_slots" && onBook && (
            <button
              type="button"
              onClick={() => {
                const start = Date.parse(String(row.start_at))
                const time = new Intl.DateTimeFormat("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                  timeZone: "America/Vancouver",
                }).format(start)
                onBook({
                  staff: "staff:" + row.instructor_id,
                  service: String(row.service_id),
                  date: day(start),
                  time,
                })
              }}
            >
              Review booking
            </button>
          )}
        </dl>
      ))}
      {reply.rows.length > 0 &&
        reply.operation !== "find_available_slots" &&
        onSchedule && (
          <button type="button" onClick={onSchedule}>
            Open records
          </button>
        )}
    </>
  )
}

export function WorkspaceChat({
  state,
  user,
  token,
  onBook,
  onSchedule,
}: {
  state: State
  user: Person
  token: string
  onBook: (prefill: BookingPrefill) => void
  onSchedule: () => void
}) {
  const student = user.role === "student"
  const [question, setQuestion] = useState("")
  const [date, setDate] = useState("")
  const [service, setService] = useState(state.catalog[0]?.id ?? "")
  const [selected, setSelected] = useState("")
  const [busy, setBusy] = useState(false)
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [turns, busy])
  async function send(value: string) {
    const text = value.trim()
    if (!text || busy) return
    const id = String(Date.now())
    setBusy(true)
    setQuestion("")
    setTurns((prev) => [...prev, { id, question: text }])
    try {
      const reply = await call<Reply>("chat", token, {
        question: text,
        student: selected,
        date,
        service,
      })
      setTurns((prev) =>
        prev.map((turn) => (turn.id === id ? { ...turn, reply } : turn)),
      )
    } catch (e) {
      const error = (e as Error).message
      setTurns((prev) =>
        prev.map((turn) => (turn.id === id ? { ...turn, error } : turn)),
      )
    } finally {
      setBusy(false)
    }
  }
  const prompts = student
    ? ["My next lesson", "My package balance", "Find availability"]
    : [
        "My teaching schedule",
        "This week’s lesson summary",
        "Selected student’s history",
      ]
  return (
    <article className="card chat">
      <h3>
        {student
          ? "Lesson Assistant"
          : teaching(user)
            ? "Instructor Assistant"
            : "School Assistant"}
      </h3>
      <p>Ask about school information or records available to your account.</p>
      {student ? (
        <div className="actions">
          <label>
            Service{" "}
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              {state.catalog.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Availability date{" "}
            <input
              type="date"
              min={day()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <div className="actions">
          <label>
            Schedule date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Student for history{" "}
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Choose a student</option>
              {state.people
                .filter((p) => p.role === "student")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}
      <div className="actions chips">
        {prompts.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => void send(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <div className="transcript" aria-live="polite">
        {turns.length === 0 && (
          <div className="bubble">
            <p>
              Ask a question below, or use a quick prompt to get started.
            </p>
          </div>
        )}
        {turns.map((turn) => (
          <div key={turn.id}>
            <div className="bubble question">
              <p>{turn.question}</p>
            </div>
            {turn.error ? (
              <div className="bubble" role="alert">
                <p>{turn.error}</p>
              </div>
            ) : turn.reply ? (
              <div className="bubble">
                <ReplyBody
                  reply={turn.reply}
                  onBook={onBook}
                  onSchedule={onSchedule}
                />
              </div>
            ) : (
              <div className="bubble">
                <p>Looking up records…</p>
              </div>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault()
          void send(question)
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question"
          aria-label="Question"
          required
          maxLength={400}
          disabled={busy}
        />
        <button className="primary" disabled={busy || !question.trim()}>
          {busy ? "Sending…" : "Send"}
        </button>
      </form>
    </article>
  )
}

export function PublicAssistant({
  services: _services,
}: {
  services: typeof schoolServices
}) {
  const [question, setQuestion] = useState("")
  const [busy, setBusy] = useState(false)
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [turns, busy])
  async function send(value: string) {
    const text = value.trim()
    if (!text || busy) return
    const id = String(Date.now())
    setBusy(true)
    setQuestion("")
    setTurns((prev) => [...prev, { id, question: text }])
    try {
      const reply = await call<Reply>("public-chat", "", { question: text })
      setTurns((prev) =>
        prev.map((turn) => (turn.id === id ? { ...turn, reply } : turn)),
      )
    } catch (e) {
      const error = (e as Error).message
      setTurns((prev) =>
        prev.map((turn) => (turn.id === id ? { ...turn, error } : turn)),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <article className="card chat">
      <h3>School Assistant</h3>
      <p>
        Ask about hours, services, prices, or policies.{" "}
        <a href="/login">Sign in</a> for help with your records.
      </p>
      <div className="actions chips">
        {["Services and prices", "Hours", "Policies"].map((topic) => (
          <button
            key={topic}
            type="button"
            disabled={busy}
            onClick={() => void send(topic)}
          >
            {topic}
          </button>
        ))}
      </div>
      <div className="transcript" aria-live="polite">
        {turns.length === 0 && (
          <div className="bubble">
            <p>Ask about school hours, prices, packages, or policies.</p>
          </div>
        )}
        {turns.map((turn) => (
          <div key={turn.id}>
            <div className="bubble question">
              <p>{turn.question}</p>
            </div>
            {turn.error ? (
              <div className="bubble" role="alert">
                <p>{turn.error}</p>
              </div>
            ) : turn.reply ? (
              <div className="bubble">
                <ReplyBody reply={turn.reply} moneyPrices />
              </div>
            ) : (
              <div className="bubble">
                <p>Looking up records…</p>
              </div>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault()
          void send(question)
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question"
          aria-label="Question"
          required
          maxLength={400}
          disabled={busy}
        />
        <button className="primary" disabled={busy || !question.trim()}>
          {busy ? "Sending…" : "Send"}
        </button>
      </form>
    </article>
  )
}
