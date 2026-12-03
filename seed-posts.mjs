import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { readdirSync } from 'node:fs';

const API = '/M01081319';

const client = new MongoClient(process.env.MONGO_URL);
await client.connect();
const db = client.db('vistaboard');
const users = db.collection('users');
const contents = db.collection('contents');

// Captions to choose from (they contain words you can search for)
const captions = [
  'Sunset at the beach',
  'Morning coffee and flowers',
  '#Grr Mondays',
  'Pastel dreams',
  'Little cafe I found today',
  'Pink skies tonight',
  'Fresh flowers on my desk',
  'Picnic day in the park',
  'My favourite sweet treat',
  'Call me',
  'That girl',
  'Dreamy garden walk'
];

// All the pictures in the uploads folder
const files = readdirSync('uploads').filter((file) => /\.(jpg|jpeg|png|webp)$/i.test(file));

// Find the pictures that are already used (by a post or as a profile picture)
const usedPaths = new Set();

for (const post of await contents.find().toArray()) {
  usedPaths.add(post.imagePath);
}
for (const user of await users.find().toArray()) {
  usedPaths.add(user.profilePicture);
}

// Keep only the unclaimed pictures
const unclaimed = files.filter((file) => !usedPaths.has(`${API}/uploads/${file}`));
console.log(`${unclaimed.length} unclaimed pictures found`);

// Give every test user posts until they have 2
const testUsers = await users.find({ email: /@test\.com$/ }).toArray();

for (const user of testUsers) {

  const postCount = await contents.countDocuments({ authorId: user._id });

  for (let i = postCount; i < 2; i++) {

    if (unclaimed.length === 0) {
      break;
    }

    const file = unclaimed.shift();
    const caption = captions[Math.floor(Math.random() * captions.length)];

    await contents.insertOne({
      authorId: user._id,
      imagePath: `${API}/uploads/${file}`,
      caption: caption,
      createdAt: new Date()
    });
    console.log(`Added a post for ${user.name}: ${file}`);
  }
}

if (unclaimed.length === 0) {
  console.log('No unused pictures left in uploads/. Add more and run again if some users have fewer than 2 posts.');
}

await client.close();