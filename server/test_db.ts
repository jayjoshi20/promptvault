import { query } from './src/db';
import { v4 as uuidv4 } from 'uuid';
(async () => {
  try {
    const users = await query('SELECT * FROM users');
    if (users.length === 0) { console.log('No users'); return; }
    const userId = users[0].id;
    const projectId = uuidv4();
    await query('INSERT INTO projects (id, user_id, name, description) VALUES (?, ?, ?, ?)', [projectId, userId, 'Test Project', 'Test Description']);
    console.log('Project created successfully!');
  } catch (err) {
    console.error('Test error:', err);
  }
})();
