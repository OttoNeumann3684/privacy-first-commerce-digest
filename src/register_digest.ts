import { infrai } from "./infrai.js";

const task = process.env.DIGEST_TASK_URL;
if (!task) throw new Error("Set DIGEST_TASK_URL to the public weekly-digest endpoint");

// The copyable scheduling idiom is infrai.cron.create with only the documented fields.
const scheduled = await infrai.cron.create({ cron_expr: "0 9 * * 1", task });
console.log(JSON.stringify({ scheduled: true, job_id: scheduled.job_id }));
