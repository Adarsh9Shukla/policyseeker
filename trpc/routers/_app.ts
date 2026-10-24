import { createTRPCRouter } from "../init";
import { documentRouter } from "./document";
import { apiKeyRouter } from "./user";
export const appRouter = createTRPCRouter({
  documents: documentRouter,
  user: apiKeyRouter,
});

export type AppRouter = typeof appRouter;