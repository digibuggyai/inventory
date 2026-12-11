import { useEffect, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, LogOut } from "lucide-react";

export function UserMenu({ user, onLogout, isLoggingOut = false, logoutError = "" }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const displayName = user?.name?.trim() || user?.email || "User";
  const initial = Array.from(displayName)[0]?.toUpperCase() || "U";

  useEffect(() => {
    if (!isOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={menuRef} className="relative ml-auto shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? "account-menu" : undefined}
        aria-label={`Account: ${displayName}`}
        onClick={() => setIsOpen((open) => !open)}
        className="flex max-w-56 items-center gap-2 rounded-full p-1.5 pr-2 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-100 text-base font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200"
        >
          {initial}
        </span>
        <span className="hidden max-w-36 truncate text-sm font-medium sm:block">
          {displayName}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          id="account-menu"
          className="absolute right-0 top-full z-50 mt-2 w-48 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
          >
            {isLoggingOut ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            {isLoggingOut ? "Signing out…" : "Sign out"}
          </button>
          {logoutError && (
            <p role="alert" className="px-3 pb-2 pt-1 text-xs text-destructive">
              {logoutError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
