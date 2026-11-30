/*
 * The leaderboard's rules, in plain code: points, levels, leagues, streaks and stamps.
 * Nothing here reads the database. Everything is worked out from numbers that already exist
 * (emails sent, and which of them were for a lead), so the rules can be read and tested on their own.
 *
 * Each part lives in its own file; this one re-exports them so every existing import keeps working.
 */
export * from "./game-points";
export * from "./game-levels";
export * from "./game-leagues";
export * from "./game-streaks";
export * from "./game-stamps";
