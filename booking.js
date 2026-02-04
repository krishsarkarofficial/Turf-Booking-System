document.getElementById('bookingForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const turfId = document.getElementById('turfSelect').value;
    const date = document.getElementById('bookingDate').value;
    const startTime = document.getElementById('startTime').value;
    const duration = parseInt(document.getElementById('duration').value);
    
    // Calculate end time
    const start = new Date(`${date}T${startTime}`);
    const end = new Date(start.getTime() + duration * 60 * 60 * 1000);
    const endTime = end.toTimeString().slice(0, 5);
    
    // Validate (basic: no past dates)
    if (new Date(date) < new Date().setHours(0,0,0,0)) {
        alert('Cannot book past dates.');
        return;
    }
    
    // Submit to backend
    fetch('/api/bookTurf', { // Replace with your endpoint
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turf_id: turfId, date, start_time: startTime, end_time: endTime })
    })
    .then(response => {
        if (response.ok) {
            alert('Booking successful!');
            document.getElementById('bookingModal').style.display = 'none';
            loadBookings(); // Refresh bookings
        } else {
            alert('Booking failed (e.g., conflict).');
        }
    })
    .catch(err => alert('Error: ' + err.message));
});