'use client';
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark } from "../components/Logo";
import { OrbitArt } from "../components/OrbitArt";
import Threads from "../components/Threads";
import { OnboardingOverlay } from "../components/OnboardingOverlay";
import { useAppState } from "../lib/store";
import { ClosingCta, ClosingParticles, AudienceFolder, ThreadCards, ViewsGallery } from "../components/HomeSections";

const DOORS = [
  {
    hash: "you",
    label: "For you",
    title: "Your pattern, in plain view.",
    text: "A 20-second daily check-in. See how sleep, load and body signals move against your own usual.",
    cta: "Start my check-in",
    className: "clay-card",
  },
  {
    hash: "hr",
    label: "For HR",
    title: "Teams, never people.",
    text: "See which teams may need support, with privacy masking for small groups. No names, ever.",
    cta: "Open HR Hub",
    className: "dark-card",
  },
  {
    hash: "research",
    label: "For research",
    title: "The cohort, in context.",
    text: "Pseudonymised participants, states, confidence and the safety queue.",
    cta: "Open research",
    className: "",
  },
];

const STEPS = [
  ["Check in daily", "About 20 seconds: last night's sleep, how it felt, and today's strain."],
  ["Learn your usual", "After four weeks, CareThread knows your own normal range. No comparisons with anyone else."],
  ["Read the week", "A signal becomes a pattern only when it stays outside your usual in 2 of 3 weeks."],
  ["Take one small step", "A practical suggestion, and a safety screen straight away if a reading needs care."],
];

const PROMISES = [
  ["No labels", "You see pattern shifts against your own usual. Nothing is ever labelled or diagnosed."],
  ["No names for HR", "HR sees team totals only. Your check-ins and any safety alerts never reach HR."],
  ["No small-team exposure", "A team with fewer than 15 people reporting is hidden, and left out of every org total."],
  ["No silent risks", "High blood pressure or heavy PHQ-4 answers open a safety screen straight away."],
];

export default function Page() {
  const router = useRouter();
  const [isOnboarding, setIsOnboarding] = useState(false);
  const [, actions] = useAppState();

  return (
    <main className="landing">
      {isOnboarding && (
        <OnboardingOverlay
          onComplete={(profile) => {
            actions.setProfile("newuser", profile);
            actions.setEmployee("newuser");
            router.push("/employee");
          }}
          onCancel={() => setIsOnboarding(false)}
        />
      )}

      <header className="topbar ct-home-nav">
        <Link className="ct-nav-brand" href="/">
          <LogoMark /> <span>CareThread</span>
        </Link>
        <nav className="ct-home-links" aria-label="Page sections">
          <a href="#how">How it works</a>
          <a href="#privacy">Privacy</a>
          <a href="#orgs">For organisations</a>
        </nav>
        <Link className="button button-dark ct-signin-btn" href="/sign-in">
          Sign in
        </Link>
      </header>

      <section className="hero ct-hero">
        <div className="ct-hero-threads" aria-hidden="true">
          <Threads color={[0.24, 0.28, 0.77]} amplitude={1.4} distance={0.35} enableMouseInteraction />
        </div>
        <div className="hero-copy">
          <h1 className="ct-hero-title">Track the pattern, not the label.</h1>
          <p className="hero-sub">
            A daily check-in that shows how your sleep, psychological load and body signals move together, read against
            your own usual.
          </p>
          <div className="ct-hero-actions">
            <Link className="button button-dark ct-hero-primary" href="/sign-in#you">
              Start my check-in
            </Link>
            <a className="button button-light" href="#how">
              See how it works
            </a>
          </div>
          <p className="ct-hero-note">
            Signing in for a team? <Link href="/sign-in#hr">HR Hub</Link> or <Link href="/sign-in#research">research</Link>.
          </p>
        </div>
        <div className="ct-braid-card">
          <OrbitArt />
        </div>
      </section>

      <section className="ct-home-section" id="how">
        <h2 className="ct-section-title">How it works</h2>
        <ol className="ct-steps">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="step">
              <span className="ct-step-node" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ct-home-section">
        <div className="ct-section-head">
          <h2 className="ct-section-title">Three threads, read together</h2>
          <p className="ct-lead">
            One bad night means little. CareThread looks for the moment two or three of these drift from your usual at
            the same time, and stay there. Flip a card to see what each one asks.
          </p>
        </div>
        <ThreadCards />
        <p className="ct-small ct-areas-note">Lab results appear as context only and are never scored.</p>
      </section>

      <section className="ct-trust" id="privacy">
        <div className="ct-trust-inner">
          <div>
            <h2 className="ct-section-title">Built so your employer never sees you.</h2>
            <ul className="ct-promises">
              {PROMISES.map(([title, text]) => (
                <li key={title} className="ct-never-card">
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <AudienceFolder />
        </div>
      </section>

      <section className="ct-home-section" id="orgs">
        <div className="ct-section-head">
          <h2 className="ct-section-title">Choose your view</h2>
          <p className="ct-lead">The same data, read three ways. Hover a view to open it, then click to sign in.</p>
        </div>
        <ViewsGallery />
        <div className="ct-view-links">
          {DOORS.map((d) => (
            <Link key={d.hash} href={`/sign-in#${d.hash}`} className="ct-view-link">
              <span>{d.label}</span>
              <strong>{d.cta}</strong>
            </Link>
          ))}
        </div>
      </section>

      <section className="ct-closing" aria-label="Get started">
        <ClosingParticles />
        <ClosingCta onNew={() => setIsOnboarding(true)} />
        <p className="ct-small ct-home-disclaimer">Research prototype with synthetic data. Not a diagnostic device.</p>
      </section>
    </main>
  );
}
