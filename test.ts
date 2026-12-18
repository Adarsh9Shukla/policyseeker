import { eq } from "drizzle-orm";
import { db } from "./db/drizzle";
import { user } from "./db/drizzle/schema";
import { createGeminiClient } from "./lib/gemini/client";
import { decryptApiKey } from "./lib/utils/encrytion";
import "dotenv/config";
const test = async () => {
  try {
    // Get authenticated session.

    const userId = "etOiECApWE0Iruqxj10MadM92eNvCmHD";
    if (!userId) {
      throw new Error("User is not authenticated.");
    }

    // Retrieve encrypted API key.
    const [userRecord] = await db
      .select({
        apiEncrypted: user.apiEncrypted,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!userRecord?.apiEncrypted) {
      throw new Error("No encrypted API key found.");
    }

    // Decrypt API key.
    const api = decryptApiKey(userRecord.apiEncrypted);

    if (!api?.trim()) {
      throw new Error("Invalid Gemini API key.");
    }

    // Initialize Gemini.
    const bot = createGeminiClient(api);

    console.log("Testing Gemini connection...");

    const start = Date.now();

    const response = await bot.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "Hello, how are you?",
    });

    console.log("Generation time:", Date.now() - start, "ms");
    console.log("Gemini response:", response.text);
  } catch (error) {
    console.error("Gemini test failed:", error);
  }
};

test();
