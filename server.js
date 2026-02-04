const express = require('express');
const cors = require('cors');
const session = require('express-session');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');

const app = express();

// Middleware
app.use(cors({
    origin: 'http://localhost:3001', // Adjust if your frontend is served differently
    credentials: true
}));
// Use built-in Express body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: 'your-secret-key-change-this-in-production',
    resave: false,
    saveUninitialized: true,
    cookie: { 
        secure: false, // Set to true if using HTTPS in production
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// MySQL connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'krish001', // Replace with your MySQL root password
    database: 'turf_booking'
});

db.connect(err => {
    if (err) {
        console.error('MySQL connection error:', err);
        process.exit(1);
    } else {
        console.log('Connected to MySQL');
    }
});

// Serve static files from the root directory
app.use(express.static('.'));

// --- Authentication Endpoints ---

app.post('/api/register', (req, res) => {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if user already exists
    db.query('SELECT email FROM users WHERE email = ?', [email], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        if (results.length > 0) {
            return res.status(409).json({ error: 'Email already in use' });
        }

        // Hash the password
        bcrypt.hash(password, 10, (err, hash) => {
            if (err) return res.status(500).json({ error: 'Password hashing error' });

            db.query(
                'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
                [fullName, email, hash],
                (err, result) => {
                    if (err) return res.status(500).json({ error: 'DB error' });
                    res.status(201).json({ message: 'User registered successfully' });
                }
            );
        });
    });
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    db.query('SELECT * FROM users WHERE email = ?', [email], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        if (results.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = results[0];

        // Compare hashed password
        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err) return res.status(500).json({ error: 'Auth error' });
            if (!isMatch) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            // Set up session
            req.session.user = { id: user.id, name: user.name, role: user.role };
            res.status(200).json({ message: 'Logged in', user: req.session.user });
        });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ error: 'Logout failed' });
        res.clearCookie('connect.sid'); // Clear the session cookie
        res.status(200).json({ message: 'Logged out' });
    });
});

app.get('/api/checkSession', (req, res) => {
    if (req.session.user) {
        res.status(200).json({ loggedIn: true, user: req.session.user });
    } else {
        res.status(401).json({ loggedIn: false });
    }
});

// --- API Endpoints ---

// Middleware to check if user is logged in
function isAuthenticated(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.status(401).json({ error: 'Not logged in' });
    }
}

// Middleware to check if user is admin
function isAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ error: 'Access denied: Admins only' });
    }
}

app.get('/api/getTurfs', isAuthenticated, (req, res) => {
    db.query('SELECT * FROM turfs', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/api/getBookings', isAuthenticated, (req, res) => {
    // MODIFIED: Joined with turfs to get the turf name
    const query = `
        SELECT b.*, t.name AS turf_name
        FROM bookings b
        JOIN turfs t ON b.turf_id = t.id
        WHERE b.user_id = ?
        ORDER BY b.date, b.start_time
    `;
    db.query(query, [req.session.user.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.post('/api/bookTurf', isAuthenticated, (req, res) => {
    const { turf_id, date, start_time, end_time } = req.body;
    const user_id = req.session.user.id;

    if (!turf_id || !date || !start_time || !end_time) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const bookingDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (bookingDate < today) {
        return res.status(400).json({ error: 'Invalid date: Cannot book past dates' });
    }

    // Check for conflicts
    db.query(
        'SELECT * FROM bookings WHERE turf_id = ? AND date = ? AND status = "confirmed" AND ((start_time >= ? AND start_time < ?) OR (end_time > ? AND end_time <= ?) OR (start_time <= ? AND end_time >= ?))',
        [turf_id, date, start_time, end_time, start_time, end_time, start_time, end_time],
        (err, results) => {
            if (err) return res.status(500).json({ error: 'DB error' });
            if (results.length > 0) {
                return res.status(409).json({ error: 'Booking conflict: Turf is already booked for this time' });
            }

            // Insert booking
            // FIXED: Added status = 'confirmed'
            db.query(
                'INSERT INTO bookings (user_id, turf_id, date, start_time, end_time, status) VALUES (?, ?, ?, ?, ?, "confirmed")',
                [user_id, turf_id, date, start_time, end_time],
                (err, result) => {
                    if (err) return res.status(500).json({ error: 'DB error' });
                    res.status(201).json({ message: 'Booked successfully', bookingId: result.insertId });
                }
            );
        }
    );
});

app.delete('/api/cancelBooking/:id', isAuthenticated, (req, res) => {
    const bookingId = parseInt(req.params.id);
    db.query('DELETE FROM bookings WHERE id = ? AND user_id = ?', [bookingId, req.session.user.id], (err, result) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Booking not found or not authorized' });
        res.status(200).json({ message: 'Booking canceled' });
    });
});

// --- Admin Endpoint ---

app.get('/api/getAllBookings', isAuthenticated, isAdmin, (req, res) => {
    db.query(`
        SELECT b.*, u.name AS user_name, t.name AS turf_name
        FROM bookings b
        JOIN users u ON b.user_id = u.id
        JOIN turfs t ON b.turf_id = t.id
        ORDER BY b.date, b.start_time
    `, (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

const PORT = 3001;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));