import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields, magicLinkClient } from "better-auth/client/plugins";
import { auth } from "./auth";
export const authClient = createAuthClient({
  plugins: [
    magicLinkClient(),
    inferAdditionalFields<typeof auth>(),
  ],
})
export const { signIn, signUp, useSession } = authClient
