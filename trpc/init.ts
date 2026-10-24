import { initTRPC, TRPCError } from "@trpc/server";
import { headers } from "next/headers";

import { auth } from "@/lib/auth/auth";

type CreateTRPCContextOptions = {
  headers?: Headers;
};

export async function createTRPCContext(
  opts?: CreateTRPCContextOptions,
) {
  const requestHeaders = opts?.headers ?? (await headers());

  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  return {
    session,
  };
}

type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<Context>().create();

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(
  async ({ ctx, next }) => {
    if (!ctx.session?.user) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
      });
    }

    return next({
      ctx: {
        ...ctx,
        session: ctx.session,
      },
    });
  },
);