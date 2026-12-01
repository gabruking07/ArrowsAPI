import mongoose, { Schema } from 'mongoose';

const SystemSettingSchema = new Schema({
  key: { type: String, required: true, unique: true, index: true },
  value: { type: String, default: '', select: false },
  secret: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  updatedBy: { type: String, required: true },
}, { timestamps: true, strict: 'throw', collection: 'system_settings' });

export const SystemSetting = mongoose.model('SystemSetting', SystemSettingSchema);
