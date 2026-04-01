import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';
import { WebsiteData, TimeSlot, Reservation, AdminUser } from './models/WebsiteData.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'verde-hut-secret-key-change-in-production';

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Ensure uploads directory exists
import fs from 'fs';
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Serve uploaded files
app.use('/uploads', express.static('uploads'));

// MongoDB Connection
mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ MongoDB Connected'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    res.status(400).json({ error: 'Invalid token' });
  }
};

// Initialize default admin user
const initializeDefaultAdmin = async () => {
  try {
    const existingAdmin = await AdminUser.findOne({ username: 'admin' });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await AdminUser.create({
        username: 'admin',
        password: hashedPassword,
        role: 'superadmin'
      });
      console.log('✅ Default admin user created');
    }
  } catch (err) {
    console.error('Error creating default admin:', err);
  }
};

// Initialize default website data
const initializeDefaultData = async () => {
  try {
    const existingData = await WebsiteData.findOne();
    if (!existingData) {
      await WebsiteData.create({
        hero: {
          heading: 'TASTE THE',
          accentHeading: 'extraordinary',
          subHeading: 'PORTUGAL LOUNGE & CAFE',
          description: 'Experience the finest dining in the heart of Portugal',
          ctaText: 'EXPLORE MENU',
          ctaLink: '#menu',
          backgroundImage: '',
          bgPositionX: 50,
          bgPositionY: 50,
          overlayOpacity: 0.4
        },
        story: {
          heading: 'MORE THAN',
          accentHeading: 'A Moment',
          subHeading: 'THE VERDE HUT EXPERIENCE',
          description: 'Verde Hut blends the warmth of Portuguese hospitality with a modern dining sensibility.',
          image: '',
          stats: [
            { value: '5+', label: 'YEARS IN PORTUGAL' },
            { value: '50+', label: 'MENU ITEMS' },
            { value: '20+', label: 'SPECIAL RECIPES' }
          ]
        },
        menu: {
          heading: 'SIGNATURE',
          accentHeading: 'Dishes',
          description: 'Carefully crafted plates celebrating the rich flavours of the region and beyond.',
          items: []
        },
        todaysMenu: {
          heading: "TODAY'S",
          accentHeading: 'Specials',
          description: 'Freshly prepared dishes available only today.',
          items: [
            {
              name: 'Grilled Salmon',
              description: 'Fresh Atlantic salmon with seasonal vegetables',
              category: 'SIGNATURE',
              hoverImage: 'https://images.unsplash.com/photo-1467003909585-2f8a7270028d?w=800',
              isHighlight: true,
              order: 1
            },
            {
              name: 'Beef Steak',
              description: 'Premium cut grilled to perfection',
              category: 'CLASSIC',
              hoverImage: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800',
              isHighlight: false,
              order: 2
            },
            {
              name: 'Chicken Risotto',
              description: 'Creamy risotto with tender chicken',
              category: 'POPULAR',
              hoverImage: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800',
              isHighlight: false,
              order: 3
            }
          ]
        },
        beverages: {
          heading: 'ARTISAN',
          accentHeading: 'Drinks',
          subHeading: 'BEVERAGES',
          description: 'From traditional Portuguese brews to specialty cold craft beverages.',
          items: [
            {
              name: 'Portuguese Coffee',
              description: 'Rich and aromatic traditional brew',
              category: 'CLASSIC',
              hoverImage: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800',
              isHighlight: false,
              order: 1
            },
            {
              name: 'Fresh Orange Juice',
              description: 'Freshly squeezed Portuguese oranges',
              category: 'SIGNATURE',
              hoverImage: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800',
              isHighlight: true,
              order: 2
            },
            {
              name: 'Green Smoothie',
              description: 'Healthy blend of fresh greens and fruits',
              category: 'POPULAR',
              hoverImage: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?w=800',
              isHighlight: false,
              order: 3
            }
          ]
        },
        desserts: {
          heading: 'HANDCRAFTED',
          accentHeading: 'Desserts',
          subHeading: 'SWEET ENDINGS',
          description: 'Portuguese sweet endings and modern twists.',
          items: [
            {
              name: 'Pastel de Nata',
              description: 'Traditional Portuguese custard tart',
              category: 'SIGNATURE',
              hoverImage: 'https://images.unsplash.com/photo-1589119908995-c6ce37b82958?w=800',
              isHighlight: true,
              order: 1
            },
            {
              name: 'Chocolate Mousse',
              description: 'Rich and creamy chocolate delight',
              category: 'CLASSIC',
              hoverImage: 'https://images.unsplash.com/photo-1579306194872-64d3b7bac4c2?w=800',
              isHighlight: false,
              order: 2
            },
            {
              name: 'Tiramisu',
              description: 'Classic Italian dessert with a Portuguese twist',
              category: 'POPULAR',
              hoverImage: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800',
              isHighlight: false,
              order: 3
            }
          ]
        },
        footer: {
          heading: 'WHERE SHOULD',
          accentHeading: 'We Wander?',
          address: 'Rua da Liberdade 123, Lisbon, Portugal',
          phone: '+351 21 123 4567',
          email: 'hello@verdehut.com',
          hours: 'Mon — Sun: 9:00 AM — 11:00 PM',
          social: {
            instagram: 'https://instagram.com/verdehut',
            facebook: 'https://facebook.com/verdehut'
          }
        },
        stats: {
          items: [
            { value: '5+', label: 'YEARS IN PORTUGAL' },
            { value: '50+', label: 'MENU ITEMS' },
            { value: '20+', label: 'SPECIAL RECIPES' }
          ]
        }
      });
      console.log('✅ Default website data created');
    }
  } catch (err) {
    console.error('Error creating default data:', err);
  }
};

