"use client";

import type { InputHTMLAttributes } from "react";
import { LucideIcon } from "lucide-react";
import { FieldError } from "react-hook-form";

interface AuthInputProps {
  label: string;
  placeholder: string;
  icon: LucideIcon;
  type?: string;
  registration: InputHTMLAttributes<HTMLInputElement>;
  error?: FieldError;
}

export default function AuthInput({
  label,
  placeholder,
  icon: Icon,
  type = "text",
  registration,
  error,
}: AuthInputProps) {
  return (
    <div className="space-y-2">

      <label className="text-sm text-slate-300 font-medium">
        {label}
      </label>

      <div
        className={`
          flex
          items-center
          rounded-2xl
          border
          px-4
          bg-white/5
          transition-all
          duration-300

          ${
            error
              ? "border-red-500"
              : "border-white/10 focus-within:border-cyan-400"
          }

          focus-within:shadow-[0_0_20px_rgba(34,211,238,.18)]
        `}
      >

        <Icon
          size={18}
          className="text-cyan-300 mr-3 shrink-0"
        />

        <input
          {...registration}
          type={type}
          placeholder={placeholder}
          className="
            w-full
            bg-transparent
            py-4
            text-white
            placeholder:text-slate-500
            outline-none
            autofill:bg-transparent
          "
        />

      </div>

      {error && (
        <p className="text-red-400 text-xs">
          {error.message}
        </p>
      )}

    </div>
  );
}