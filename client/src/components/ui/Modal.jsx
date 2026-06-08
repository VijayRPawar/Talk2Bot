export default function Modal({ open, title, children, onClose, actions }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="modal-enter relative w-full max-w-md rounded-3xl border border-cyan-500/25 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-6 shadow-2xl shadow-cyan-500/10">
        <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-cyan-500/20 blur-3xl" />
        <h3 className="relative text-xl font-bold text-white">{title}</h3>
        <div className="relative mt-3 text-sm leading-relaxed text-slate-300">{children}</div>
        {actions && <div className="relative mt-6 flex justify-end gap-2">{actions}</div>}
      </div>
    </div>
  );
}
