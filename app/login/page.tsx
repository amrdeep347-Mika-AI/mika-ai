"use client";

import LoginBackground from "@/components/auth/LoginBackground";
import LoginHero from "@/components/auth/LoginHero";
import LoginCard from "@/components/auth/LoginCard";

export default function LoginPage() {
  return (
    <main className="relative h-screen w-full overflow-hidden">
      {/* Background */}
      <LoginBackground />

      {/* Main content */}
      <div className="relative z-10 mx-auto h-full w-full max-w-7xl px-6 lg:px-12">
        <div className="grid h-full w-full grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-10">

          {/* LEFT — Hero */}
          <div className="flex h-full min-w-0 items-start justify-center overflow-hidden pt-4">
  <LoginHero />
</div>

          {/* RIGHT — Login / Signup */}
          <div className="flex min-w-0 items-center justify-center">
            <LoginCard />
          </div>

        </div>
      </div>
    </main>
  );
}