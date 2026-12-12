import { useState, useEffect, useRef } from "react";
import { createPortal } from 'react-dom';
import { useToast } from "./Toast";

export default function Header({ onMenu, onSearch, admin, onLogout, notifications = [], onMarkNotificationsRead }) {
  const notify = useToast();
  const [showLogout, setLoggingOut] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const unread = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    onSearch(q.trim());
  };

  return (
    <header className="fixed left-0 right-0 top-0 z-30 flex h-16 items-center justify-between bg-surface/85 px-space-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl lg:left-72 lg:px-space-lg">
      <div className="flex max-w-xl flex-1 items-center gap-space-md">
        <button type="button" onClick={onMenu} aria-label="Open menu" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface shadow-sm active:scale-90 lg:hidden">
          <span className="material-symbols-outlined text-[22px]">menu</span>
        </button>

        <form onSubmit={submit} className="group relative w-full max-w-md">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant">search</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search orders, customer, or rider..."
            className="h-10 w-full rounded-full bg-surface-container-lowest pl-10 pr-4 font-body-sm text-body-sm text-on-surface shadow-[0_1px_4px_rgba(0,0,0,0.02)] outline-none transition-all duration-200 placeholder:text-on-surface-variant focus:ring-2 focus:ring-primary-container group-focus-within:shadow-md"
          />
        </form>

        
      </div>
      { showLogout && createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm backdrop-in"
            onClick={() => setLoggingOut(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Cancel Order"
              className="zoom-in flex w-full max-w-[320px] flex-col items-center rounded-2xl bg-white p-5 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
                <svg className="h-6 w-6 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>

              </div>
              <h3 className="text-[18px] font-bold text-gray-900">Log Out?</h3>
              <p className="mb-6 mt-1 text-[13px] text-gray-500">Are you sure you want to log out of your account?</p>
              <div className="flex w-full gap-3">
                <button
                  onClick={() => setLoggingOut(false)}
                  className="flex-1 rounded-xl bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-700 transition-transform active:scale-95"
                >
                  Cancel
                </button>
                <button
                   onClick={onLogout}
                  className="flex-1 rounded-xl bg-red-500 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-transform active:scale-95"
                >
                  Yes, Log out
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}.

      <div className="flex items-center gap-space-md">
        <div className="flex items-center gap-1 rounded-full bg-surface-container-low p-1">
          <div className="relative" ref={ref}>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                const next = !open;
                setOpen(next);
                if (next && onMarkNotificationsRead) onMarkNotificationsRead();
              }}
              className="bell-ring relative flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-surface-container-high hover:text-on-surface active:scale-90"
            >
              <span className="material-symbols-outlined text-[18px]">notifications</span>
              {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-error ring-2 ring-surface-container-low" />}
            </button>
            {open && (
              <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl bg-surface-container-lowest shadow-xl ring-1 ring-black/5">
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="font-label-md text-label-md font-bold">Notifications</span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">{notifications.length}</span>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 pb-4 font-body-sm text-body-sm text-on-surface-variant">No notifications yet</p>
                  ) : notifications.map((n) => (
                    <div key={n.id} className="border-t border-surface-container px-4 py-3">
                      <div className="flex items-start gap-2">
                        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`} />
                        <div className="min-w-0">
                          <p className="font-label-sm text-label-sm font-bold text-on-surface">{n.title}</p>
                          <p className="font-body-sm text-body-sm text-on-surface-variant">{n.message}</p>
                          <p className="mt-0.5 font-label-sm text-[11px] text-on-surface-variant">{new Date(n.at).toLocaleTimeString()}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button type="button" aria-label="Quick actions" onClick={() => notify("Quick actions coming soon", "bolt")} className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-surface-container-high hover:text-on-surface active:scale-90">
            <span className="material-symbols-outlined text-[18px]">bolt</span>
          </button>
        </div>
        <div className="hidden h-6 w-px bg-surface-container-high sm:block" />
        <div className="flex items-center gap-space-sm">
          <div className="hidden text-right sm:block">
            <div className="font-label-md text-label-md font-bold leading-tight text-on-surface">{admin.name}</div>
            <div className="font-label-sm text-label-sm capitalize text-on-surface-variant">{admin.role}</div>
          </div>
          <button type="button" onClick={() => setLoggingOut(true)} aria-label="Log out" title="Log out" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant transition-colors hover:bg-error-container hover:text-error">
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
