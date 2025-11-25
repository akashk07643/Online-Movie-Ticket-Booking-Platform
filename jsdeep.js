// Edited JavaScript code with full cancellation, seat locking, and functional My Bookings integration

class MovieBookingApp {
    constructor() {
        this.movies = this.getMovies();
        this.movieMap = new Map();
        this.selectedSeats = [];
        this.undoStack = new UndoStack();
        this.currentMovie = null;
        this.bookingQueue = new BookingQueue();
        this.theater = new Theater(8, 12); // 8 rows, 12 seats per row
        this.bookings = JSON.parse(localStorage.getItem('bookings')) || [];

        this.movies.forEach(movie => this.movieMap.set(movie.id, movie));

        this.initEventListeners();
        this.renderMovies();
    }

    initEventListeners() {
        document.getElementById('search-btn').addEventListener('click', () => this.handleSearch());
        document.getElementById('search-input').addEventListener('keyup', e => {
            if (e.key === 'Enter') this.handleSearch();
        });
        document.getElementById('genre-filter').addEventListener('change', () => this.filterMovies());
        document.getElementById('sort-rating').addEventListener('click', () => this.sortMoviesByRating());
        document.querySelector('.close-btn').addEventListener('click', () => this.closeSeatModal());
        document.getElementById('undo-btn').addEventListener('click', () => this.undoLastSelection());
        document.getElementById('confirm-booking').addEventListener('click', () => this.confirmBooking());
        document.getElementById('download-ticket').addEventListener('click', () => this.downloadTicket());
        document.getElementById('close-confirmation').addEventListener('click', () => this.closeConfirmationModal());
        document.querySelectorAll('nav ul li a')[3].addEventListener('click', e => {
            e.preventDefault();
            this.showMyBookings();
        });

        window.addEventListener('click', e => {
            if (e.target === document.getElementById('seat-modal')) this.closeSeatModal();
            if (e.target === document.getElementById('confirmation-modal')) this.closeConfirmationModal();
        });
    }

    getMovies() {
        return [
            { id: 1, title: 'Inception', genre: 'sci-fi', rating: 9, duration: '2h 28m', price: 10, posterUrl: 'inception.jpg' },
            { id: 2, title: 'The Godfather', genre: 'drama', rating: 9.2, duration: '2h 55m', price: 12, posterUrl: 'godfather.jpg' }
        ];
    }

    renderMovies() {
        const container = document.getElementById('movie-container');
        container.innerHTML = '';

        this.movies.forEach(movie => {
            const card = document.createElement('div');
            card.className = 'movie-card';
            card.innerHTML = `
                <img src="${movie.posterUrl}" alt="${movie.title}" class="movie-poster">
                <div class="movie-info">
                    <h3 class="movie-title">${movie.title}</h3>
                    <div class="movie-meta">
                        <span>${movie.genre.toUpperCase()}</span>
                        <span class="movie-rating">★ ${movie.rating}</span>
                    </div>
                    <div class="movie-meta">
                        <span>${movie.duration}</span>
                        <span class="movie-price">$${movie.price}</span>
                    </div>
                    <button class="book-btn" data-id="${movie.id}">Book Now</button>
                </div>`;
            card.querySelector('.book-btn').addEventListener('click', () => this.openSeatModal(movie.id));
            container.appendChild(card);
        });
    }

    openSeatModal(movieId) {
        this.currentMovie = this.movieMap.get(movieId);
        this.selectedSeats = [];
        this.undoStack = new UndoStack();
        this.renderTheaterLayout();
        document.getElementById('modal-movie-title').textContent = this.currentMovie.title;
        this.updateBookingSummary();
        document.getElementById('seat-modal').style.display = 'block';
    }

    closeSeatModal() {
        this.selectedSeats.forEach(seat => seat.deselect());
        this.selectedSeats = [];
        document.getElementById('seat-modal').style.display = 'none';
    }

