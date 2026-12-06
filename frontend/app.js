// Navigate to the booking page when the main hero CTA button is clicked
const heroBookBtn = document.getElementById("heroBookBtn");
if (heroBookBtn) {
  heroBookBtn.addEventListener("click", () => {
    window.location.href = "booking.html";
  });
}

// Navigate to the booking page with the selected category pre-attached
const categoryButtons = document.querySelectorAll(".book-trigger");
categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const category = button.getAttribute("data-category");
    window.location.href = `booking.html?category=${encodeURIComponent(category)}`;
  });
});

// Smooth scrolling for in-page navigation links (#classes, #about)
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", (e) => {
    const targetId = anchor.getAttribute("href");
    const targetElement = document.querySelector(targetId);
    if (targetElement) {
      e.preventDefault();
      targetElement.scrollIntoView({ behavior: "smooth" });
    }
  });
});