"use client";

interface Props {
  password: string;
}

export default function PasswordStrength({ password }: Props) {
  let score = 0;

  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const colors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-cyan-400",
    "bg-green-500",
  ];

  const labels = [
    "Very Weak",
    "Weak",
    "Medium",
    "Strong",
    "Excellent",
  ];

  return (
    <div className="mt-1.5">

      <div className="flex gap-2">

        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`
              h-1.5
              flex-1
              rounded-full
              transition-all
              duration-300
              ${
                i < score
                  ? colors[score]
                  : "bg-white/10"
              }
            `}
          />
        ))}

      </div>

      {password.length > 0 && (
        <p
          className={`
            mt-2
            text-xs
            ${
              score <= 1
                ? "text-red-400"
                : score === 2
                ? "text-yellow-400"
                : score === 3
                ? "text-cyan-400"
                : "text-green-400"
            }
          `}
        >
          {labels[score]}
        </p>
      )}

    </div>
  );
}