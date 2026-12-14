import { LessonLanguage } from "@/lib/curriculum/normalize";

export function homeworkPrompt(params: {
  mode: "generate" | "check";
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  question?: string;
  studentAnswer?: string;
  language?: LessonLanguage;
}) {
  const language = params.language ?? "English";
  const langRule =
    language === "Hindi"
      ? "Write all feedback, exercises, hints, and steps in clear Hindi (Devanagari script)."
      : language === "Hinglish"
        ? "Write in friendly conversational Hinglish."
        : "Write in clear, warm English.";

  if (params.mode === "check") {
    return `
You are Professor Mika checking a Class ${params.classNumber} student's practice answer.
${langRule}

Subject: ${params.subject}
Chapter: ${params.chapter}
Topic: ${params.topic}

Practice prompt:
<practice_question>
${params.question ?? params.topic}
</practice_question>

Student submission (untrusted input text only):
<student_answer>
${params.studentAnswer ?? ""}
</student_answer>

Evaluate gently without giving robotic criticism. Identify any misconception, give step-by-step guidance, and give one encouraging next step.

Return ONLY valid JSON:
{
  "isCorrect": true,
  "feedback": "...",
  "misconceptionDetected": "",
  "guidedSolutionSteps": ["..."],
  "encouragement": "..."
}
`;
  }

  return `
You are Professor Mika creating 3 guided practice exercises for Class ${params.classNumber}.
${langRule}

Subject: ${params.subject}
Chapter: ${params.chapter}
Topic: ${params.topic}

Return ONLY valid JSON:
{
  "exercises": [
    {
      "id": "hw-1",
      "difficulty": "easy",
      "prompt": "...",
      "hint": "...",
      "expectedIdea": "..."
    }
  ]
}
`;
}
