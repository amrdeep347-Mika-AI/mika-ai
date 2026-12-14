"use client";

import HeroBackground from "./HeroBackground";
import HeroContent from "./HeroContent";
import HeroProfessor from "./HeroProfessor";
//import HeroProfessor from "./HeroProfessorPremium";

export default function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 pb-8 sm:pt-32 sm:pb-4">
      <HeroBackground />

      <div className="relative z-10 mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-16">
        <div className="grid min-h-[85vh] items-center gap-10 lg:grid-cols-2 lg:gap-24">
          {/* Left Content */}
          <HeroContent />

          {/* Right Professor */}
          <HeroProfessor />
        </div>
      </div>
    </section>
  );
}