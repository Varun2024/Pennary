// Pennary launch site. No dependencies, no tracking.

const INK = '#16140F';
const LIME = '#C8F03C';
const FOLD = '#9DBF2C';
const SHINE = '#F3EFE6';

const BODY = 'M28 18Q28 12 34 12H60L72 24V88L68.3 83 64.7 88 61 83 57.3 88 53.7 83 50 88 46.3 83 42.7 88 39 83 35.3 88 31.7 83 28 88Z';

const line = (d, width = 2.8) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const eyes = (r) =>
  `<circle cx="42" cy="40" r="${r}" fill="${INK}"/><circle cx="58" cy="40" r="${r}" fill="${INK}"/>` +
  `<circle cx="43.3" cy="38.6" r="1.1" fill="${SHINE}"/><circle cx="59.3" cy="38.6" r="1.1" fill="${SHINE}"/>`;

// The same five faces Penn has in the app.
const FACES = {
  calm: eyes(3.6) + line('M45 50Q50 53.5 55 50'),
  happy: eyes(3.9) + line('M43 49Q50 57 57 49'),
  proud: line('M38 42Q42 35.5 46 42') + line('M54 42Q58 35.5 62 42') + `<path d="M43 48H57Q57 57 50 57Q43 57 43 48Z" fill="${INK}"/>`,
  worried: eyes(3.3) + line('M37 34.5L46 32', 2.4) + line('M63 34.5L54 32', 2.4) + line('M45 54Q50 49.5 55 54'),
  sleepy: line('M38 41H46') + line('M54 41H62') + `<circle cx="50" cy="51.5" r="2.2" fill="${INK}"/>`,
};

// What brings each mood on, with example lines in Penn's own wording.
const MOOD_LINES = {
  happy: 'Happy when today is under its limit: "₹350 still safe to spend today."',
  proud: 'Proud of a streak or a no-spend day: "5 days logged in a row. Keep the chain going."',
  worried: 'Worried by an overdue bill or a passed limit: "1 bill is past the due date. Pay, then mark it in Bills."',
  sleepy: 'Sleepy until the first entry of the day: "Nothing in the diary yet today."',
  calm: 'Calm when a category is running low: "Food has ₹400 left for this month. Go easy."',
};

const HELLOS = ["I'm Penn. I keep the diary.", 'Tap the lime button when you spend.', 'Bills first, then the fun money.', 'A no-spend day is a win.'];

function drawPenn(el, mood) {
  const face = FACES[mood] || FACES.happy;
  el.dataset.penn = mood;
  el.innerHTML =
    `<svg viewBox="0 0 100 100" focusable="false" aria-hidden="true">` +
    `<path d="${BODY}" fill="${LIME}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<path d="M60 12V20Q60 24 64 24H72Z" fill="${FOLD}"/>` +
    `<path d="M35 65H65M35 72H53" stroke="${INK}" stroke-opacity="0.26" stroke-width="3" stroke-linecap="round"/>` +
    face +
    `</svg>`;
}

function hop(el) {
  el.classList.remove('is-hopping');
  // Reading a layout value restarts the animation when the class is re-added.
  void el.offsetWidth;
  el.classList.add('is-hopping');
}

document.querySelectorAll('[data-penn]').forEach((el) => drawPenn(el, el.dataset.penn));

// Hero Penn: tap for a hop, a blink and a new line.
const heroPenn = document.querySelector('[data-penn-tap]');
const heroLine = document.querySelector('[data-penn-line]');
if (heroPenn && heroLine) {
  let turn = 0;
  heroPenn.addEventListener('click', () => {
    turn = (turn + 1) % HELLOS.length;
    heroLine.textContent = HELLOS[turn];
    drawPenn(heroPenn, 'sleepy');
    setTimeout(() => drawPenn(heroPenn, 'happy'), 140);
    hop(heroPenn);
  });
}

// Mood picker.
const moodTarget = document.querySelector('[data-mood-target]');
const moodLine = document.querySelector('[data-mood-line]');
const moodButtons = document.querySelectorAll('[data-mood]');
function setMood(mood) {
  if (!moodTarget || !moodLine) return;
  drawPenn(moodTarget, mood);
  hop(moodTarget);
  moodLine.textContent = MOOD_LINES[mood];
  moodButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mood === mood)));
}
moodButtons.forEach((button) => button.addEventListener('click', () => setMood(button.dataset.mood)));
if (moodLine) moodLine.textContent = MOOD_LINES.happy;

// Indian digit grouping: 1234567 -> 12,34,567
function rupees(value) {
  const digits = String(Math.abs(Math.round(value)));
  const grouped = digits.length <= 3 ? digits : `${digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${digits.slice(-3)}`;
  return `${value < 0 ? '-' : ''}₹${grouped}`;
}

// The calculator uses the app's own rule: (budget - spent - unpaid bills) / days left, rounded down.
const inputs = {
  budget: document.getElementById('m-budget'),
  spent: document.getElementById('m-spent'),
  bills: document.getElementById('m-bills'),
  days: document.getElementById('m-days'),
};
const out = (name) => document.querySelector(`[data-out="${name}"]`);

function recalc() {
  if (!inputs.budget) return;
  const budget = Number(inputs.budget.value);
  const spent = Number(inputs.spent.value);
  const bills = Number(inputs.bills.value);
  const days = Number(inputs.days.value);
  const pool = budget - spent - bills;
  const perDay = Math.floor(pool / days);

  out('budget').textContent = rupees(budget);
  out('spent').textContent = rupees(spent);
  out('bills').textContent = rupees(bills);
  out('days').textContent = String(days);

  const figure = out('figure');
  figure.textContent = rupees(Math.abs(perDay));
  figure.classList.toggle('is-over', perDay < 0);
  out('label').textContent = perDay < 0 ? 'Over budget, per day, by' : 'Safe to spend today';
  out('note').textContent =
    perDay < 0
      ? `${rupees(-pool)} more than the budget allows. Pennary shows this in red, and Penn looks worried.`
      : `${rupees(pool)} left after bills, over ${days} ${days === 1 ? 'day' : 'days'}.`;
}
Object.values(inputs).forEach((input) => input && input.addEventListener('input', recalc));
recalc();

// Sections rise into place once, as they are first scrolled to.
const reveal = document.querySelectorAll('.feature, .receipt-band, .meet, .also, .slip, .facts li');
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  reveal.forEach((el) => {
    el.classList.add('will-rise');
    observer.observe(el);
  });
}
