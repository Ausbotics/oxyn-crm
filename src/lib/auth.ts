/**
 * The app's sign-in surface. Pages import from here; the pieces live in small files:
 *  - auth-types.ts        User / Viewer / Membership shapes
 *  - auth-memberships.ts  which organizations a person belongs to
 *  - auth-session.ts      looking up the signed-in person for this request
 *  - auth-guards.ts       require*() helpers that redirect when the rule isn't met
 */
export type { Membership, User, Viewer } from "./auth-types";
export { isOrgAdmin, membershipsOf } from "./auth-memberships";
export { getUser, getViewer } from "./auth-session";
export { requireAdmin, requireOwner, requireSuperAdmin, requireUser, requireViewer } from "./auth-guards";
