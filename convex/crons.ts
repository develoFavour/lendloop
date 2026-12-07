import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
  "purge expired http replay keys",
  { hourUTC: 3, minuteUTC: 15 },
  internal.maintenance.purgeExpiredReplays,
);

export default crons;
