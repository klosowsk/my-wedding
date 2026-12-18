// Fails on a Node whose TransformStream throws an internal
// "transformAlgorithm is not a function" when a write races a cancel
// (nodejs/node#62036, fixed in Node 24.15 / 25.8.1). Next.js streams every
// page through TransformStream, so on an affected Node each client that
// disconnects mid-render logs that TypeError.
import { setTimeout } from "node:timers/promises";

const stream = new TransformStream({
  transform(chunk, controller) {
    controller.enqueue(chunk);
  },
});
await setTimeout(0);

const reader = stream.readable.getReader();
const writer = stream.writable.getWriter();
const read = reader.read();
const cancel = reader.cancel(new Error("client disconnected"));
const write = writer.write("late-write");

const [, , late] = await Promise.allSettled([read, cancel, write]);
if (late.status === "rejected" && /transformAlgorithm is not a function/.test(late.reason?.message)) {
  console.error(`Node ${process.version} has the TransformStream cancel/write race (nodejs/node#62036). Use Node >= 24.15.`);
  process.exit(1);
}
console.log(`Node ${process.version}: TransformStream cancel/write race not present.`);
