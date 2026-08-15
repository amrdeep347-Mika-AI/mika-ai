"use client";

import { motion } from "framer-motion";

interface SocialButtonsProps {
  loading: boolean;
  onGoogleLogin: () => void;
}

export default function SocialButtons({
  loading,
  onGoogleLogin,
}: SocialButtonsProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      disabled={loading}
      onClick={onGoogleLogin}
      className="
        relative
        flex
        w-full
        items-center
        justify-center
        gap-3
        overflow-hidden
        rounded-2xl
        border
        border-white/10
        bg-white/5
        py-4
        text-white
        transition
        hover:bg-white/10
      "
    >
      <motion.div
        animate={{
          x: ["-120%", "120%"],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear",
        }}
        className="
          absolute
          inset-y-0
          left-0
          w-20
          skew-x-[-20deg]
          bg-white/10
          blur-sm
        "
      />

      <span className="relative z-10 text-xl font-bold text-cyan-300">
        G
      </span>

      <span className="relative z-10">
        Continue with Google
      </span>

    </motion.button>
  );
}