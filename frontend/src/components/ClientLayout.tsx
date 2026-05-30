"use client";

import { ThemeProvider } from "@/context/ThemeContext";
import Sidebar from "@/components/Sidebar";
import { ReactNode } from "react";

export default function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <Sidebar />
      <main className="flex-1 ml-60 p-6 overflow-y-auto min-h-screen">{children}</main>
    </ThemeProvider>
  );
}
