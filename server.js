import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import Room from './models/Room.js';
import Customer from './models/Customer.js';
import Booking from './models/Booking.js';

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

app.post('/api/customers', async (req, res) => {
  try {
    const customer = new Customer(req.body);
    const savedCustomer = await customer.save();
    res.status(201).json(savedCustomer);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Customer with this email already exists' });
    }
    res.status(400).json({ message: err.message });
  }
});

app.get('/api/customers', async (req, res) => {
  try {
    const filter = {};
    if (req.query.idProofType) filter.idProofType = req.query.idProofType;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ customerName: regex }, { email: regex }, { phone: regex }];
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/customers/:id', async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    res.status(400).json({ message: 'Invalid customer ID' });
  }
});

app.put('/api/customers/:id', async (req, res) => {
  try {
    const updatedCustomer = await Customer.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updatedCustomer) return res.status(404).json({ message: 'Customer not found' });
    res.json(updatedCustomer);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Customer with this email already exists' });
    }
    res.status(400).json({ message: err.message });
  }
});

app.delete('/api/customers/:id', async (req, res) => {
  try {
    const deletedCustomer = await Customer.findByIdAndDelete(req.params.id);
    if (!deletedCustomer) return res.status(404).json({ message: 'Customer not found' });
    res.json({ message: 'Customer deleted successfully', customer: deletedCustomer });
  } catch (err) {
    res.status(400).json({ message: 'Invalid customer ID' });
  }
});


app.post('/api/bookings', async (req, res) => {
  try {
    const { roomID, customerId, checkInDate, checkOutDate, numberOfGuests, totalAmount, bookingStatus } = req.body;

    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) {
      return res.status(400).json({ message: 'Invalid check-in or check-out date' });
    }
    if (checkOut <= checkIn) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date' });
    }

    const [room, customer] = await Promise.all([
      Room.findById(roomID),
      Customer.findById(customerId),
    ]);

    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    if (room.status === 'Maintenance') {
      return res.status(400).json({ message: 'Room is currently under maintenance' });
    }
    if (numberOfGuests > room.capacity) {
      return res.status(400).json({ message: `Room capacity is ${room.capacity} guests` });
    }


    const overlap = await Booking.findOne({
      roomID,
      bookingStatus: { $in: ['Confirmed', 'Checked-In'] },
      checkInDate: { $lt: checkOut },
      checkOutDate: { $gt: checkIn },
    });
    if (overlap) {
      return res.status(409).json({ message: 'Room is already booked for the selected dates' });
    }

    const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
    const computedTotal = totalAmount ?? nights * room.pricePerNight;

    const booking = new Booking({
      roomID,
      customerId,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      numberOfGuests,
      totalAmount: computedTotal,
      bookingStatus: bookingStatus || 'Confirmed',
    });

    const savedBooking = await booking.save();


    if (savedBooking.bookingStatus === 'Checked-In') {
      await Room.findByIdAndUpdate(roomID, { status: 'Occupied' });
    }

    const populated = await Booking.findById(savedBooking._id)
      .populate('roomID', 'roomNumber roomType pricePerNight status')
      .populate('customerId', 'customerName email phone');

    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.get('/api/bookings', async (req, res) => {
  try {
    const filter = {};
    if (req.query.bookingStatus) filter.bookingStatus = req.query.bookingStatus;
    if (req.query.roomID) filter.roomID = req.query.roomID;

    const bookings = await Booking.find(filter)
      .populate('roomID', 'roomNumber roomType pricePerNight status')
      .populate('customerId', 'customerName email phone')
      .sort({ bookingDate: -1 });

    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


app.get('/api/bookings/:id', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('roomID', 'roomNumber roomType pricePerNight status')
      .populate('customerId', 'customerName email phone');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    res.json(booking);
  } catch (err) {
    res.status(400).json({ message: 'Invalid booking ID' });
  }
});

app.get('/api/bookings/customer/:customerId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.customerId)) {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }

    const bookings = await Booking.find({ customerId: req.params.customerId })
      .populate('roomID', 'roomNumber roomType pricePerNight status')
      .populate('customerId', 'customerName email phone')
      .sort({ bookingDate: -1 });

    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/bookings/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid booking ID' });
    }

    const existing = await Booking.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Booking not found' });

    const roomID = req.body.roomID ?? existing.roomID;
    const customerId = req.body.customerId ?? existing.customerId;
    const checkIn = req.body.checkInDate ? new Date(req.body.checkInDate) : existing.checkInDate;
    const checkOut = req.body.checkOutDate ? new Date(req.body.checkOutDate) : existing.checkOutDate;
    const numberOfGuests = req.body.numberOfGuests ?? existing.numberOfGuests;
    const bookingStatus = req.body.bookingStatus ?? existing.bookingStatus;

    if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) {
      return res.status(400).json({ message: 'Invalid check-in or check-out date' });
    }
    if (checkOut <= checkIn) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date' });
    }

    const [room, customer] = await Promise.all([
      Room.findById(roomID),
      Customer.findById(customerId),
    ]);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    if (numberOfGuests > room.capacity) {
      return res.status(400).json({ message: `Room capacity is ${room.capacity} guests` });
    }

    if (['Confirmed', 'Checked-In'].includes(bookingStatus)) {
      const overlap = await Booking.findOne({
        _id: { $ne: existing._id },
        roomID,
        bookingStatus: { $in: ['Confirmed', 'Checked-In'] },
        checkInDate: { $lt: checkOut },
        checkOutDate: { $gt: checkIn },
      });
      if (overlap) {
        return res.status(409).json({ message: 'Room is already booked for the selected dates' });
      }
    }

    let totalAmount = req.body.totalAmount;
    if (totalAmount === undefined) {
      const datesOrRoomChanged =
        roomID.toString() !== existing.roomID.toString() ||
        checkIn.getTime() !== existing.checkInDate.getTime() ||
        checkOut.getTime() !== existing.checkOutDate.getTime();
      if (datesOrRoomChanged) {
        const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
        totalAmount = nights * room.pricePerNight;
      } else {
        totalAmount = existing.totalAmount;
      }
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        roomID,
        customerId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        numberOfGuests,
        totalAmount,
        bookingStatus,
      },
      { new: true, runValidators: true }
    )
      .populate('roomID', 'roomNumber roomType pricePerNight status')
      .populate('customerId', 'customerName email phone');

    if (bookingStatus === 'Checked-In') {
      await Room.findByIdAndUpdate(roomID, { status: 'Occupied' });
    } else if (
      ['Checked-Out', 'Cancelled'].includes(bookingStatus) &&
      existing.bookingStatus === 'Checked-In'
    ) {
      await Room.findByIdAndUpdate(roomID, { status: 'Available' });
    }

    res.json(updatedBooking);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB...');
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}...`));
  })
  .catch((err) => console.error('MongoDB connection error:', err