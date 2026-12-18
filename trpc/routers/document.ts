import { randomUUID } from "node:crypto";
import { basename, extname } from "node:path";

import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";

import { db } from "@/db/drizzle";
import { documents } from "@/db/drizzle/schema/documents";
import { supabaseAdmin } from "@/supabase/admin";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { enqueueDocument } from "@/lib/utils/queue-client";

const BUCKET = "policy-documents";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_FILE_SIZE / 3) * 4;

const supportedExtensions = [
  "pdf",
  "txt",
  "html",
  "htm",
  "md",
  "csv",
] as const;

const extensionToFiletype = {
  pdf: "pdf",
  txt: "txt",
  html: "html",
  htm: "html",
  md: "md",
  csv: "csv",
} as const;

function sanitizeFilename(filename: string): string {
  const name = basename(filename)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim();

  if (!name || name === "." || name === "..") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid filename.",
    });
  }

  return name.slice(0, 150);
}

export const documentRouter = createTRPCRouter({
  upload: protectedProcedure
    .input(
      z.object({
        filename: z.string().min(1).max(255),
        base64: z.string().min(1).max(MAX_BASE64_LENGTH),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const filename = sanitizeFilename(input.filename);
      const extension = extname(filename).slice(1).toLowerCase();

      if (
        !supportedExtensions.includes(
          extension as (typeof supportedExtensions)[number],
        )
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Unsupported file type. Supported types: PDF, TXT, Markdown, HTML, and CSV.",
        });
      }

      if (
        !/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64) ||
        input.base64.length % 4 !== 0
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid base64 file data.",
        });
      }

      const buffer = Buffer.from(input.base64, "base64");

      if (
        buffer.length === 0 ||
        buffer.length > MAX_FILE_SIZE ||
        buffer.toString("base64") !== input.base64
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid file size or base64 data.",
        });
      }

      const filetype =
        extensionToFiletype[
          extension as keyof typeof extensionToFiletype
        ];

      const documentId = randomUUID();
      const storagePath = `${userId}/${documentId}/${filename}`;

      const contentTypeByExtension: Record<string, string> = {
        pdf: "application/pdf",
        txt: "text/plain",
        html: "text/html",
        htm: "text/html",
        md: "text/markdown",
        csv: "text/csv",
      };

      const { error: uploadError } = await supabaseAdmin.storage
        .from(BUCKET)
        .upload(storagePath, buffer, {
          contentType:
            contentTypeByExtension[extension] ??
            "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        console.error("Supabase upload failed:", uploadError.message);

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Could not upload the document.",
        });
      }

      let document: {
        id: string;
        title: string;
        status: string;
        createdAt: Date;
      } | undefined;

      try {
        const [insertedDocument] = await db
          .insert(documents)
          .values({
            id: documentId,
            userId,
            title: filename,
            content: input.base64.slice(0, 100),
            status: "uploaded",
            filetype,
            storagePath,
          })
          .returning({
            id: documents.id,
            title: documents.title,
            status: documents.status,
            createdAt: documents.createdAt,
          });

        document = insertedDocument;

        if (!document) {
          throw new Error("Document insert returned no row.");
        }
      } catch (error) {
        const { error: cleanupError } = await supabaseAdmin.storage
          .from(BUCKET)
          .remove([storagePath]);

        if (cleanupError) {
          console.error(
            "Failed to clean up uploaded file:",
            cleanupError.message,
          );
        }

        console.error("Document database insert failed:", error);

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "The file uploaded, but its document record could not be saved.",
        });
      }

      // Automatically enqueue the document after storage and database
      // persistence have succeeded.
      try {
        await enqueueDocument({
          type: "process-document",
          documentId,
          userId,
          storagePath,
          filetype,
        });

        console.info("[document.upload] Processing job enqueued:", {
          documentId,
          filetype,
        });
      } catch (error) {
        // Do not delete the document: it has already been persisted.
        // Keep it available for a future retry.
        console.error("[document.upload] Failed to enqueue processing job:", {
          documentId,
          error:
            error instanceof Error ? error.message : "Unknown queue error",
        });

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "The file was uploaded, but processing could not be started. Please retry processing.",
        });
      }

      return {
        success: true as const,
        document,
        processingQueued: true as const,
      };
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select({
        id: documents.id,
        title: documents.title,
        status: documents.status,
        filetype: documents.filetype,
        processing: documents.processing,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .where(eq(documents.userId, ctx.session.user.id))
      .orderBy(desc(documents.createdAt))
      .limit(50);
  }),

  delete: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [doc] = await db
        .select({
          id: documents.id,
          storagePath: documents.storagePath,
        })
        .from(documents)
        .where(and(eq(documents.id, input.id), eq(documents.userId, userId)))
        .limit(1);

      if (!doc) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Document not found.",
        });
      }

      if (doc.storagePath) {
        const { error: storageError } = await supabaseAdmin.storage
          .from(BUCKET)
          .remove([doc.storagePath]);

        if (storageError) {
          console.error("Supabase delete failed:", storageError.message);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to delete file from storage.",
          });
        }
      }

      await db
        .delete(documents)
        .where(and(eq(documents.id, doc.id), eq(documents.userId, userId)));

      return { success: true as const, id: doc.id };
    }),
});
