"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Mail,
  Lock,
  Phone,
  User,
  Eye,
  EyeOff,
} from "lucide-react";

import { useRouter } from "next/navigation";

import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import LoginTabs from "./LoginTabs";
import SocialButtons from "./SocialButtons";
import AuthInput from "./AuthInput";
import PasswordStrength from "./PasswordStrength";

import { signIn, signUp } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const signupSchema = z
  .object({
    firstName: z
      .string()
      .min(2, "First name is required"),

    lastName: z
      .string()
      .min(2, "Last name is required"),

    email: z
      .string()
      .email("Enter a valid email"),

    phone: z
      .string()
      .min(10, "Enter a valid phone"),

    password: z
      .string()
      .min(
        8,
        "Password must contain at least 8 characters"
      ),

    confirmPassword: z.string(),
  })
  .refine(
    (data) =>
      data.password === data.confirmPassword,
    {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    }
  );

type SignupForm = z.infer<
  typeof signupSchema
>;

export default function LoginCard({
  initialTab = "login",
}: {
  initialTab?: "login" | "signup";
} = {}) {
  const router = useRouter();

  function routeAfterAuth() {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect");
      if (
        redirectTo &&
        redirectTo.startsWith("/") &&
        !redirectTo.startsWith("//")
      ) {
        router.push(redirectTo);
        router.refresh();
        return;
      }

      if (localStorage.getItem("mika_learning_preferences")) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
    }
    router.push("/onboarding");
    router.refresh();
  }

  const [tab, setTab] = useState<
    "login" | "signup"
  >(initialTab);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab !== "signup" && requestedTab !== "login") return;
    const timer = window.setTimeout(() => {
      setTab(requestedTab);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const [loading, setLoading] =
    useState(false);

  const [loginError, setLoginError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [loginEmail, setLoginEmail] =
    useState("");

  const [
    loginPassword,
    setLoginPassword,
  ] = useState("");

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<SignupForm>({
    resolver: zodResolver(signupSchema),
  });

  const password =
    useWatch({ control, name: "password" }) || "";

  // LOGIN HANDLER
const handleContinue = async () => {
  try {
    setLoading(true);
    setLoginError("");
    setSuccess("");

    if (!loginEmail.trim()) {
      setLoginError("Please enter your email address.");
      return;
    }

    if (!loginPassword) {
      setLoginError("Please enter your password.");
      return;
    }

    const { error } = await signIn(
      loginEmail.trim(),
      loginPassword
    );

    if (error) {
      console.error("Login error:", error);
      setLoginError(error.message);
      return;
    }

    // Login successful
    routeAfterAuth();

  } catch (err) {
    console.error("Login error:", err);
    setLoginError("Something went wrong. Please try again.");
  } finally {
    setLoading(false);
  }
};

  async function handleForgotPassword() {
    if (!loginEmail.trim()) {
      setLoginError("Enter your email first so we can send the reset link.");
      return;
    }
    setLoading(true);
    setLoginError("");
    setSuccess("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(loginEmail.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    if (resetError) {
      setLoginError(resetError.message);
      return;
    }
    setSuccess("Password reset link sent. Check your email.");
  }

  async function handleGoogleLogin() {
    const redirectOrigin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";

    const nextPath =
      typeof window !== "undefined" &&
      localStorage.getItem("mika_learning_preferences")
        ? "/dashboard"
        : "/onboarding";

    await supabase.auth.signInWithOAuth({
      provider: "google",

      options: {
        redirectTo: `${redirectOrigin}/auth/callback?next=${encodeURIComponent(
          nextPath
        )}`,
      },
    });
  }

  async function onSignup(
    data: SignupForm
  ) {
    try {
      setLoading(true);
      setLoginError("");
      setSuccess("");

      const firstName = data.firstName.trim();
      const lastName = data.lastName.trim();

      const { error } = await signUp(
        data.email.trim(),
        data.password,
        {
          first_name: firstName,
          last_name: lastName,
          full_name: `${firstName} ${lastName}`.trim(),
          phone: data.phone.trim(),
        }
      );

      if (error) {
        setLoginError(error.message);
        return;
      }

      setSuccess(
        "Account created successfully. Please verify your email."
      );

      reset();

      setTab("login");
    } catch (err) {
      console.error(err);

      setLoginError(
        "Unable to create account."
      );
    } finally {
      setLoading(false);
    }
  }
    return (
    <motion.div
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6 }}
      className={`w-full ${tab === "signup" ? "max-w-[560px]" : "max-w-[460px]"} rounded-[28px] border border-cyan-400/15 bg-[#081321]/90 px-5 py-6 shadow-[0_25px_90px_rgba(0,0,0,.45)] backdrop-blur-3xl sm:px-7 sm:py-7`}
    >
      {/* Header */}

      <h2 className="text-3xl font-black tracking-tight text-white">
        {tab === "login"
          ? "Welcome Back 👋"
          : "Create Account"}
      </h2>

      <p
  className={
    tab === "signup"
      ? "mt-0.5 text-xs text-slate-400"
      : "mt-1 text-sm text-slate-400"
  }
>
        {tab === "login"
          ? "Continue your learning journey."
          : "Join Mika AI and start learning smarter."}
      </p>

      {/* Tabs */}

      <div
  className={
    tab === "signup"
      ? "mt-6"
      : "mt-6"
  }
>
  <LoginTabs
          tab={tab}
          setTab={setTab}
        />
      </div>

      {/* Error */}

      {loginError && (
        <motion.div
          initial={{
            opacity: 0,
            y: -10,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          className="
            mt-3
            rounded-xl
            border
            border-red-500/30
            bg-red-500/10
            p-3
            text-sm
            text-red-300
          "
        >
          {loginError}
        </motion.div>
      )}

      {/* Success */}

      {success && (
        <motion.div
          initial={{
            opacity: 0,
            y: -10,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          className="
            mt-3
            rounded-xl
            border
            border-green-500/30
            bg-green-500/10
            p-3
            text-sm
            text-green-300
          "
        >
          {success}
        </motion.div>
      )}

      <div
  className={
    tab === "signup"
      ? "mt-3 space-y-2.5"
      : "mt-6 space-y-4"
  }
>

{/* LOGIN FORM */}

{tab === "login" && (
  <>
    {/* Email Address */}

    <AuthInput
      label="Email Address"
      placeholder="Enter your email"
      icon={Mail}
      registration={{
        value: loginEmail,
        onChange: (
          e: React.ChangeEvent<HTMLInputElement>
        ) => setLoginEmail(e.target.value),
      }}
    />

    {/* Password */}

    <div className="mt-3">

      <label className="text-sm font-medium text-slate-300">
        Password
      </label>

      <div
        className="
          mt-2
          flex
          items-center
          rounded-2xl
          border
          border-white/10
          bg-white/5
          px-4
          transition-all
          duration-300
          focus-within:border-cyan-400
          focus-within:shadow-[0_0_20px_rgba(34,211,238,.18)]
        "
      >

        <Lock
          size={18}
          className="mr-3 shrink-0 text-cyan-300"
        />

        <input
          type={
            showPassword
              ? "text"
              : "password"
          }
          value={loginPassword}
          onChange={(e) =>
            setLoginPassword(e.target.value)
          }
          placeholder="Enter password"
          className="
            w-full
            bg-transparent
            py-4
            text-sm
            text-white
            placeholder:text-slate-500
            outline-none
            autofill:bg-transparent
          "
        />

        <button
          type="button"
          onClick={() =>
            setShowPassword(!showPassword)
          }
          className="ml-3 shrink-0"
        >
          {showPassword ? (
            <EyeOff
              size={18}
              className="text-slate-400"
            />
          ) : (
            <Eye
              size={18}
              className="text-slate-400"
            />
          )}
        </button>

      </div>

      {/* Forgot Password */}

      <div className="mt-3 flex justify-end">

        <button
          type="button"
          onClick={handleForgotPassword}
          className="
            text-sm
            text-cyan-300
            transition
            hover:text-cyan-200
            hover:underline
          "
        >
          Forgot Password?
        </button>

      </div>

    </div>

    {/* LOGIN BUTTON */}

    <motion.button
      type="button"
      onClick={handleContinue}
      disabled={loading}
      whileHover={{
        scale: loading ? 1 : 1.01,
      }}
      whileTap={{
        scale: loading ? 1 : 0.98,
      }}
      className="
        mt-4
        flex
        h-12
        w-full
        items-center
        justify-center
        rounded-2xl
        bg-gradient-to-r
        from-cyan-400
        via-blue-500
        to-blue-600
        text-sm
        font-semibold
        text-white
        shadow-lg
        shadow-cyan-500/10
        transition-all
        duration-300
        hover:brightness-110
        disabled:cursor-not-allowed
        disabled:opacity-60
      "
    >
      {loading ? "Signing In..." : "Login"}
    </motion.button>

  </>
)}

        {/* SIGNUP FORM */}

        {tab === "signup" && (
          <form
            onSubmit={handleSubmit(onSignup)}
            className="space-y-2.5"
          >

            {/* First Name + Last Name */}

            <div className="grid grid-cols-2 gap-3">

              <AuthInput
                label="First Name"
                placeholder="First name"
                icon={User}
                registration={register(
                  "firstName"
                )}
                error={errors.firstName}
              />

              <AuthInput
                label="Last Name"
                placeholder="Last name"
                icon={User}
                registration={register(
                  "lastName"
                )}
                error={errors.lastName}
              />

            </div>

            {/* Email */}

            <AuthInput
              label="Email Address"
              placeholder="Enter your email"
              icon={Mail}
              registration={register(
                "email"
              )}
              error={errors.email}
            />

            {/* Phone */}

            <AuthInput
              label="Phone Number"
              placeholder="+91 9876543210"
              icon={Phone}
              registration={register(
                "phone"
              )}
              error={errors.phone}
            />

            {/* Password */}

            <div>

              <label className="text-[13px] text-slate-300 font-medium">
                Password
              </label>

              <div
                className="
                  mt-2
                  flex
                  items-center
                  rounded-2xl
                  border
                  border-white/10
                  bg-white/5
                  px-4
                  transition-all
                  focus-within:border-cyan-400
                  focus-within:shadow-[0_0_20px_rgba(34,211,238,.18)]
                "
              >

                <Lock
                  size={18}
                  className="mr-3 shrink-0 text-cyan-300"
                />

                <input
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="Create password"
                  {...register("password")}
                  className="
                    w-full
                    bg-transparent
                    py-2.5
                    text-white
                    placeholder:text-slate-500
                    outline-none
                  "
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                  className="shrink-0"
                >
                  {showPassword ? (
                    <EyeOff
                      size={18}
                      className="text-slate-400"
                    />
                  ) : (
                    <Eye
                      size={18}
                      className="text-slate-400"
                    />
                  )}
                </button>

              </div>

              {errors.password && (
                <p className="mt-1.5 text-xs text-red-400">
                  {errors.password.message}
                </p>
              )}

              <PasswordStrength
                password={password}
              />

            </div>

            {/* Confirm Password */}

            <div>

              <label className="text-[13px] text-slate-300 font-medium">
                Confirm Password
              </label>

              <div
                className="
                  mt-2
                  flex
                  items-center
                  rounded-2xl
                  border
                  border-white/10
                  bg-white/5
                  px-4
                  transition-all
                  focus-within:border-cyan-400
                  focus-within:shadow-[0_0_20px_rgba(34,211,238,.18)]
                "
              >

                <Lock
                  size={18}
                  className="mr-3 shrink-0 text-cyan-300"
                />

                <input
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="Confirm password"
                  {...register(
                    "confirmPassword"
                  )}
                  className="
                    w-full
                    bg-transparent
                    py-2.5
                    text-white
                    placeholder:text-slate-500
                    outline-none
                  "
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(
                      !showConfirmPassword
                    )
                  }
                  className="shrink-0"
                >
                  {showConfirmPassword ? (
                    <EyeOff
                      size={18}
                      className="text-slate-400"
                    />
                  ) : (
                    <Eye
                      size={18}
                      className="text-slate-400"
                    />
                  )}
                </button>

              </div>

              {errors.confirmPassword && (
                <p className="mt-1.5 text-xs text-red-400">
                  {
                    errors.confirmPassword
                      .message
                  }
                </p>
              )}

            </div>
            {/* Continue / Create Account Button */}

            <motion.button
              whileHover={{
                scale: loading ? 1 : 1.015,
              }}
              whileTap={{
                scale: loading ? 1 : 0.98,
              }}
              disabled={loading}
              type={
                tab === "signup"
                  ? "submit"
                  : "button"
              }
              onClick={tab === "signup" ? undefined : handleContinue}
              className="
                relative
                mt-2
                flex
                h-12
                w-full
                items-center
                justify-center
                overflow-hidden
                rounded-2xl
                bg-gradient-to-r
                from-cyan-400
                via-blue-500
                to-blue-600
                font-bold
                text-white
                shadow-[0_10px_35px_rgba(34,211,238,.20)]
                transition-all
                hover:shadow-[0_12px_40px_rgba(34,211,238,.35)]
                disabled:cursor-not-allowed
                disabled:opacity-60
              "
            >

              {/* Button Shine */}

              {!loading && (
                <motion.span
                  animate={{
                    x: ["-120%", "120%"],
                  }}
                  transition={{
                    duration: 2.5,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  className="
                    absolute
                    inset-y-0
                    left-0
                    w-16
                    skew-x-[-20deg]
                    bg-white/20
                    blur-sm
                  "
                />
              )}

              {/* Button Content */}

              {loading ? (
                <span className="relative z-10 flex items-center gap-2">

                  <svg
                    className="h-5 w-5 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="opacity-25"
                    />

                    <path
                      d="M21 12a9 9 0 0 1-9 9"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                  </svg>

                  Please wait...

                </span>
              ) : (
                <span className="relative z-10">
                  {"Create Account"}
                </span>
              )}

            </motion.button>

          </form>
        )}

      </div>

      {/* Divider */}

      <div
  className={
    tab === "signup"
      ? "my-2 flex items-center gap-3"
      : "my-5 flex items-center gap-3"
  }
>

        <div className="h-px flex-1 bg-white/10" />

        <span className="
          text-[11px]
          font-medium
          tracking-[0.2em]
          text-slate-500
        ">
          OR
        </span>

        <div className="h-px flex-1 bg-white/10" />

      </div>

      {/* Google Login */}

      <SocialButtons
        loading={loading}
        onGoogleLogin={handleGoogleLogin}
      />

      {/* Bottom Account Switch */}

      <div
  className={`
    ${
      tab === "signup"
        ? "mt-2"
        : "mt-5"
    }
    text-center
    text-xs
    text-slate-400
  `}
>

        {tab === "login" ? (
          <>
            Don&apos;t have an account?{" "}

            <button
              type="button"
              onClick={() => {
                setTab("signup");
                setLoginError("");
                setSuccess("");
              }}
              className="
                font-semibold
                text-cyan-300
                transition
                hover:text-cyan-200
                hover:underline
              "
            >
              Create Account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}

            <button
              type="button"
              onClick={() => {
                setTab("login");
                setLoginError("");
                setSuccess("");
              }}
              className="
                font-semibold
                text-cyan-300
                transition
                hover:text-cyan-200
                hover:underline
              "
            >
              Login
            </button>
          </>
        )}

      </div>

    </motion.div>
  );
}
        