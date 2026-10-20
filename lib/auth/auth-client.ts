import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields, magicLinkClient } from "better-auth/client/plugins";
import { auth } from "./auth";
export const authClient = createAuthClient({
  plugins: [
            magicLinkClient(),
            inferAdditionalFields<typeof auth>(),
            ], 
            baseURL: "http://localhost:3000"
})
export const { signIn, signUp, useSession } = createAuthClient()