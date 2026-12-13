'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import FlipCard from './rb/FlipCard'
import FolderFloat from './rb/FolderFloat'
import AccordionGallery from './rb/AccordionGallery'
import ParticleText from './rb/ParticleText'
import AnimatedContent from './rb/AnimatedContent'
import dynamic from 'next/dynamic'

const Lottie = dynamic(() => import('lottie-react').then((m) => m.Lottie), { ssr: false })

/* ---------- three threads: flip to see what each one asks and how it is read ---------- */

type ThreadKey = 'sleep' | 'psych-load' | 'body'

const THREADS: Array<{
  key: ThreadKey
  name: string
  line: string
  gradient: string
  asks: string[]
  often: string
  drift: string
}> = [
  {
    key: 'sleep',
    name: 'Sleep',
    line: 'Hours and how well you slept',
    gradient: 'linear-gradient(150deg, #2B2F8F 0%, #3D47C4 55%, #5560DE 100%)',
    asks: ['Hours slept last night', 'How well you slept, 1 to 5'],
    often: 'Every day, in the morning check-in.',
    drift: 'Fewer hours or worse quality than your usual, for most of a week.',
  },
  {
    key: 'psych-load',
    name: 'Psychological load',
    line: 'Strain, balance and mood',
    gradient: 'linear-gradient(150deg, #4B3BC8 0%, #7A4FD8 55%, #A061DB 100%)',
    asks: ['Strain today, 0 to 10', 'Work-life balance, weekly', 'PHQ-4, every two weeks'],
    often: 'Strain daily, the rest on a slower rhythm.',
    drift: 'Strain or balance sitting above your usual, week over week.',
  },
  {
    key: 'body',
    name: 'Body signals',
    line: 'Resting heart rate and blood pressure',
    gradient: 'linear-gradient(150deg, #7A3FB8 0%, #B44C9E 55%, #E0508A 100%)',
    asks: ['Resting heart rate', 'Blood pressure, when you have it'],
    often: 'Whenever you have a reading, from a wearable or by hand.',
    drift: 'Resting heart rate climbing past your usual range. Very high blood pressure opens a safety screen at once.',
  },
]

