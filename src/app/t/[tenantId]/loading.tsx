import { Scissors, Sparkles } from "lucide-react";

export default function WorkspaceLoading() {
  return (
    <main
      className="workspace-loading"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      <div className="salon-loader">
        <div className="salon-loader-art" aria-hidden="true">
          <div className="salon-loader-orbit" />
          <div className="salon-loader-mark">
            <Scissors size={38} strokeWidth={1.5} />
          </div>
          <span className="salon-loader-spark">
            <Sparkles size={22} strokeWidth={1.5} />
          </span>
        </div>
        <span className="salon-loader-eyebrow">A MOMENT OF CARE</span>
        <h1>A little touch-up…</h1>
        <div role="status" aria-live="polite">
          <span className="sr-only">
            Loading your salon workspace. Please wait.
          </span>
          <div className="salon-loader-messages" aria-hidden="true">
            <p>Making room for a beautiful day.</p>
            <p>Good things deserve a little care.</p>
            <p>Your workspace will be ready shortly.</p>
          </div>
        </div>
        <div className="salon-loader-signature" aria-hidden="true">
          <span />
          salon.
          <span />
        </div>
      </div>
    </main>
  );
}
