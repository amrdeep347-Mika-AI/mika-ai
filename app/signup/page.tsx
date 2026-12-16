"use client";

import LoginBackground from "@/components/auth/LoginBackground";
import LoginHero from "@/components/auth/LoginHero";
import LoginCard from "@/components/auth/LoginCard";

export default function SignupPage() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#040816]">
      <LoginBackground />

      <div className="relative z-10 mx-auto min-h-screen w-full max-w-[1500px] px-4 py-5 sm:px-6 sm:py-8 lg:px-10">
        <div className="grid min-h-[calc(100vh-2.5rem)] w-full grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)] lg:gap-10">
          <div className="hidden min-w-0 items-center justify-center overflow-visible lg:flex">
            <LoginHero />
          </div>

          <div className="flex min-w-0 items-center justify-center">
            <LoginCard initialTab="signup" />
          </div>
        </div>
      </div>
    </main>
  );
}
