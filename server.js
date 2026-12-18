import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import Room from './models/Room.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Hotel Management System API is running...');
});


app.post('/api/rooms', async (req, res) => {
  try {
    const room = new Room(req.body);
    const savedRoom = await room.save();
    res.status(201).json(savedRoom);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Room number already exists' });
    }
    res.status(400).json({ message: err.message });
  }
});


app.get('/api/rooms', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.roomType) filter.roomType = req.query.roomType;

    const rooms = await Room.find(filter).sort({ createdAt: -1 });
    res.json(rooms);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/rooms/:id', async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    res.json(room);
  } catch (err) {
    res.status(400).json({ message: 'Invalid room ID' });
  }
});


app.put('/api/rooms/:id', async (req, res) => {
  try {
    const updatedRoom = await Room.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updatedRoom) return res.status(404).json({ message: 'Room not found' });
    res.json(updatedRoom);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Room number already exists' });
    }
    res.status(400).json({ message: err.message });
  }
});


app.delete('/api/rooms/:id', async (req, res) => {
  try {
    const deletedRoom = await Room.findByIdAndDelete(req.params.id);
    if (!deletedRoom) return res.status(404).json({ message: 'Room not found' });
    res.json({ message: 'Room deleted successfully', room: deletedRoom });
  } catch (err) {
    res.status(400).json({ message: 'Invalid room ID' });
  }
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB...');
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}...`));
  })
  .catch((err) => console.error('MongoDB connection error:', err));