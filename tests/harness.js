import { randomUUID } from "node:crypto";
import { once } from "node:events";
import mongoose from "mongoose";
import { Item } from "../server/db.js";
import { app } from "../server/app.js";
export async function setup() {
  const dbName = "relay_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(
    process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
    { dbName, serverSelectionTimeoutMS: 4000 },
  );
  await Item.init();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: "http://127.0.0.1:" + server.address().port,
    async close() {
      server.close();
      try {
        if (mongoose.connection.name === dbName)
          await mongoose.connection.dropDatabase();
      } finally {
        await mongoose.disconnect();
      }
    },
  };
}
