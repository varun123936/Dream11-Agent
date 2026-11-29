require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const app = require('./app');
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Dream11 Genie API listening on http://localhost:${port}`));
