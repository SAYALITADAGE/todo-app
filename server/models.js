import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^\S+@\S+\.\S+$/ },
  password: { type: String, required: true },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true }));

export const Task = model('Task', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 2000 },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  due: { type: Date, required: true },
  completed: { type: Boolean, default: false },
}, { timestamps: true }));
