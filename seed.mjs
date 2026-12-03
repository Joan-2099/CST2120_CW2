import 'dotenv/config';
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGO_URL);
await client.connect();
const users = client.db('vistaboard').collection('users');

// Every test user gets this password
const PASSWORD = 'Vista2026!';

const people = [
  { name: 'june', bio: 'Sunday markets and fresh flowers' },
  { name: 'faye', bio: 'Collecting sea glass' },
  { name: 'rosa', bio: 'Pink walls, cozy corners' },
  { name: 'lily', bio: 'Tea, books and rainy days' },
  { name: 'coco', bio: 'Latte art enthusiast' },
  { name: 'maya', bio: 'Pastel palettes all day' },
  { name: 'sana', bio: 'Collage and scrapbook queen' },
  { name: 'tori', bio: 'Dreaming of a tiny garden' },
  { name: 'bea', bio: 'Stickers, stamps and stationery' },
  { name: 'ada', bio: 'Sketching little cafes' },
  { name: 'remi', bio: 'Collecting happy moments' },
  { name: 'wren', bio: 'Cloud watcher' },
  { name: 'pia', bio: 'Pretty things for a pretty life' },
  { name: 'elsa', bio: 'Sparkles and snow globes' },
  { name: 'noor', bio: 'Soft lights and warm blankets' }
];

for (const person of people) {
  const email = `${person.name}@test.com`;

  // Skip anyone who is already in the database
  const existing = await users.findOne({ email: email });
  if (existing) {
    console.log(`Skipped ${person.name} (already exists)`);
    continue;
  }

  await users.insertOne({
    name: person.name,
    email: email,
    password: PASSWORD,
    bio: person.bio,
    profilePicture: 'images/default-avatar.png',
    followers: [],
    following: [],
    createdAt: new Date()
  });
  console.log(`Added ${person.name}`);
}

await client.close();