// ==================== AUTH ROUTES ====================

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const user = await AdminUser.findOne({ username });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new admin (only by superadmin)
app.post('/api/auth/register', authenticateToken, async (req, res) => {
  try {
    const { username, password, role = 'admin' } = req.body;
    
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only superadmin can create new users' });
    }

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const existingUser = await AdminUser.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await AdminUser.create({
      username,
      password: hashedPassword,
      role
    });

    res.json({ message: 'User created successfully', user: { id: newUser._id, username: newUser.username, role: newUser.role } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Change password
app.put('/api/auth/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    const user = await AdminUser.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all users
app.get('/api/auth/users', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const users = await AdminUser.find().select('-password');
    res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== WEBSITE DATA ROUTES ====================

// Get all website data
app.get('/api/website-data', async (req, res) => {
  try {
    const data = await WebsiteData.findOne().sort({ updatedAt: -1 });
    if (!data) {
      return res.status(404).json({ error: 'No website data found' });
    }
    res.json(data);
  } catch (err) {
    console.error('Get website data error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update website data
app.put('/api/website-data', authenticateToken, async (req, res) => {
  try {
    const updateData = req.body;
    
    // Remove _id and updatedAt from nested objects to avoid conflicts
    const cleanData = JSON.parse(JSON.stringify(updateData));
    
    let data = await WebsiteData.findOne();
    if (!data) {
      data = await WebsiteData.create(cleanData);
    } else {
      data = await WebsiteData.findOneAndUpdate({}, cleanData, {
        new: true,
        upsert: true
      });
    }

    res.json({ message: 'Website data updated successfully', data });
  } catch (err) {
    console.error('Update website data error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== TIME SLOTS ROUTES ====================

// Get all time slots
app.get('/api/slots', async (req, res) => {
  try {
    const slots = await TimeSlot.find().sort({ date: 1, time: 1 });
    res.json(slots);
  } catch (err) {
    console.error('Get slots error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create time slot
app.post('/api/slots', authenticateToken, async (req, res) => {
  try {
    const { date, time, capacity } = req.body;
    
    if (!date || !time) {
      return res.status(400).json({ error: 'Date and time required' });
    }

    const slot = await TimeSlot.create({
      date,
      time,
      capacity: capacity || 10,
      isAvailable: true
    });

    res.json({ message: 'Slot created successfully', slot });
  } catch (err) {
    console.error('Create slot error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete time slot
app.delete('/api/slots/:id', authenticateToken, async (req, res) => {
  try {
    const slot = await TimeSlot.findByIdAndDelete(req.params.id);
    if (!slot) {
      return res.status(404).json({ error: 'Slot not found' });
    }
    res.json({ message: 'Slot deleted successfully' });
  } catch (err) {
    console.error('Delete slot error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== RESERVATIONS ROUTES ====================

// Get all reservations
app.get('/api/reservations', authenticateToken, async (req, res) => {
  try {
    const reservations = await Reservation.find()
      .populate('slotId')
      .sort({ createdAt: -1 });
    res.json(reservations);
  } catch (err) {
    console.error('Get reservations error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create reservation (public)
app.post('/api/reservations', async (req, res) => {
  try {
    const { name, email, phone, slotId, guests } = req.body;
    
    if (!name || !email || !phone || !slotId) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const slot = await TimeSlot.findById(slotId);
    if (!slot) {
      return res.status(404).json({ error: 'Slot not found' });
    }

    if (!slot.isAvailable || slot.booked >= slot.capacity) {
      return res.status(400).json({ error: 'Slot is not available' });
    }

    const reservation = await Reservation.create({
      name,
      email,
      phone,
      slotId,
      guests: guests || 2,
      status: 'pending'
    });

    // Update slot booked count
    slot.booked += 1;
    if (slot.booked >= slot.capacity) {
      slot.isAvailable = false;
    }
    await slot.save();

    res.json({ message: 'Reservation created successfully', reservation });
  } catch (err) {
    console.error('Create reservation error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update reservation status
app.put('/api/reservations/:id', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' });
    }

    // If cancelling, free up the slot
    if (status === 'cancelled' && reservation.status !== 'cancelled') {
      const slot = await TimeSlot.findById(reservation.slotId);
      if (slot) {
        slot.booked = Math.max(0, slot.booked - 1);
        slot.isAvailable = true;
        await slot.save();
      }
    }

    reservation.status = status;
    await reservation.save();

    res.json({ message: 'Reservation updated successfully', reservation });
  } catch (err) {
    console.error('Update reservation error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete reservation
app.delete('/api/reservations/:id', authenticateToken, async (req, res) => {
  try {
    const reservation = await Reservation.findByIdAndDelete(req.params.id);
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' });
    }

    // Free up the slot
    const slot = await TimeSlot.findById(reservation.slotId);
    if (slot) {
      slot.booked = Math.max(0, slot.booked - 1);
      slot.isAvailable = true;
      await slot.save();
    }

    res.json({ message: 'Reservation deleted successfully' });
  } catch (err) {
    console.error('Delete reservation error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== FILE UPLOAD ROUTE ====================

app.post('/api/upload', authenticateToken, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const imageUrl = `${process.env.FRONTEND_URL || ''}/uploads/${req.file.filename}`;
    res.json({ 
      message: 'File uploaded successfully',
      url: imageUrl,
      filename: req.file.filename
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== BACKUP ROUTES ====================

// Create backup
app.get('/api/backup', authenticateToken, async (req, res) => {
  try {
    const websiteData = await WebsiteData.findOne();
    const slots = await TimeSlot.find();
    const reservations = await Reservation.find();
    
    const backup = {
      version: '1.0',
      createdAt: new Date().toISOString(),
      websiteData,
      slots,
      reservations
    };

    res.json({
      message: 'Backup created successfully',
      backup
    });
  } catch (err) {
    console.error('Create backup error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Restore backup
app.post('/api/backup/restore', authenticateToken, async (req, res) => {
  try {
    const { websiteData, slots, reservations } = req.body;
    
    if (!websiteData) {
      return res.status(400).json({ error: 'Invalid backup data' });
    }

    // Restore website data
    await WebsiteData.deleteMany({});
    await WebsiteData.create(websiteData);

    // Restore slots (optional)
    if (slots && slots.length > 0) {
      await TimeSlot.deleteMany({});
      await TimeSlot.insertMany(slots);
    }

    // Restore reservations (optional)
    if (reservations && reservations.length > 0) {
      await Reservation.deleteMany({});
      await Reservation.insertMany(reservations);
    }

    res.json({ message: 'Backup restored successfully' });
  } catch (err) {
    console.error('Restore backup error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== HEALTH CHECK ====================

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK',
    message: 'Verde Hut API is running',
    timestamp: new Date().toISOString()
  });
});

// ==================== START SERVER ====================

const startServer = async () => {
  try {
    await initializeDefaultAdmin();
    await initializeDefaultData();
    
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

startServer();
