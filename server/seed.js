import mongoose from "mongoose";
import { connect, Item } from "./db.js";
import { samples } from "./fixtures.js";
try {
  await connect();
  if (await Item.exists({}))
    console.log("Inventory already contains data. No changes made.");
  else {
    await Item.insertMany(samples());
    console.log("Added eight sample items.");
  }
} finally {
  await mongoose.disconnect();
}
