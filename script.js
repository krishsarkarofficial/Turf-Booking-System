// Global cache for turf data
let allTurfs = [];

document.addEventListener('DOMContentLoaded', checkSession);

// 1. Check if user is logged in
async function checkSession() {
    try {
        const response = await fetch('/api/checkSession');
        if (!response.ok) {
            // Not logged in, redirect
            window.location.href = 'login.html';
            return;
        }
        
        // Logged in, load page content
        const data = await response.json();
        console.log('Welcome,', data.user.name);

        // Now that we're authenticated, set up the page
        loadTurfs();
        loadBookings();
        setupLogout();
        setupModal();
        setupBookingForm(); // This logic was in booking.js

    } catch (err) {
        console.error('Session check failed', err);
        window.location.href = 'login.html';
    }
}

// 2. Load all available turfs
async function loadTurfs() {
    const turfsList = document.getElementById('turfsList');
    try {
        const response = await fetch('/api/getTurfs');
        if (!response.ok) {
            throw new Error('Failed to fetch turfs');
        }
        const turfs = await response.json();
        allTurfs = turfs; // Save to global cache

        turfsList.innerHTML = ''; // Clear "Loading..."
        if (turfs.length === 0) {
            turfsList.innerHTML = '<p>No turfs available at the moment.</p>';
            return;
        }

        turfs.forEach(turf => {
            const card = document.createElement('div');
            card.className = 'turf-card';
            card.innerHTML = `
                <div>
                    <h3>${turf.name}</h3>
                    <p>Location: ${turf.location}</p>
                    <p>Price: $${turf.price_per_hour}/hour</p>
                </div>
                <button class="book-btn" data-turf-id="${turf.id}">Book</button>
            `;
            turfsList.appendChild(card);
        });

        // Attach event listeners to new book buttons
        document.querySelectorAll('.book-btn').forEach(btn => {
            btn.addEventListener('click', () => openBookingModal(btn.dataset.turfId));
        });

    } catch (err) {
        console.error(err);
        turfsList.innerHTML = '<p>Error loading turfs. Please try again later.</p>';
    }
}

// 3. Load the user's personal bookings
async function loadBookings() {
    const bookingsList = document.getElementById('bookingsList');
    try {
        const response = await fetch('/api/getBookings');
        if (!response.ok) {
            throw new Error('Failed to fetch bookings');
        }
        const bookings = await response.json();

        bookingsList.innerHTML = ''; // Clear "Loading..."
        if (bookings.length === 0) {
            bookingsList.innerHTML = '<p>You have no active bookings.</p>';
            return;
        }

        bookings.forEach(booking => {
            const card = document.createElement('div');
            card.className = 'booking-card';
            // Use turf_name from the API (we fixed the endpoint)
            card.innerHTML = `
                <div>
                    <h3>${booking.turf_name}</h3>
                    <p>Date: ${new Date(booking.date).toLocaleDateString()}, Time: ${booking.start_time} - ${booking.end_time}</p>
                    <p>Status: ${booking.status}</p>
                </div>
                <button class="cancel-btn" data-booking-id="${booking.id}">Cancel</button>
            `;
            bookingsList.appendChild(card);
        });

        // Attach event listeners to new cancel buttons
        document.querySelectorAll('.cancel-btn').forEach(btn => {
            btn.addEventListener('click', () => cancelBooking(btn.dataset.bookingId));
        });

    } catch (err) {
        console.error(err);
        bookingsList.innerHTML = '<p>Error loading your bookings.</p>';
    }
}

// 4. Set up the logout button
function setupLogout() {
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try {
            await fetch('/api/logout', { method: 'POST' });
            window.location.href = 'login.html'; // Redirect to login
        } catch (err) {
            alert('Logout failed: ' + err.message);
        }
    });
}

// 5. Set up modal open/close logic
function setupModal() {
    const modal = document.getElementById('bookingModal');
    const closeBtn = document.querySelector('.close');
    closeBtn.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
    });
}

// 6. Logic to open the booking modal
function openBookingModal(turfId) {
    const modal = document.getElementById('bookingModal');
    const turfSelect = document.getElementById('turfSelect');
    
    // Populate the dropdown with all turfs from our global cache
    turfSelect.innerHTML = '';
    allTurfs.forEach(turf => {
        const option = document.createElement('option');
        option.value = turf.id;
        option.textContent = `${turf.name} ($${turf.price_per_hour}/hr)`;
        turfSelect.appendChild(option);
    });

    // Set the selected turf
    turfSelect.value = turfId;
    
    // Clear old form data
    document.getElementById('bookingDate').value = '';
    document.getElementById('startTime').value = '';
    document.getElementById('duration').value = '1';
    
    modal.style.display = 'block';
}

// 7. Logic to handle booking cancellation
async function cancelBooking(bookingId) {
    if (confirm('Are you sure you want to cancel this booking?')) {
        try {
            const response = await fetch(`/api/cancelBooking/${bookingId}`, { method: 'DELETE' });
            const data = await response.json();

            if (response.ok) {
                alert('Booking canceled!');
                loadBookings(); // Refresh the bookings list
            } else {
                alert('Cancellation failed: ' + data.error);
            }
        } catch (err) {
            alert('Error: ' + err.message);
        }
    }
}

// 8. Set up the booking form (logic from booking.js)
function setupBookingForm() {
    document.getElementById('bookingForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const turfId = document.getElementById('turfSelect').value;
        const date = document.getElementById('bookingDate').value;
        const startTime = document.getElementById('startTime').value;
        const duration = parseInt(document.getElementById('duration').value);
        
        // Calculate end time
        const start = new Date(`${date}T${startTime}`);
        const end = new Date(start.getTime() + duration * 60 * 60 * 1000);
        
        // Format time as HH:MM
        const endTime = end.toTimeString().slice(0, 5);
        
        // Validate (basic: no past dates)
        if (new Date(date) < new Date().setHours(0,0,0,0)) {
            alert('Cannot book past dates.');
            return;
        }

        try {
            const response = await fetch('/api/bookTurf', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    turf_id: turfId, 
                    date, 
                    start_time: startTime, 
                    end_time: endTime 
                })
            });

            const data = await response.json();

            if (response.ok) {
                alert('Booking successful!');
                document.getElementById('bookingModal').style.display = 'none';
                loadBookings(); // Refresh bookings
            } else {
                alert('Booking failed: ' + data.error);
            }
        } catch (err) {
            alert('Error: ' + err.message);
        }
    });
}