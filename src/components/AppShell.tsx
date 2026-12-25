"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Monitor,
  Moon,
  MoreHorizontal,
  Plus,
  Rows3,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import { useData } from "./DataProvider";
import { Celebration, Kbd, Modal, Sheet, Toasts, cn, useTheme, type ThemeChoice } from "./ui";
import { TaskDialog } from "./TaskDialog";
import { SpaceDialog } from "./SpaceDialog";
import { ChatWidget } from "./ChatWidget";
import { NotificationsButton } from "./NotificationsButton";
import { CommandPalette } from "./CommandPalette";
import { QuickAdd } from "./QuickAdd";
import { TaskActionsSheet } from "./TaskActions";
import { PasteTasks } from "./PasteTasks";
import { HelperSheet } from "./HelperSheet";
import { WallpaperSheet } from "./WallpaperSheet";
import { CalendarSyncSheet } from "./CalendarSyncSheet";

const MAIN_LINKS = [
  { href: "/", label: "היום", icon: Home },
  { href: "/all", label: "הכול", icon: Rows3 },
  { href: "/calendar", label: "יומן", icon: CalendarDays },
  { href: "/focus", label: "פוקוס", icon: Target },
] as const;

const THEME_OPTIONS: { key: ThemeChoice; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { key: "light", label: "בהיר", icon: Sun },
  { key: "dark", label: "כהה", icon: Moon },
  { key: "auto", label: "לפי המכשיר", icon: Monitor },
];

