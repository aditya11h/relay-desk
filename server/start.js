import { connect } from "./db.js";
import { app } from "./app.js";
const port = Number(process.env.PORT || 4173);
try {
  await connect();
  app.listen(port, "127.0.0.1", () =>
    console.log("Relay Desk http://127.0.0.1:" + port),
  );
} catch {
  console.error("Database unavailable. Check MongoDB and MONGODB_URI.");
  process.exitCode = 1;
}
