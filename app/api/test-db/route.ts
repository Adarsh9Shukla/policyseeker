import { connection, NextResponse } from "next/server";
import { db } from "@/db/drizzle";
import { sql } from "drizzle-orm";

export async function GET() {
  // This endpoint checks a live database connection and must run per request,
  // not while Next.js is prerendering the route during the production build.
  await connection();

  try {
    await db.execute(sql`SELECT 1`);

    return NextResponse.json({
      success: true,
      message: "Neon database connected successfully",
    });
  } catch (error) {
    console.error("Neon connection diagnostic:", error);

    const err = error as {
      message?: string;
      cause?: {
        message?: string;
        code?: string;
      };
    };

    return NextResponse.json(
      {
        success: false,
        message: err.message ?? "Database connection failed",
        cause: err.cause?.message ?? "See terminal for details",
        code: err.cause?.code ?? null,
      },
      { status: 500 }
    );
  }
}
