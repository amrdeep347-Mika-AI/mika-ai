import { ai } from "../gemini";
import { lessonPrompt } from "../prompts/lesson";
import { parseJson } from "../utils/parseJson";
import { Lesson } from "../types";
import { lessonSchema } from "../validation/lessonSchema";

interface GenerateLessonParams {
  classNumber: number;
  subject: string;
  chapter: string;
  topic: string;
}

export async function generateLesson({
  classNumber,
  subject,
  chapter,
  topic,
}: GenerateLessonParams): Promise<Lesson> {
  // ======================================================
  // 1. BUILD PROMPT
  // ======================================================

  const prompt = lessonPrompt(
    classNumber.toString(),
    subject,
    chapter,
    topic
  );

  // ======================================================
  // 2. LOG REQUEST
  // ======================================================

  console.log("🤖 Mika is generating lesson...");
  console.log(`📚 Class: ${classNumber}`);
  console.log(`📖 Subject: ${subject}`);
  console.log(`📕 Chapter: ${chapter}`);
  console.log(`📝 Topic: ${topic}`);

  // ======================================================
  // 3. GENERATE LESSON
  // ======================================================

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });

  const text = response.text ?? "";

  // ======================================================
  // 4. EMPTY RESPONSE CHECK
  // ======================================================

  if (!text.trim()) {
    throw new Error("Gemini returned an empty lesson.");
  }

  // ======================================================
  // 5. PARSE JSON
  // ======================================================

  let parsedLesson: unknown;

  try {
    parsedLesson = parseJson<unknown>(text);
  } catch (error) {
    console.error("❌ Gemini returned invalid JSON.");
    console.error(text);

    throw new Error(
      "Gemini returned invalid lesson JSON."
    );
  }

  // ======================================================
  // 6. VALIDATE WITH ZOD
  // ======================================================

  const validationResult =
    lessonSchema.safeParse(parsedLesson);

  if (!validationResult.success) {
    console.error(
      "❌ Gemini lesson failed validation."
    );

    console.error(
      validationResult.error.issues
    );

    throw new Error(
      "Gemini generated an invalid lesson structure."
    );
  }

  // ======================================================
  // 7. VALID LESSON
  // ======================================================

  const lesson =
    validationResult.data as Lesson;

  console.log(
    "✅ Gemini lesson passed validation."
  );

  return lesson;
}