import { lazy, Suspense, useEffect, useRef, useState } from "react";
import api from "@/services/api";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import { LoginPage } from "@/components/auth/LoginPage";
import { UserMenu } from "@/components/auth/UserMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";

import { AppSidebar } from "@/components/app-sidebar";

const GpuComponent = lazy(() =>
  import("@/feature/Component").then((module) => ({ default: module.Component })),
);
const RamComponent = lazy(() =>
  import("@/feature/RamComponent").then((module) => ({ default: module.RamComponent })),
);
const StorageComponent = lazy(() =>
  import("@/feature/StorageComponent").then((module) => ({ default: module.StorageComponent })),
);
const MotherboardComponent = lazy(() =>
  import("@/feature/MotherboardComponent").then((module) => ({ default: module.MotherboardComponent })),
);
const ProcessorComponent = lazy(() =>
  import("@/feature/ProcessorComponent").then((module) => ({ default: module.ProcessorComponent })),
);
const PsuComponent = lazy(() =>
  import("@/feature/PsuComponent").then((module) => ({ default: module.PsuComponent })),
);
const CoolerComponent = lazy(() =>
  import("@/feature/CoolerComponent").then((module) => ({ default: module.CoolerComponent })),
);
const CabinetComponent = lazy(() =>
  import("@/feature/CabinetComponent").then((module) => ({ default: module.CabinetComponent })),
);
const MonitorComponent = lazy(() =>
  import("@/feature/MonitorComponent").then((module) => ({ default: module.MonitorComponent })),
);
const MyReports = lazy(() =>
  import("@/feature/discrepancy/MyReports").then((module) => ({ default: module.MyReports })),
);
const AdminReports = lazy(() =>
  import("@/feature/discrepancy/AdminReports").then((module) => ({ default: module.AdminReports })),
);
const MarginConfigurator = lazy(() =>
  import("@/feature/margin/MarginConfigurator").then((module) => ({ default: module.MarginConfigurator })),
);

const ACTIVE_CATEGORY_STORAGE_KEY = "product-operations-manager.active-category";
const CATEGORY_IDS = [
  "gpu",
  "ram",
  "storage",
  "motherboard",
  "processor",
  "psu",
  "cooler",
  "cabinet",
  "monitor",
  "my-reports",
  "reports",
  "margins",
];

function getInitialCategory() {
  try {
    const savedCategory = window.localStorage.getItem(ACTIVE_CATEGORY_STORAGE_KEY);
    return CATEGORY_IDS.includes(savedCategory) ? savedCategory : "gpu";
  } catch {
    return "gpu";
  }
}

function App() {
  const [activeCategory, setActiveCategory] = useState(getInitialCategory);
  const [authStatus, setAuthStatus] = useState("checking");
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const authRequestRef = useRef(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_CATEGORY_STORAGE_KEY, activeCategory);
    } catch {
      // Keep category switching available if browser storage is unavailable.
    }
  }, [activeCategory]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++authRequestRef.current;

    api.get("/v1/users/me", { signal: controller.signal })
      .then((response) => {
        if (requestId === authRequestRef.current) {
          const user = response.data?.data?.user ?? null;
          setCurrentUser(user);
          setAuthStatus(user ? "authenticated" : "unauthenticated");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && requestId === authRequestRef.current) {
          setCurrentUser(null);
          setAuthStatus("unauthenticated");
        }
      });

    return () => controller.abort();
  }, []);

  async function handleLogin(credentials) {
    const response = await api.post("/v1/users/login", credentials);
    const user = response.data?.data?.user;
    if (!user) throw new Error("The server did not return the signed-in user.");

    authRequestRef.current += 1;
    setCurrentUser(user);
    setAuthStatus("authenticated");
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await api.get("/v1/users/logout");
      authRequestRef.current += 1;
      setCurrentUser(null);
      setAuthStatus("unauthenticated");
    } catch (error) {
      setLogoutError(getUserFriendlyError(error));
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (authStatus === "checking") {
    return (
      <main className="grid min-h-dvh place-items-center bg-muted/30 p-4">
        <p role="status" className="text-sm text-muted-foreground">Loading…</p>
      </main>
    );
  }

  if (authStatus !== "authenticated") {
    return <LoginPage onLogin={handleLogin} />;
  }

  const isAdmin = currentUser?.role === "admin";
  // "My reports" is only for users, "Reports" and "Margins" only for admins
  const wrongReportsPage = isAdmin
    ? activeCategory === "my-reports"
    : activeCategory === "reports" || activeCategory === "margins";
  const currentView = wrongReportsPage ? "gpu" : activeCategory;

  const title = {
    ram: "RAM",
    storage: "Storage",
    motherboard: "Motherboard",
    processor: "Processor",
    psu: "PSU",
    cooler: "Cooler",
    cabinet: "Cabinet",
    monitor: "Monitor",
    "my-reports": "My reports",
    reports: "Reports",
    margins: "Margins",
  }[currentView] ?? "Graphics Cards";
  const ActiveComponent = {
    gpu: GpuComponent,
    ram: RamComponent,
    storage: StorageComponent,
    motherboard: MotherboardComponent,
    processor: ProcessorComponent,
    psu: PsuComponent,
    cooler: CoolerComponent,
    cabinet: CabinetComponent,
    monitor: MonitorComponent,
    "my-reports": MyReports,
    reports: AdminReports,
    margins: MarginConfigurator,
  }[currentView] ?? GpuComponent;

  return (
    <SidebarProvider>
      <AppSidebar
        activeCategory={currentView}
        onCategoryChange={setActiveCategory}
        isAdmin={isAdmin}
      />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 sm:px-4">
          <SidebarTrigger />
          <h1 className="min-w-0 flex-1 truncate font-semibold">{title}</h1>
          <ThemeToggle />
          <UserMenu
            user={currentUser}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
            logoutError={logoutError}
          />
        </header>
        <div className="mx-auto w-full min-w-0 max-w-screen-2xl flex-1 p-3 sm:p-4 md:p-6">
          <Suspense
            fallback={(
              <div className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
                Loading inventory…
              </div>
            )}
          >
            <ActiveComponent canManage={isAdmin} />
          </Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default App;
