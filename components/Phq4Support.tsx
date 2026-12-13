'use client'

export function Phq4Support({ eapContact, onDone }: { eapContact: string; onDone: () => void }) {
  return (
    <div className="ct-screen" role="dialog" aria-modal="true" aria-labelledby="ct-support-title">
      <div className="ct-screen-card calm">
        <h2 id="ct-support-title">Support is available</h2>
        <p style={{ marginTop: 14 }}>You told us things have felt heavy lately. You&apos;re not alone.</p>
        <a className="ct-call" href="tel:14416">
          Tele-MANAS 14416
        </a>
        <p style={{ marginTop: 6, fontSize: 15 }}>Free, confidential, 24 hours.</p>
        <p style={{ marginTop: 16, fontWeight: 800 }}>{eapContact}</p>
        <div className="ct-actions">
          <button className="button button-dark" onClick={onDone}>
            Continue to dashboard
          </button>
        </div>
      </div>
    </div>
  )
}
