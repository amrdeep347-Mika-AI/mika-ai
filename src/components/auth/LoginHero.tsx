"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Brain, Mic } from "lucide-react";

export default function LoginHero() {
  return (
    <div className="relative flex h-[600px] w-full max-w-[560px] flex-col items-center justify-center overflow-visible">
      {/* Main Glow */}
      <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/15 blur-[120px]" />

      {/* Floating Card 1 */}
      <motion.div
        animate={{ y: [0, -12, 0] }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute left-2 top-8 z-30 rounded-2xl border border-cyan-400/20 bg-white/10 px-5 py-3 backdrop-blur-xl"
      >
        <div className="flex items-center gap-2 text-cyan-300">
          <Brain size={18} />

          <span className="text-sm font-semibold">
            AI Brain Active
          </span>
        </div>
      </motion.div>

      {/* Floating Card 2 */}
      <motion.div
        animate={{ y: [0, 12, 0] }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute right-2 top-28 z-30 rounded-2xl border border-cyan-400/20 bg-white/10 px-5 py-3 backdrop-blur-xl"
      >
        <div className="flex items-center gap-2 text-cyan-300">
          <Mic size={18} />

          <span className="text-sm font-semibold">
            Voice Assistant
          </span>
        </div>
      </motion.div>

      {/* Professor Mika */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative z-20 mt-2"
      >
        <Image
          src="/avatars/professor-mika/idle-transparent.png"
          alt="Professor Mika"
          width={380}
          height={380}
          priority
          className="h-auto w-[380px] drop-shadow-[0_25px_90px_rgba(0,220,255,0.45)]"
        />
      </motion.div>

      {/* Bottom Text */}
      <div className="absolute bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-4 text-center">
        <h2 className="text-4xl font-black text-white">
          Welcome Back
        </h2>

        <p className="mt-2 text-base leading-6 text-slate-200">
          Your Personal AI Teacher is waiting.
          <br />
          Continue your learning journey with Professor Mika.
        </p>
      </div>
    </div>
  );
}