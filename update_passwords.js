const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

// Create a connection pool
const pool = mysql.createPool({
    host: '172.30.10.37',
    user: 'ysam',
    password: '1510',
    database: 'gmcias',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function hashExistingPasswords() {
  // Get a connection from the pool
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.execute('SELECT user, password FROM users');

    for (const row of rows) {
      const hashedPassword = await bcrypt.hash(row.password, 10);
      await connection.execute('UPDATE users SET password = ? WHERE user = ?', [hashedPassword, row.user]);
      console.log(`Updated password for user: ${row.user}`);
    }
  } catch (err) {
    console.error('Error updating passwords:', err);
  } finally {
    // Release the connection back to the pool
    connection.release();
  }
}

hashExistingPasswords().catch(console.error);