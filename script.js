// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
const menu = document.getElementById('menu');
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  menu.classList.remove('open');
  menuBtn.setAttribute('aria-expanded', 'false');
}));

// Performer card: on touch screens (no hover), swap photo <-> certificates while it is on screen
const swapCard = document.querySelector('.award-swap');
let swapTimer = null;
if (swapCard && window.matchMedia('(hover: none)').matches && 'IntersectionObserver' in window
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !swapTimer) swapTimer = setInterval(() => swapCard.classList.toggle('show-b'), 3000);
    if (!en.isIntersecting && swapTimer) { clearInterval(swapTimer); swapTimer = null; }
  }, { threshold: 0.5 }).observe(swapCard);
}

// Fade sections in on scroll
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.section .wrap').forEach(el => { el.classList.add('reveal'); io.observe(el); });
}
