"use client";

import { usePathname } from "next/navigation";
import AppSidebar from "@/components/utlis/app-sidebar";

export default function LayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <>
      {pathname !== "/login" && <AppSidebar />}

      <div className="min-h-screen pl-0 md:pl-16">
        {children}
      </div>
    </>
  );
}