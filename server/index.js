import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Task } from './models.js';

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.body ||= {}; next(); });

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const publicUser = u => ({ name: u.name, email: u.email });
const session = u => ({ token: jwt.sign({ id: u.id, v: u.tokenVersion }, JWT_SECRET, { expiresIn: '7d' }), user: publicUser(u) });
const checkPassword = p => (typeof p === 'string' && p.length >= 8 && p.length <= 72) || fail(400, 'Password must be 8 to 72 characters');

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  checkPassword(password);
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  res.status(201).json(session(user));
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(String(password), user.password))) fail(401, 'Wrong email or password');
  res.json(session(user));
});

// Everything below needs a valid token
app.use('/api', async (req, _res, next) => {
  let data;
  try { data = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), JWT_SECRET); }
  catch { fail(401, 'Please log in again'); }
  const user = await User.findById(data.id);
  if (!user || user.tokenVersion !== data.v) fail(401, 'Please log in again');
  req.user = user;
  next();
});

app.get('/api/profile', (req, res) => res.json(publicUser(req.user)));
app.put('/api/profile', async (req, res) => {
  req.user.set({ name: req.body.name, email: req.body.email });
  await req.user.save();
  res.json(publicUser(req.user));
});
app.put('/api/profile/password', async (req, res) => {
  const { current, password } = req.body;
  if (!(await bcrypt.compare(String(current), req.user.password))) fail(400, 'Current password is wrong');
  checkPassword(password);
  req.user.password = await bcrypt.hash(password, 12);
  req.user.tokenVersion += 1; // signs out other sessions
  await req.user.save();
  res.json(session(req.user));
});

// Only these fields can be set by the client, never "user"
const fields = body => Object.fromEntries(['title', 'description', 'priority', 'due', 'completed']
  .filter(k => body[k] !== undefined).map(k => [k, body[k]]));
// Ownership is part of every database query
const owned = req => ({ _id: req.params.id, user: req.user._id });

app.get('/api/tasks', async (req, res) => res.json(await Task.find({ user: req.user._id }).sort('due')));
app.post('/api/tasks', async (req, res) => res.status(201).json(await Task.create({ ...fields(req.body), user: req.user._id })));
app.get('/api/tasks/:id', async (req, res) => res.json(await Task.findOne(owned(req)) || fail(404, 'Task not found')));
app.patch('/api/tasks/:id', async (req, res) => {
  const task = await Task.findOneAndUpdate(owned(req), fields(req.body), { new: true, runValidators: true });
  res.json(task || fail(404, 'Task not found'));
});
app.delete('/api/tasks/:id', async (req, res) => {
  if (!(await Task.findOneAndDelete(owned(req)))) fail(404, 'Task not found');
  res.status(204).end();
});

app.use((err, _req, res, _next) => {
  let status = err.status || 500, message = err.message;
  if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
  if (err.code === 11000) { status = 409; message = 'That email is already registered'; }
  if (status === 500) { console.error(err); message = 'Something went wrong'; }
  res.status(status).json({ message });
});

await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
