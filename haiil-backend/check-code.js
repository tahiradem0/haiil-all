const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:123@localhost:5432/haiil_db?schema=public' });
client.connect().then(() => {
  return client.query('SELECT phone, "verificationCode", "codeExpiresAt" FROM "GymMember" WHERE phone=\'+251978787960\'');
}).then(res => {
  console.log(res.rows);
  client.end();
}).catch(console.error);
