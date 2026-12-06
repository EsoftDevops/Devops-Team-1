const API_BASE_URL = "http://localhost:3000";

const FALLBACK_SERVICES = [
  { id: 1, name: "Reformer (Beginner)", category: "Reformer", duration: "50 mins", price: "LKR 8,500" },
  { id: 2, name: "Reformer (Intermediate)", category: "Reformer", duration: "50 mins", price: "LKR 8,500" },
  { id: 3, name: "Mat & Chair (Beginner)", category: "Mat and Chair", duration: "45 mins", price: "LKR 6,500" },
  { id: 4, name: "Mat Sculpt", category: "Mat and Chair", duration: "45 mins", price: "LKR 6,000" },
  { id: 5, name: "Nufloe Loaded", category: "Cardio", duration: "50 mins", price: "LKR 7,000" }
];

const TIME_SLOTS = ["08:00 AM", "09:30 AM", "11:00 AM", "04:30 PM", "06:00 PM"];

let services = [];
let selectedCategory = "All";
let selectedService = null;
let selectedDate = "";
let selectedTimeSlot = "";

const categoriesListEl = document.getElementById("categories-list");
const servicesListEl = document.getElementById("services-list");
const datetimePickerEl = document.getElementById("datetime-picker");
const confirmationEl = document.getElementById("booking-confirmation");

async function loadServices() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/services`);
    if (!response.ok) throw new Error("API response not OK");
    services = await response.json();
  } catch (error) {
    console.warn("Using fallback sample services until Service API is running:", error.message);
    services = FALLBACK_SERVICES;
  }

  renderCategories();
  renderServices();
  renderDateTimePicker();
  renderSummary();
}

function renderCategories() {
  const uniqueCategories = ["All", ...new Set(services.map((item) => item.category))];
  categoriesListEl.innerHTML = "";

  uniqueCategories.forEach((category) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = category;
    if (category === selectedCategory) {
      btn.classList.add("active");
    }
    btn.addEventListener("click", () => {
      selectedCategory = category;
      renderCategories();
      renderServices();
    });
    categoriesListEl.appendChild(btn);
  });
}

function renderServices() {
  servicesListEl.innerHTML = "";

  const filtered =
    selectedCategory === "All"
      ? services
      : services.filter((item) => item.category === selectedCategory);

  filtered.forEach((service) => {
    const card = document.createElement("div");
    card.className = "service-card";
    if (selectedService && selectedService.id === service.id) {
      card.classList.add("selected");
    }

    card.innerHTML = `
      <h3>${service.name}</h3>
      <p>Category: ${service.category} | Duration: ${service.duration}</p>
      <p><strong>${service.price}</strong></p>
      <button type="button">${selectedService && selectedService.id === service.id ? "Selected" : "Select Class"}</button>
    `;

    card.querySelector("button").addEventListener("click", () => {
      selectedService = service;
      renderServices();
      renderSummary();
    });

    servicesListEl.appendChild(card);
  });
}

function renderDateTimePicker() {
  datetimePickerEl.innerHTML = `
    <label for="booking-date">Choose Date:</label>
    <input type="date" id="booking-date" value="${selectedDate}" />
    <div id="time-slots"></div>
  `;

  const dateInput = document.getElementById("booking-date");
  dateInput.addEventListener("change", (e) => {
    selectedDate = e.target.value;
    renderSummary();
  });

  const slotsContainer = document.getElementById("time-slots");
  TIME_SLOTS.forEach((slot) => {
    const slotBtn = document.createElement("button");
    slotBtn.type = "button";
    slotBtn.textContent = slot;
    if (slot === selectedTimeSlot) {
      slotBtn.classList.add("active");
    }
    slotBtn.addEventListener("click", () => {
      selectedTimeSlot = slot;
      renderDateTimePicker();
      renderSummary();
    });
    slotsContainer.appendChild(slotBtn);
  });
}

function renderSummary() {
  confirmationEl.innerHTML = `
    <p><strong>Class:</strong> ${selectedService ? `${selectedService.name} (${selectedService.price})` : "Not selected yet"}</p>
    <p><strong>Date:</strong> ${selectedDate || "Not selected yet"}</p>
    <p><strong>Time Slot:</strong> ${selectedTimeSlot || "Not selected yet"}</p>

    <form id="booking-form">
      <div class="form-row">
        <label for="customer-name">Full Name:</label>
        <input type="text" id="customer-name" placeholder="Enter your full name" required />
      </div>
      <div class="form-row">
        <label for="customer-email">Email Address:</label>
        <input type="email" id="customer-email" placeholder="you@example.com" required />
      </div>
      <button type="submit" id="confirm-booking-btn">Confirm Booking</button>
    </form>
    <div id="booking-message"></div>
  `;

  document.getElementById("booking-form").addEventListener("submit", handleBookingSubmit);
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  const messageEl = document.getElementById("booking-message");

  if (!selectedService || !selectedDate || !selectedTimeSlot) {
    messageEl.innerHTML = `<p class="error-msg">Please select a class, a date, and a time slot before confirming.</p>`;
    return;
  }

  const bookingPayload = {
    serviceId: selectedService.id,
    serviceName: selectedService.name,
    date: selectedDate,
    timeSlot: selectedTimeSlot,
    customerName: document.getElementById("customer-name").value.trim(),
    customerEmail: document.getElementById("customer-email").value.trim()
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bookingPayload)
    });

    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const result = await response.json();

    messageEl.innerHTML = `
      <div class="success-box">
        <h3>Booking Confirmed!</h3>
        <p><strong>Reference ID:</strong> ${result.bookingId || result.id || "CONFIRMED"}</p>
        <p><strong>Class:</strong> ${bookingPayload.serviceName}</p>
        <p><strong>Date &amp; Time:</strong> ${bookingPayload.date} at ${bookingPayload.timeSlot}</p>
        <p><strong>Booked For:</strong> ${bookingPayload.customerName} (${bookingPayload.customerEmail})</p>
      </div>
    `;
  } catch (error) {
    console.warn("Book a Service API not reachable yet:", error.message);
    messageEl.innerHTML = `
      <div class="success-box">
        <h3>Booking Preview Confirmed (Offline Demo Mode)</h3>
        <p>Member 04's API (<code>POST /api/bookings</code>) is not running yet, so here is the exact payload ready to send:</p>
        <p><strong>Class:</strong> ${bookingPayload.serviceName} | <strong>Date &amp; Time:</strong> ${bookingPayload.date} at ${bookingPayload.timeSlot}</p>
        <p><strong>Customer:</strong> ${bookingPayload.customerName} (${bookingPayload.customerEmail})</p>
      </div>
    `;
  }
}
loadServices();