    renderTheaterLayout() {
        const layout = document.getElementById('theater-layout');
        layout.innerHTML = '';

        this.theater.seats.forEach(row => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'seat-row';
            row.forEach(seat => {
                const div = document.createElement('div');
                div.className = `seat ${seat.status}`;
                div.textContent = `${seat.row}${seat.number}`;

                if (seat.status !== 'booked') {
                    div.addEventListener('click', () => this.handleSeatClick(seat));
                } else {
                    div.style.cursor = 'not-allowed';
                }

                rowDiv.appendChild(div);
            });
            layout.appendChild(rowDiv);
        });
    }

    handleSeatClick(seat) {
        if (seat.status === 'available' && seat.select()) {
            this.selectedSeats.push(seat);
            this.undoStack.push({ type: 'select', seat });
        } else if (seat.status === 'selected' && seat.deselect()) {
            this.selectedSeats = this.selectedSeats.filter(s => s !== seat);
            this.undoStack.push({ type: 'deselect', seat });
        }
        this.updateBookingSummary();
        this.renderTheaterLayout();
    }

    updateBookingSummary() {
        document.getElementById('selected-seats').textContent = this.selectedSeats.length
            ? this.selectedSeats.map(s => `${s.row}${s.number}`).join(', ')
            : 'None';
        document.getElementById('total-price').textContent = (this.selectedSeats.length * this.currentMovie.price).toFixed(2);
    }

    undoLastSelection() {
        const action = this.undoStack.pop();
        if (!action) return;

        if (action.type === 'select') {
            action.seat.deselect();
            this.selectedSeats = this.selectedSeats.filter(s => s !== action.seat);
        } else {
            action.seat.select();
            this.selectedSeats.push(action.seat);
        }

        this.updateBookingSummary();
        this.renderTheaterLayout();
    }

    confirmBooking() {
        if (this.selectedSeats.length === 0) return alert('Please select at least one seat.');

        this.selectedSeats.forEach(seat => seat.book());

        const booking = {
            id: Date.now(),
            movie: this.currentMovie,
            seats: this.selectedSeats.map(seat => `${seat.row}${seat.number}`),
            date: new Date().toLocaleDateString()
        };

        this.bookings.push(booking);
        localStorage.setItem('bookings', JSON.stringify(this.bookings));
        this.showConfirmation(booking);
        this.closeSeatModal();
    }

    showConfirmation(booking) {
        const ticketDetails = document.getElementById('ticket-details');
        ticketDetails.innerHTML = `
            <h3>${booking.movie.title}</h3>
            <p><strong>Seats:</strong> ${booking.seats.join(', ')}</p>
            <p><strong>Total Price:</strong> $${(booking.seats.length * booking.movie.price).toFixed(2)}</p>
            <p><strong>Booking Reference:</strong> BK-${booking.id}</p>
            <p><strong>Date:</strong> ${booking.date}</p>`;
        document.getElementById('confirmation-modal').style.display = 'block';
    }

    showMyBookings() {
        const content = this.bookings.map(b => `
            <div class="booking-item">
                <h4>${b.movie.title} (${b.date})</h4>
                <p>Seats: ${b.seats.join(', ')}</p>
                <p>Total: $${(b.seats.length * b.movie.price).toFixed(2)}</p>
                <button onclick="app.cancelBooking(${b.id})">Cancel</button>
            </div>
        `).join('') || '<p>No bookings found.</p>';
        document.getElementById('ticket-details').innerHTML = content;
        document.getElementById('confirmation-modal').style.display = 'block';
    }

    cancelBooking(id) {
        const booking = this.bookings.find(b => b.id === id);
        if (booking) {
            booking.seats.forEach(seatStr => {
                const row = seatStr.charAt(0);
                const number = parseInt(seatStr.slice(1));
                const seat = this.theater.getSeat(row, number);
                if (seat) seat.status = 'available';
            });
        }
        this.bookings = this.bookings.filter(b => b.id !== id);
        localStorage.setItem('bookings', JSON.stringify(this.bookings));
        this.showMyBookings();
    }

    closeConfirmationModal() {
        document.getElementById('confirmation-modal').style.display = 'none';
    }

    downloadTicket() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        doc.setFontSize(16);
        const lines = document.getElementById('ticket-details').innerText.split('\n');
        lines.forEach((line, i) => doc.text(line, 20, 30 + i * 10));
        doc.save('ticket.pdf');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new MovieBookingApp();
    const style = document.createElement('style');
    style.textContent = `@keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.2); } 100% { transform: scale(1.1); } }`;
    document.head.appendChild(style);
});