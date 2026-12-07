/**
 * Tells Convex to trust Clerk-issued JWTs.
 *
 * - `CLERK_JWT_ISSUER_DOMAIN` is set in the Convex dashboard
 *   (Settings -> Environment Variables) and equals the Issuer URL of
 *   the Clerk JWT template named "convex".
 * - `applicationID` must match that template's `aud` claim.
 */
const authConfig = {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
