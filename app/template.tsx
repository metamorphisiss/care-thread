/** Re-mounts on every navigation, so each page settles in instead of swapping instantly. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="ct-page">{children}</div>
}