/** Built-in icons. Line art on a frosted disc, with one small looping motion each. */
function ThreadSvg({ k }: { k: ThreadKey }) {
  if (k === 'sleep')
    return (
      <svg viewBox="0 0 120 120" className="ct-ticon ct-ticon-sleep" aria-hidden="true">
        <path className="ct-moon" d="M74 28a34 34 0 1 0 22 52A28 28 0 0 1 74 28Z" fill="#fff" />
        <g fill="#fff">
          <path className="ct-star ct-star-1" d="M30 30l2.4 5.6L38 38l-5.6 2.4L30 46l-2.4-5.6L22 38l5.6-2.4Z" />
          <path className="ct-star ct-star-2" d="M92 22l1.6 3.8L97.4 27.4l-3.8 1.6L92 32.8l-1.6-3.8L86.6 27.4l3.8-1.6Z" />
          <circle className="ct-star ct-star-3" cx="98" cy="52" r="3" />
        </g>
      </svg>
    )
  if (k === 'psych-load')
    return (
      <svg viewBox="0 0 120 120" className="ct-ticon ct-ticon-load" aria-hidden="true">
        <path d="M20 82a40 40 0 0 1 80 0" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="10" strokeLinecap="round" />
        <path d="M20 82a40 40 0 0 1 58-35.6" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
        <g className="ct-needle">
          <path d="M60 82 L84 56" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </g>
        <circle cx="60" cy="82" r="8" fill="#fff" />
      </svg>
    )
  return (
    <svg viewBox="0 0 120 120" className="ct-ticon ct-ticon-body" aria-hidden="true">
      <path
        className="ct-heart"
        d="M60 96S22 74 22 48a19 19 0 0 1 38-6 19 19 0 0 1 38 6c0 26-38 48-38 48Z"
        fill="#fff"
        fillOpacity=".18"
        stroke="#fff"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        className="ct-ecg"
        d="M14 62h26l6-12 8 26 8-34 6 20h38"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Drop a Lottie file at public/lottie/threads/<key>.json (sleep, psych-load, body) and that card uses it.
 * No file, or a broken one, and the built-in SVG stays.
 */
function ThreadIcon({ k }: { k: ThreadKey }) {
  const [data, setData] = useState<object | null>(null)
  useEffect(() => {
    let alive = true
    fetch(`/lottie/threads/${k}.json`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && typeof j === 'object' && 'layers' in j && setData(j))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [k])
  return (
    <div className="ct-ticon-disc">
      {data ? (
        <div className="ct-ticon-lottie">
          <Lottie src={data} loop autoplay />
        </div>
      ) : (
        <ThreadSvg k={k} />
      )}
    </div>
  )
}

function ThreadFront({ t, i }: { t: (typeof THREADS)[number]; i: number }) {
  return (
    <div className="ct-thread-front" style={{ background: t.gradient }}>
      <span className="ct-thread-num">Thread {i + 1} of 3</span>
      <ThreadIcon k={t.key} />
      <h3>{t.name}</h3>
      <p className="ct-thread-line">{t.line}</p>
      <span className="ct-thread-hint">Tap or drag to flip</span>
    </div>
  )
}

function ThreadBack({ t }: { t: (typeof THREADS)[number] }) {
  return (
    <div className="ct-thread-back">
      <h3>{t.name}</h3>
      <dl>
        <div>
          <dt>What we ask</dt>
          <dd>
            <ul>
              {t.asks.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt>How often</dt>
          <dd>{t.often}</dd>
        </div>
        <div>
          <dt>What counts as drift</dt>
          <dd>{t.drift}</dd>
        </div>
      </dl>
    </div>
  )
}

export function ThreadCards() {
  return (
    <AnimatedContent className="ct-thread-grid" distance={60} stagger={0.12} duration={0.9} tilt={6} blur={6}>
      {THREADS.map((t, i) => (
        <FlipCard
          key={t.name}
          className="ct-thread-card"
          ariaLabel={`${t.name}. Flip to see what CareThread asks and how it reads it.`}
          front={<ThreadFront t={t} i={i} />}
          back={<ThreadBack t={t} />}
          height={400}
          radius={28}
          background="#fff"
          color="#1E2724"
          shadowColor="#3D47C4"
          shadowOpacity={0.32}
          tiltMax={8}
          glareOpacity={0.18}
        />
      ))}
    </AnimatedContent>
  )
}

/* ---------- privacy: pick who is looking, the folder shows exactly what they get ---------- */

const AUDIENCES = [
  {
    id: 'hr',
    tab: 'HR',
    label: 'What HR receives',
    sub: 'Team totals only',
    items: ['Team status', 'Team trends', 'Participation rate', 'Team actions'],
    never: 'names, anyone’s answers, health values or safety alerts',
  },
  {
    id: 'research',
    tab: 'Researchers',
    label: 'What researchers see',
    sub: 'Pseudonymised IDs',
    items: ['Participant ID', 'Pattern state', 'Confidence', 'Safety flags', 'Data quality'],
    never: 'your name, email, team or employer',
  },
  {
    id: 'you',
    tab: 'You',
    label: 'What you see',
    sub: 'Only your own data',
    items: ['Your check-ins', 'Your usual', 'Your week', 'Why this state', 'Safety screens'],
    never: 'anyone else’s data, or how you compare to them',
  },
] as const

export function AudienceFolder() {
  const [who, setWho] = useState<(typeof AUDIENCES)[number]['id']>('hr')
  const [narrow, setNarrow] = useState(false)
  useEffect(() => setNarrow(window.innerWidth < 560), [])
  const a = AUDIENCES.find((x) => x.id === who)!
  return (
    <div className="ct-folder-wrap">
      <div className="ct-folder-tabs" role="tablist" aria-label="Who is looking">
        {AUDIENCES.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={x.id === who}
            className={x.id === who ? 'on' : ''}
            onClick={() => setWho(x.id)}
          >
            {x.tab}
          </button>
        ))}
      </div>
      <div className="ct-folder-stage" role="tabpanel" aria-label={a.label}>
        {/* remount per audience so the folder closes and springs open with the new papers */}
        <FolderFloat
          key={a.id}
          items={[...a.items]}
          label={a.label}
          sublabel={a.sub}
          trigger="click"
          defaultOpen
          closeOnSelect={false}
          folderColor="#3D47C4"
          frontColor="#5560DE"
          paperColor="#F4F3FE"
          itemColor="#FFFFFF"
          itemTextColor="#1D2154"
          labelColor="#FFFFFF"
          width={250}
          height={180}
          spread={narrow ? 130 : 220}
          lift={34}
        />
      </div>
      <p className="ct-folder-note">Never in this folder: {a.never}.</p>
    </div>
  )
}

/* ---------- choose your view: the real dashboards ---------- */

const VIEWS = [
  { image: '/views/you.svg', label: 'For you: your pattern, in plain view', link: '/sign-in#you', alt: 'The employee dashboard' },
  { image: '/views/hr.svg', label: 'For HR: teams, never people', link: '/sign-in#hr', alt: 'The HR Hub' },
  { image: '/views/research.svg', label: 'For research: the cohort, in context', link: '/sign-in#research', alt: 'The research overview' },
]

export function ViewsGallery() {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const sync = () => setPhone(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  // On phones an accordion has no room to open, so the three views stack as plain image cards.
  if (phone)
    return (
      <div className="ct-views-stack">
        {VIEWS.map((v) => (
          <Link key={v.link} href={v.link} className="ct-view-card">
            <img src={v.image} alt={v.alt} />
            <span>{v.label}</span>
          </Link>
        ))}
      </div>
    )
  return (
    <AnimatedContent distance={50} duration={0.9} scale={0.97} blur={8}>
      <AccordionGallery
        className="ct-views"
        items={VIEWS}
        defaultIndex={0}
        orientation="horizontal"
        height={480}
        radius={26}
        gap={14}
        expandRatio={0.62}
        grayscale={false}
        overlayColor="#1D2154"
        accentColor="#E0508A"
        tilt={6}
        parallax={0.3}
      />
    </AnimatedContent>
  )
}

/* ---------- closing: scattered points that settle into a pattern ---------- */

export function ClosingParticles() {
  const [font, setFont] = useState<string | null>(null)
  const [size, setSize] = useState(120)
  useEffect(() => {
    // next/font gives the display face a generated family name; read it from the CSS variable
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim()
    setFont(fam || 'system-ui, sans-serif')
    const w = window.innerWidth
    setSize(w < 560 ? 46 : w < 980 ? 78 : 118)
  }, [])
  return (
    <div className="ct-particles">
      {font && (
        <ParticleText
          text="Find your pattern."
          fontFamily={font}
          fontWeight={700}
          fontSize={size}
          color="#C9CCF5"
          highlightColor="#E0508A"
          highlightMode="motion"
          particleSize={2}
          density={3}
          intro="gather"
          trigger="mount"
          pointerRepel={1}
          repelRadius={90}
          clickBurst
          glow
        />
      )}
    </div>
  )
}

export function ClosingCta({ onNew }: { onNew: () => void }) {
  return (
    <div className="ct-closing-cta">
      <Link className="ct-today-btn ct-closing-btn" href="/sign-in#you">
        Start my check-in
      </Link>
      <button className="ct-closing-link" onClick={onNew}>
        New here? Set up in a minute
      </button>
    </div>
  )
}
