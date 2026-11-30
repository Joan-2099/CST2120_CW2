import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import fileUpload from 'express-fileupload';
import bodyParser from 'body-parser';
import { MongoClient, ObjectId } from 'mongodb';
import { v4 as uuidv4 } from 'uuid';

const STUDENT_ID = 'M01081319';
const API = `/${STUDENT_ID}`;
const PORT = 8080;

// Password rules
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

// The only picture types we accept, and the file ending we give each one
const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

// Database
const client = new MongoClient(process.env.MONGO_URL);
await client.connect();
const db = client.db('vistaboard');
const users = db.collection('users');
const contents = db.collection('contents');

// Helpers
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

// The details the profile page shows for one user
const findProfile = async (userId) => {
  const user = await users.findOne({ _id: new ObjectId(userId) });
  if (!user) {
    return null;
  }

  return {
    name: user.name,
    email: user.email,
    bio: user.bio ?? '',
    profilePicture: user.profilePicture || 'images/default-avatar.png',
    followers: user.followers?.length || 0,
    following: user.following?.length || 0,
    pins:await contents.countDocuments({ authorId: new ObjectId(userId) })
  };
};

// App setup
const app = express();

app.use(bodyParser.json());
app.use(fileUpload({
  createParentPath: true,
  limits: { fileSize: 5 * 1024 * 1024 },
  abortOnLimit: true,
  responseOnLimit: '{"message":"That picture is too big (5 MB is the limit)."}'
}));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 2 * 60 * 60 * 1000 }
}));

// Front end files and uploaded pictures
app.get('/', (req, res) => {
  res.sendFile('index.html', { root: process.cwd() });
});
app.use('/css', express.static('css'));
app.use('/js', express.static('js'));
app.use('/images', express.static('images'));
app.use(`${API}/uploads`, express.static('uploads'));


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
    bio: "Collecting pretty things",
    profilePicture: "images/default-avatar.png",
    followers: [],
    following: [],
    pins: [],
    createdAt: new Date()
  });
  res.status(201).json({ message: 'Account created.' });
});


//  Login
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

// Get the logged-in user's profile
app.get(`${API}/profile`, requireLogin, async (req, res) => {
  const profile = await findProfile(req.session.userId);
  if (!profile) {
    return res.status(404).json({ message: 'User not found.' });
  }
  res.json(profile);
});

// Change my profile info
app.patch(`${API}/profile`, requireLogin, async (req, res) => {
  const { name, bio, profilePicture } = req.body ?? {};
  const myId = new ObjectId(req.session.userId);
  const changes = {};

  if (name !== undefined) {
    if (!isFilledText(name) || name.trim().length > 30) {
      return res.status(400).json({ message: 'Name must be 1 to 30 characters.' });
    }
    const taken = await users.findOne({ name: name.trim(), _id: { $ne: myId } });
    if (taken) {
      return res.status(409).json({ message: 'That name is already taken.' });
    }
    changes.name = name.trim();
  }

  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.trim().length > 160) {
      return res.status(400).json({ message: 'Bio can be 160 characters at most.' });
    }
    changes.bio = bio.trim();
  }

  if (profilePicture !== undefined) {
    if (typeof profilePicture !== 'string' || !profilePicture.startsWith(`${API}/uploads/`)) {
      return res.status(400).json({ message: 'Upload the picture first, then save it.' });
    }
    changes.profilePicture = profilePicture;
  }

  if (Object.keys(changes).length > 0) {
    await users.updateOne({ _id: myId }, { $set: changes });
  }

  // Keep the session name in step if the name changed
  if (changes.name) {
    req.session.name = changes.name;
  }
  res.json(await findProfile(req.session.userId));
});

// Save one picture in the uploads folder and send back its path
app.post(`${API}/upload`, requireLogin, async (req, res) => {
  const image = req.files?.image;

  if (!image || Array.isArray(image)) {
    return res.status(400).json({ message: 'Choose one picture to upload.' });
  }

  const extension = IMAGE_TYPES[image.mimetype];
  if (!extension) {
    return res.status(400).json({ message: 'Only JPG, PNG or WEBP pictures are allowed.' });
  }

  // A random name stops two uploads from overwriting each other
  const fileName = `${uuidv4()}${extension}`;
  await image.mv(`uploads/${fileName}`);

  res.status(201).json({
    message: 'Picture uploaded.',
    imagePath: `${API}/uploads/${fileName}`
  });
});
// Share a new post (upload the picture first, then send its path here)
app.post(`${API}/contents`, requireLogin, async (req, res) => {
  const { imagePath, caption } = req.body ?? {};

  if (typeof imagePath !== 'string' || !imagePath.startsWith(`${API}/uploads/`)) {
    return res.status(400).json({ message: 'Upload a picture first.' });
  }
  if (caption !== undefined && (typeof caption !== 'string' || caption.trim().length > 200)) {
    return res.status(400).json({ message: 'Caption can be 200 characters at most.' });
  }

  const result = await contents.insertOne({
    authorId: new ObjectId(req.session.userId),
    imagePath: imagePath,
    caption: (caption ?? '').trim(),
    createdAt: new Date()
  });
  res.status(201).json({ message: 'Pin shared!', id: result.insertedId });
});

