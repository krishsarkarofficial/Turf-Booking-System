document.addEventListener('DOMContentLoaded', checkSessionAdmin);

// 1. Check if user is logged in AND is an admin
async function checkSessionAdmin() {
    try {
        const response = await fetch('/api/checkSession');
        if (!response.ok) {
            // Not logged in
            window.location.href = 'login.html';
            return;
        }
        
        const data = await response.json();
        if (data.user.role !== 'admin') {
            // Not an admin
            alert('Access Denied. You are not an admin.');
            window.location.href = 'login.html'; // Or 'user.html'
            return;
        }
        
        // Logged in as admin, load page content
        loadAllBookings();
        setupBackButton();

    } catch (err) {
        console.error('Session check failed', err);
        window.location.href = 'login.html';
    }
}

// 2. Load all bookings from the admin endpoint
async function loadAllBookings() {
    try {
        const response = await fetch('/api/getAllBookings');
        
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                alert('Authentication failed. Redirecting to login.');
                window.location.href = 'login.html';
            }
            throw new Error('Failed to load bookings: ' + response.status);
        }

        const bookings = await response.json();
        displayBookings(bookings);

    } catch (err) {
        console.error(err);
        const tbody = document.getElementById('bookingsBody');
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: red;">Error loading bookings: ${err.message}</td></tr>`;
    }
}

// 3. Display the bookings in the table
function displayBookings(bookings) {
    const tbody = document.getElementById('bookingsBody');
    tbody.innerHTML = ''; // Clear existing rows

    if (bookings.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No bookings found.</td></tr>';
        return;
    }

    // FIXED: No more mock data. The API provides user_name and turf_name.
    bookings.forEach(booking => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${booking.user_name || 'Unknown User'}</td>
            <td>${booking.turf_name || 'Unknown Turf'}</td>
            <td>${new Date(booking.date).toLocaleDateString()}</td>
            <td>${booking.start_time}</td>
            <td>${booking.end_time}</td>
            <td>${booking.status}</td>
        `;
        tbody.appendChild(row);
    });
}

// 4. Set up the back button
function setupBackButton() {
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = 'user.html'; // Redirect back to user portal
    });
}