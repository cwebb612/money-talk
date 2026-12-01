import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IHistoryHolding {
  ticker: string;
  quantity: number;
  pricePerUnit: number;
}

export interface IHistoryEntry extends Document {
  accountId: Types.ObjectId;
  value: number;
  holdings: IHistoryHolding[];
  date: string; // YYYY-MM-DD in the user's local timezone
  recordedAt: Date;
}

const historyHoldingSchema = new Schema<IHistoryHolding>(
  {
    ticker: { type: String, required: true },
    quantity: { type: Number, required: true },
    pricePerUnit: { type: Number, required: true },
  },
  { _id: false }
);

const historyEntrySchema = new Schema<IHistoryEntry>({
  accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
  value: { type: Number, required: true },
  holdings: { type: [historyHoldingSchema], default: [] },
  date: { type: String, required: true },
  recordedAt: { type: Date, default: Date.now },
});

historyEntrySchema.index({ recordedAt: 1 });
historyEntrySchema.index({ date: 1 });
historyEntrySchema.index({ accountId: 1, date: 1 });

const HistoryEntry: Model<IHistoryEntry> =
  mongoose.models.HistoryEntry ||
  mongoose.model<IHistoryEntry>("HistoryEntry", historyEntrySchema, "activities");

export default HistoryEntry;
