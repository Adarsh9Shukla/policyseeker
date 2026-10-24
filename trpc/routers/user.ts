import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { createTRPCRouter, protectedProcedure } from "../init";
import { encryptApiKey } from "@/lib/utils/encrytion";
import { db } from "@/db/drizzle";
import { user } from "@/db/drizzle/schema";


export const apiKeyRouter = createTRPCRouter({
  save: protectedProcedure
    .input(
      z.object({
        apiKey: z.string().trim().min(1).max(500),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      let encryptedApiKey: string;

      try {
        encryptedApiKey = encryptApiKey(input.apiKey);
      } catch {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Could not encrypt the API key.",
        });
      }

      try {
        const updatedUsers = await db
          .update(user)
          .set({
            apiEncrypted: encryptedApiKey,
            updatedAt: new Date(),
          })
          .where(eq(user.id, userId))
          .returning({ id: user.id });

        if (updatedUsers.length === 0) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "User account not found.",
          });
        }

        return {
          success: true,
          message: "Gemini API key saved securely.",
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        // Never log the submitted key or encrypted value.
        console.error("[apiKey.save] Failed to save API key.");

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to save API key.",
        });
      }
    }),
});