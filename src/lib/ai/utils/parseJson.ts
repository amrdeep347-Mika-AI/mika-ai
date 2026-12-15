export function parseJson<T>(text: string): T {
  try {
    let cleaned = text.trim();

    // --------------------------------------------------
    // Remove Markdown code fences if Gemini returns them
    // --------------------------------------------------

    cleaned = cleaned
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    // --------------------------------------------------
    // Find the JSON object if Gemini accidentally adds
    // a small amount of text before or after it.
    // --------------------------------------------------

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (
      firstBrace === -1 ||
      lastBrace === -1 ||
      lastBrace <= firstBrace
    ) {
      throw new Error(
        "No valid JSON object found."
      );
    }

    cleaned = cleaned.slice(
      firstBrace,
      lastBrace + 1
    );

    // --------------------------------------------------
    // Parse JSON (with safe trailing-comma fallback)
    // --------------------------------------------------

    try {
      return JSON.parse(cleaned) as T;
    } catch {
      const repaired = cleaned.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(repaired) as T;
    }
  } catch (error) {
    console.error(
      "❌ Failed to parse Gemini response:"
    );

    console.error(text);

    console.error(
      "Parser error:",
      error
    );

    throw new Error(
      "Invalid JSON returned by Gemini."
    );
  }
}