const iconBtn = "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink active:bg-slate-100";

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    spaces,
    toasts,
    dismissToast,
    celebration,
    setPaletteOpen,
    quickAddOpen,
    setQuickAddOpen,
    chatOpen,
    setChatOpen,
    openPaste,
  } = useData();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [calSyncOpen, setCalSyncOpen] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [theme, setTheme] = useTheme();

  // "?paste=…" (e.g. from an iPhone Shortcut that dictates) opens the paste sheet with that text
  useEffect(() => {
    const url = new URL(window.location.href);
    const text = url.searchParams.get("paste");
    if (text === null) return;
    url.searchParams.delete("paste");
    window.history.replaceState(null, "", url.pathname + url.search);
    openPaste(text);
  }, [openPaste]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.reload(); // the session cookie is gone, so the login screen shows up
  }

  const currentSpace = spaces.find((s) => pathname === `/space/${s.id}`);
  const phoneTitle = currentSpace?.name ?? MAIN_LINKS.find((l) => l.href === pathname)?.label ?? "מרחב";
  const inAll = pathname === "/all" || !!currentSpace;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-5 sm:py-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold" aria-label="מרחב, להיום">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white"
              style={currentSpace ? { backgroundColor: currentSpace.color } : undefined}
            >
              <Layers size={17} aria-hidden />
            </span>
            <span className="hidden text-[17px] lg:inline">מרחב</span>
          </Link>

          {/* phone: just the page name */}
          <div className="min-w-0 flex-1 truncate ps-1 text-lg font-semibold sm:hidden">{phoneTitle}</div>

          {/* computer */}
          <nav className="hidden min-w-0 flex-1 items-center gap-1 sm:flex" aria-label="ניווט ראשי">
            {MAIN_LINKS.map(({ href, label, icon: Icon }) => {
              const active = href === "/all" ? inAll : pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[15px] font-medium transition-colors",
                    active ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  <Icon size={17} aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden h-10 shrink-0 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-sm text-muted transition-colors hover:border-slate-300 hover:text-ink sm:flex lg:w-56"
            aria-label="חיפוש"
          >
            <Search size={16} aria-hidden />
            <span className="hidden flex-1 text-start lg:inline">חיפוש</span>
            <span className="hidden items-center gap-0.5 lg:flex">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <button
            onClick={() => setQuickAddOpen(true)}
            className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-600 sm:flex"
          >
            <Plus size={17} aria-hidden />
            משימה
          </button>
          <button onClick={() => setChatOpen(true)} className={cn(iconBtn, "max-sm:hidden")} aria-label="לשאול את הסוכן" title="לשאול את הסוכן">
            <Sparkles size={18} />
          </button>
          <NotificationsButton />
          <button onClick={() => setMenuOpen(true)} className={iconBtn} aria-label="עוד" title="עוד">
            <MoreHorizontal size={20} />
          </button>
        </div>
      </header>

      <main className="pb-nav mx-auto w-full max-w-7xl flex-1 px-3 pt-4 sm:px-5 sm:pt-5">{children}</main>

      {/* phone: thumb-reach bottom bar */}
      {!chatOpen && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
          aria-label="ניווט ראשי"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1 pt-1">
            <BottomItem href="/" label="היום" icon={Home} active={pathname === "/"} />
            <BottomItem href="/all" label="הכול" icon={Rows3} active={inAll} />
            <div className="flex justify-center">
              <button
                onClick={() => setQuickAddOpen(true)}
                className="mb-1 flex h-12 w-14 items-center justify-center rounded-2xl bg-primary text-white transition-transform active:scale-95"
                aria-label="משימה חדשה"
              >
                <Plus size={26} />
              </button>
            </div>
            <BottomItem href="/calendar" label="יומן" icon={CalendarDays} active={pathname === "/calendar"} />
            <BottomItem label="חיפוש" icon={Search} active={false} onClick={() => setPaletteOpen(true)} />
          </div>
        </nav>
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="עוד">
        <div className="px-2 pb-2">
          <div className="mb-2 text-sm font-bold text-muted">ערכת צבעים</div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTheme(key)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-sm font-bold transition",
                  theme === key ? "border-primary bg-primary-soft text-primary" : "border-line text-slate-600",
                )}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
          </div>
          <MenuRow
            icon={<Target size={19} />}
            label="פוקוס: משימה אחת בכל פעם"
            onClick={() => {
              setMenuOpen(false);
              router.push("/focus");
            }}
          />
          <MenuRow
            icon={<Sparkles size={19} />}
            label="לשאול את הסוכן"
            onClick={() => {
              setMenuOpen(false);
              setChatOpen(true);
            }}
          />
          <MenuRow
            icon={<Smartphone size={19} />}
            label="תוכנית היום על מסך הנעילה"
            onClick={() => {
              setMenuOpen(false);
              setWallpaperOpen(true);
            }}
          />
          <MenuRow
            icon={<KeyRound size={19} />}
            label="גישה לעוזר (Instinct)"
            onClick={() => {
              setMenuOpen(false);
              setHelperOpen(true);
            }}
          />
          <MenuRow
            icon={<CalendarDays size={19} />}
            label="היומן של מרחב באייפון"
            onClick={() => {
              setMenuOpen(false);
              setCalSyncOpen(true);
            }}
          />
          <MenuRow icon={<LogOut size={19} />} label="יציאה" onClick={logout} />
        </div>
      </Sheet>
      {wallpaperOpen && <WallpaperSheet open onClose={() => setWallpaperOpen(false)} />}
      {calSyncOpen && <CalendarSyncSheet open onClose={() => setCalSyncOpen(false)} />}
      {helperOpen && <HelperSheet open onClose={() => setHelperOpen(false)} />}

      <Modal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} title="משימה חדשה">
        <QuickAdd autoFocus spaceId={currentSpace?.id} onAdded={() => setQuickAddOpen(false)} />
        <p className="mt-3 text-xs leading-relaxed text-muted">
          כותבים במשפט אחד, והמערכת מבינה לבד תאריך, שעה, עדיפות ו-#תחום. למשל: ״לשלם ארנונה ביום ראשון חשוב #בית״.
        </p>
        <button
          onClick={() => {
            setQuickAddOpen(false);
            openPaste();
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 text-sm font-bold text-primary active:bg-slate-50"
        >
          <ClipboardList size={17} />
          הרבה משימות? הכל בהודעה אחת
        </button>
      </Modal>
      <PasteTasks />

      <ChatWidget />
      <TaskDialog />
      <SpaceDialog />
      <CommandPalette />
      <TaskActionsSheet />
      <Celebration nonce={celebration} />
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function MenuRow({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-start text-base font-medium active:bg-slate-100">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">{icon}</span>
      {label}
    </button>
  );
}

function BottomItem({
  href,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  href?: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  active: boolean;
  onClick?: () => void;
}) {
  const cls = cn(
    "relative flex flex-col items-center gap-0.5 py-1.5 text-xs font-medium transition-transform active:scale-95",
    active ? "text-primary" : "text-slate-500",
  );
  const body = (
    <>
      <span className={cn("flex h-8 w-12 items-center justify-center rounded-full transition", active && "bg-primary-soft")}>
        <Icon size={21} strokeWidth={active ? 2.4 : 2} />
      </span>
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={cls} aria-current={active ? "page" : undefined}>
      {body}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {body}
    </button>
  );
}
