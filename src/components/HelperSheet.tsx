"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { useData } from "./DataProvider";
import { Modal } from "./ui";

interface Login {
  url: string;
  username: string;
  password: string;
}

/** The outside assistant's own limited login: make it, see what it changed, shut it. */
export function HelperSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useData();
  const [state, setState] = useState<{ created: string | null; log: { at: string; text: string }[] } | null>(null);
  const [login, setLogin] = useState<Login | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/helper")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setState)
      .catch(() => toast("לא הצלחתי לטעון את הגישה"));
  }, [open, toast]);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    try {
      const r = await fetch("/api/helper", { method });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setLogin(method === "POST" ? d : null);
      setState((s) => ({ log: s?.log ?? [], created: method === "POST" ? new Date().toISOString() : null }));
      if (method === "DELETE") toast("הגישה בוטלה", { tone: "success" });
    } catch {
      toast("זה לא עבד. אפשר לנסות שוב");
    }
    setBusy(false);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("הועתק ✓", { tone: "success" });
    } catch {
      toast("ההעתקה לא עבדה. אפשר לסמן ולהעתיק ידנית");
    }
  }

  const when = (iso: string) =>
    new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <Modal open={open} onClose={onClose} title="גישה לעוזר (Instinct)">
      <div className="space-y-4 text-sm leading-relaxed">
        <p className="text-muted">
          כניסה נפרדת ומוגבלת: העוזר יכול לראות משימות, להוסיף, לסמן בוצע ולהעביר. הוא לא יכול למחוק, לשנות הגדרות או
          לראות רוטינות. זו לא הסיסמה שלך.
        </p>
        {login && (
          <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-slate-800">
            <div className="font-bold">מופיע רק עכשיו. להדביק בכספת של Instinct, ולא בצ׳אט.</div>
            {(
              [
                ["אתר", login.url],
                ["Username", login.username],
                ["Password", login.password],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex items-center gap-2">
                <span className="w-20 shrink-0 font-bold">{label}</span>
                <code dir="ltr" className="min-w-0 flex-1 truncate rounded-lg bg-white px-2 py-1.5 text-left">
                  {value}
                </code>
                <button onClick={() => void copy(value)} className="rounded-lg bg-white p-2" aria-label={`העתקת ${label}`}>
                  <Copy size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void call("POST")}
            disabled={busy || !state}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-bold text-white disabled:opacity-50"
          >
            <KeyRound size={17} />
            {state?.created ? "סיסמה חדשה (הישנה תפסיק)" : "יצירת כניסה לעוזר"}
          </button>
          {state?.created && (
            <button
              onClick={() => void call("DELETE")}
              disabled={busy}
              className="rounded-xl bg-red-50 px-4 py-3 font-bold text-red-600 disabled:opacity-50"
            >
              ביטול הגישה
            </button>
          )}
        </div>
        {state && (
          <div>
            <div className="mb-1 font-bold">{state.created ? `הגישה פעילה מ-${when(state.created)}` : "הגישה סגורה"}</div>
            {state.log.length ? (
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {state.log.map((e, i) => (
                  <li key={i} className="px-3 py-2">
                    <span className="me-2 text-xs text-muted">{when(e.at)}</span>
                    {e.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">עוד לא שינה כלום.</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
