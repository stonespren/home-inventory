import { adminClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/client'

// Framework-agnostic Better Auth client (better-auth/solid targets Solid 1).
export const authClient = createAuthClient({ plugins: [adminClient()] })
