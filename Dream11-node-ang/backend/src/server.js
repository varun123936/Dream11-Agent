require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const app = require('./app');

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`Dream11 Genie API listening on http://localhost:${port}`);
});

function shutDown() {
  server.close(() => {
    const db = require('./config/db');
    db.end().then(() => process.exit(0)).catch(error => {
      console.error('Failed to close the database pool', error);
      process.exit(1);
    });
  });
}

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
