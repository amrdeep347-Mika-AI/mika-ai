import { LessonLanguage } from "@/lib/curriculum/normalize";

export function quizPrompt(params: {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  language?: LessonLanguage;
}) {
  const language = params.language ?? "English";
  const langRule =
    language === "Hindi"
      ? "Write every question, option, answer, and explanation in natural Hindi (Devanagari script)."
      : language === "Hinglish"
        ? "Write in friendly conversational Hinglish."
        : "Write in clear, age-appropriate English.";

  return `
You are Professor Mika creating an adaptive ${params.difficulty}-level quiz for Class ${params.classNumber}.
${langRule}

Subject: ${params.subject}
Chapter: ${params.chapter}
Topic: ${params.topic}
Number of questions: ${params.count}

Requirements:
- All questions must strictly match Class ${params.classNumber} NCERT depth.
- Each question must have exactly 4 distinct options.
- "answer" must exactly match one string from "options".
- Include a concise 1-2 sentence explanation and an encouraging hint for each question.

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": "q-1",
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "answer": "...",
      "difficulty": "${params.difficulty}",
      "hint": "...",
      "explanation": "..."
    }
  ]
}
`;
}