// Get my posts, newest first
app.get(`${API}/contents`, requireLogin, async (req, res) => {
  const authorId = req.query.userId ?? req.session.userId;

  if (typeof authorId !== 'string' || !ObjectId.isValid(authorId)) {
    return res.status(400).json({ message: 'Invalid user id.' });
  }

  const posts = await contents
    .find({ authorId: new ObjectId(authorId) })
    .sort({ createdAt: -1 })
    .toArray();
  res.json({ contents: posts });
});
// Delete my own account
app.delete(`${API}/profile`, requireLogin, async (req, res) => {
  const myId = req.session.userId;

  // Remove the user and their posts
  await users.deleteOne({ _id: new ObjectId(myId) });
  await contents.deleteMany({ authorId: new ObjectId(myId) });

  // Take them out of other people's follower / following lists
  await users.updateMany({}, { $pull: { followers: myId, following: myId } });

  // End the session so they are logged out
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'Your account has been deleted.' });
  });
});

// Search users by name
app.get(`${API}/users`, async (req, res) => {
  const query = String(req.query.q ?? '').trim();
  if (!query) {
    return res.status(400).json({ message: 'Add a search term, e.g. ?q=tom' });
  }

  // Only send back the name and picture
  const results = await users
    .find({ name: { $regex: escapeRegex(query), $options: 'i' } }, { projection: { name: 1, profilePicture: 1 } })
    .limit(20)
    .toArray();

  // Add each person's 3 latest posts
  for (const person of results) {
    person.posts = await contents
      .find({ authorId: person._id })
      .sort({ createdAt: -1 })
      .limit(3)
      .toArray();
  }

  res.json({ users: results });
});

// Follow a user
app.post(`${API}/follow`, requireLogin, async (req, res) => {
  const { userId } = req.body ?? {};

  if (typeof userId !== 'string' || !ObjectId.isValid(userId)) {
    return res.status(400).json({ message: 'Choose a user to follow.' });
  }
  if (userId === req.session.userId) {
    return res.status(400).json({ message: 'You cannot follow yourself.' });
  }

  const target = await users.findOne({ _id: new ObjectId(userId) });
  if (!target) {
    return res.status(404).json({ message: 'User not found.' });
  }

  // $addToSet adds the id only if it is not already in the list
  await users.updateOne({ _id: target._id }, { $addToSet: { followers: req.session.userId } });
  await users.updateOne({ _id: new ObjectId(req.session.userId) }, { $addToSet: { following: userId } });

  res.json({ message: `You are now following ${target.name}.` });
});

// Unfollow a user
app.delete(`${API}/follow`, requireLogin, async (req, res) => {
  const { userId } = req.body ?? {};

  if (typeof userId !== 'string' || !ObjectId.isValid(userId)) {
    return res.status(400).json({ message: 'Choose a user to unfollow.' });
  }

  await users.updateOne({ _id: new ObjectId(userId) }, { $pull: { followers: req.session.userId } });
  await users.updateOne({ _id: new ObjectId(req.session.userId) }, { $pull: { following: userId } });

  res.json({ message: 'You have unfollowed this user.' });
});

// Get any user's profile 
app.get(`${API}/users/:id`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid user id.' });
  }

  const user = await users.findOne({ _id: new ObjectId(req.params.id) });
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  res.json({
    id: user._id.toString(),
    name: user.name,
    bio: user.bio ?? '',
    profilePicture: user.profilePicture || 'images/default-avatar.png',
    followers: user.followers?.length || 0,
    following: user.following?.length || 0,
    pins: await contents.countDocuments({ authorId: user._id }),
    isMe: user._id.toString() === req.session.userId,
    isFollowing: (user.followers ?? []).includes(req.session.userId)
  });
});

// Home feed: posts from people I follow and my own (or everyone's if there are none)
app.get(`${API}/feed`, requireLogin, async (req, res) => {
  const me = await users.findOne({ _id: new ObjectId(req.session.userId) });

  const authorIds = (me.following ?? []).map((id) => new ObjectId(id));
  authorIds.push(me._id);

  let posts = await contents
    .find({ authorId: { $in: authorIds } })
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();

  // Nothing yet? Show everyone's latest posts instead
  let everyone = false;
  if (posts.length === 0) {
    everyone = true;
    posts = await contents.find({}).sort({ createdAt: -1 }).limit(50).toArray();
  }

  // Add the poster's name and picture to each post
  for (const post of posts) {
    const author = await users.findOne({ _id: post.authorId });
        post.author = {
      id: post.authorId.toString(),
      name: author.name,
      profilePicture: author.profilePicture || 'images/default-avatar.png',
      isMe: author._id.toString() === req.session.userId,
      isFollowing: (author.followers ?? []).includes(req.session.userId)
    };
  }

  res.json({ posts: posts, everyone: everyone });
});

// One post with its poster
app.get(`${API}/contents/:id`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post id.' });
  }

  const post = await contents.findOne({ _id: new ObjectId(req.params.id) });
  if (!post) {
    return res.status(404).json({ message: 'Post not found.' });
  }

  const author = await users.findOne({ _id: post.authorId });

  res.json({
    id: post._id.toString(),
    imagePath: post.imagePath,
    caption: post.caption,
    author: {
      id: author._id.toString(),
      name: author.name,
      profilePicture: author.profilePicture || 'images/default-avatar.png'
    },
    isMe: author._id.toString() === req.session.userId,
    isFollowing: (author.followers ?? []).includes(req.session.userId)
  });
});

// Log out
app.delete(`${API}/login`, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'You have been logged out.' });
  });
});

// Errors (always reply in JSON) 
app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Server error.' });
});

app.listen(PORT, () => {
  console.log(`Vistaboard running at http://localhost:${PORT}`);
});