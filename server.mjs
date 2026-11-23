import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import bodyParser from 'body-parser';
import { MongoClient } from 'mongodb';

const STUDENT_ID = 'M01081319';
const API = `/${STUDENT_ID}`;
const PORT = 8080;

// Password rule: 8+ characters with upper, lower, number and special character
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

// ---------- Database ----------
const client = new MongoClient(process.env.MONGO_URL);
await client.connect();
const db = client.db('vistaboard');
const users = db.collection('users');

// ---------- Helpers ----------
// True if the value is text that is not empty
const isFilledText = (value) => typeof value === 'string' && value.trim() !== '';

// Stops special characters in a search from breaking the search
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Used on protected routes (contents, follow, feed, uploads) added later
const requireLogin = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ message: 'Please log in first.' });
  }
  next();
};

// App setup
const app = express();

app.use(bodyParser.json());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 2 * 60 * 60 * 1000 }
}));

app.use(express.static('.'));


// Users
// Register a new user
app.post(`${API}/users`, async (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (![name, email, password].every(isFilledText)) {
    return res.status(400).json({ message: 'Name, email and password are required.' });
  }
  if (!STRONG_PASSWORD.test(password)) {
    return res.status(400).json({ message: 'Password is not strong enough.' });
  }

  // Check if the name or email is already taken
  const existing = await users.findOne({
    $or: [{ name: name.trim() }, { email: email.trim().toLowerCase() }]
  });
  if (existing) {
    return res.status(409).json({ message: 'That name or email is already registered.' });
  }

  await users.insertOne({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: password,
    createdAt: new Date()
  });
  res.status(201).json({ message: 'Account created.' });
});

// Search users by name, e.g. GET /users?q=tom
app.get(`${API}/users`, async (req, res) => {
  const query = String(req.query.q ?? '').trim();
  if (!query) {
    return res.status(400).json({ message: 'Add a search term, e.g. ?q=tom' });
  }

  // Only send back the name, never the email or password
  const results = await users
    .find({ name: { $regex: escapeRegex(query), $options: 'i' } }, { projection: { name: 1 } })
    .limit(20)
    .toArray();
  res.json({ users: results });
});

// ---------- Login ----------
// Check login status
app.get(`${API}/login`, (req, res) => {
  if (req.session.userId) {
    return res.json({ loggedIn: true, name: req.session.name });
  }
  res.json({ loggedIn: false });
});

// Log in
app.post(`${API}/login`, async (req, res) => {
  const { email, password } = req.body ?? {};

  if (!isFilledText(email) || !isFilledText(password)) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = await users.findOne({ email: email.trim().toLowerCase() });
  if (!user || user.password !== password) {
    return res.status(401).json({ message: 'Wrong email or password.' });
  }

  // Remember the user in the session
  req.session.userId = user._id.toString();
  req.session.name = user.name;
  res.json({ message: `Welcome back, ${user.name}!` });
});

// Log out
app.delete(`${API}/login`, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'You have been logged out.' });
  });
});

// ---------- Errors (always reply in JSON) ----------
app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Server error.' });
});

app.listen(PORT, () => {
  console.log(`Vistaboard running at http://localhost:${PORT}`);
});