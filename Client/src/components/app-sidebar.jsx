import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  CircuitBoard,
  Cpu,
  Fan,
  Flag,
  Gpu,
  HardDrive,
  MemoryStick,
  Monitor,
  Percent,
  Plug2,
} from "lucide-react";
import { MonitorPc } from "@/components/icons/monitor-pc";

import logo from "../assets/logo.svg";

const categories = [
  { id: "gpu", label: "Graphics Cards", Icon: Gpu },
  { id: "ram", label: "RAM", Icon: MemoryStick },
  { id: "storage", label: "Storage", Icon: HardDrive },
  { id: "motherboard", label: "Motherboard", Icon: CircuitBoard },
  { id: "processor", label: "Processor", Icon: Cpu },
  { id: "psu", label: "PSU", Icon: Plug2 },
  { id: "cooler", label: "Cooler", Icon: Fan },
  { id: "cabinet", label: "Cabinet", Icon: MonitorPc },
  { id: "monitor", label: "Monitor", Icon: Monitor },
];

export function AppSidebar({ activeCategory, onCategoryChange, isAdmin = false }) {
  return (
    <Sidebar>
      {/* header */}
      <SidebarHeader>
        <div className="flex gap-4 items-center mt-2 px-3">
          <img src={logo} alt="logo" width={50} className="dark:invert dark:mix-blend-screen" />
          <span className="text-lg">Digibuggy</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Components</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {categories.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={activeCategory === id}
                    onClick={() => onCategoryChange(id)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* users track the reports they raised, admins review everyone's */}
        <SidebarGroup>
          <SidebarGroupLabel>Reports</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeCategory === (isAdmin ? "reports" : "my-reports")}
                  onClick={() => onCategoryChange(isAdmin ? "reports" : "my-reports")}
                >
                  <Flag aria-hidden="true" />
                  <span>{isAdmin ? "Reports" : "My reports"}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* only admins set the price margin for each category */}
        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Settings</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={activeCategory === "margins"}
                    onClick={() => onCategoryChange("margins")}
                  >
                    <Percent aria-hidden="true" />
                    <span>Margins</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
