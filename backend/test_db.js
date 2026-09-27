import pool from './src/db.js';
async function test() {
  try {
    const res = await pool.query("SELECT email FROM users WHERE email IS NOT NULL");
    console.log("Users:", res.rowCount);
  } catch(e) {
    console.error("DB Error:", e.message);
  } finally {
    pool.end();
  }
}
test();
