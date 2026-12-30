import { openDatabase } from './db.js';
import { seedDatabase } from './seed.js';

const db = openDatabase();
const result = seedDatabase(db);
console.log(result.seeded ? 'Database seeded successfully.' : 'Database already seeded.');
db.close();
