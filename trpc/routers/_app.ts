import { createTRPCRouter } from "../init";
import { documentRouter } from "./document";
import { chatRouter } from "./reterival";
import { apiKeyRouter } from "./user";
export const appRouter = createTRPCRouter({
  documents: documentRouter,
  user: apiKeyRouter,
  chat:chatRouter,
});

export type AppRouter = typeof appRouter;