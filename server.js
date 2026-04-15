const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

dotenv.config();
connectDB();

const app = express();
const frontendPath = path.join(__dirname, 'frontend');

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ message: 'SkillSwap API is running.' });
});

app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/skills', require('./routes/skillRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

// Serve frontend for easy local demo.
app.use(express.static(frontendPath));

app.use((_req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
