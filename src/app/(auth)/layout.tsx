import "../globals.css";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-transparent to-fuchsia-500/20" />
      <div className="absolute inset-0 backdrop-blur-3xl" />
      <div className="relative z-10 flex w-full max-w-lg flex-col gap-6 px-6 py-12">
        {children}
      </div>
    </section>
  );
}
