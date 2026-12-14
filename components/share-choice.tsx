'use client';

/** Shown before the browser's own picker. It explains the difference and recommends, but NEVER chooses a target: the browser asks the learner to pick. */
export function ShareChoice({ onChoose, onCancel }: { onChoose: (hint: 'window' | 'monitor') => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 p-4 sm:p-8" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="share-h" className="surface mx-auto max-w-2xl bg-paper p-6 sm:p-8">
        <h2 id="share-h" className="text-2xl font-bold">What do you want to share?</h2>
        <p className="mt-2 text-muted">Sharing stays on this computer. A picture is taken only when you ask, and you check every picture before it is sent. Your browser will then ask you to pick.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border-2 border-brand p-4">
            <h3 className="text-xl font-bold">One window <span className="text-sm font-bold text-brand-dark">(recommended)</span></h3>
            <p className="mt-1">Shares only one program. Best for a task inside one program, such as Settings, email or a document. Nothing else on your desktop is visible.</p>
            <button type="button" className="btn btn-primary btn-lg mt-3 w-full" onClick={() => onChoose('window')}>Share one window</button>
          </section>
          <section className="rounded-2xl border-2 border-line p-4">
            <h3 className="text-xl font-bold">Entire screen</h3>
            <p className="mt-1">Shows the whole desktop, including the taskbar and Start menu. Best for opening a program or switching between programs.</p>
            <p className="mt-2 rounded-lg bg-note-soft p-2 text-sm"><strong>More is visible:</strong> other windows, notifications and anything open on your screen. Close private things first.</p>
            <button type="button" className="btn btn-lg mt-3 w-full" onClick={() => onChoose('monitor')}>Share my entire screen</button>
          </section>
        </div>
        <button type="button" className="btn mt-5" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
