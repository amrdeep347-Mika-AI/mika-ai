"use client";

interface LoginTabsProps {
  tab: "login" | "signup";
  setTab: React.Dispatch<
    React.SetStateAction<"login" | "signup">
  >;
}

export default function LoginTabs({
  tab,
  setTab,
}: LoginTabsProps) {
  return (
    <div className="flex rounded-full bg-white/5 p-1">

      <button
        type="button"
        onClick={() => setTab("login")}
        className={`flex-1 rounded-full py-3 transition ${
          tab === "login"
            ? "bg-cyan-500 text-white"
            : "text-slate-300"
        }`}
      >
        Login
      </button>

      <button
        type="button"
        onClick={() => setTab("signup")}
        className={`flex-1 rounded-full py-3 transition ${
          tab === "signup"
            ? "bg-cyan-500 text-white"
            : "text-slate-300"
        }`}
      >
        Sign Up
      </button>

    </div>
  );
}