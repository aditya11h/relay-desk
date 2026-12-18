import mongoose from "mongoose";

export const uri =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/relay_desk";
export const today = () => new Date().toISOString().slice(0, 10);
export const categories = ["Camera", "Audio", "Computer", "Accessory", "Other"];
const loan = new mongoose.Schema(
  {
    borrower: { type: String, required: true, maxlength: 60 },
    due: { type: String, required: true },
    out: { type: Date, required: true },
    returned: Date,
  },
  { _id: false },
);
const schema = new mongoose.Schema(
  {
    tag: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    category: { type: String, enum: categories, required: true },
    current: { type: loan, default: null },
    history: [loan],
  },
  { timestamps: true, versionKey: false },
);
export const Item = mongoose.model("Item", schema);
export async function connect(url = uri) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 4000 });
  await Item.init();
}
