// ListedLot site: waitlist form.
//
// Paste the address your form service gives you between the quotes. Any service that accepts a JSON POST
// works (Formspree, Basin, a Google Apps Script web app, your own server). Until it is set, the form tells
// the visitor the waitlist is not open instead of pretending to save.
const WAITLIST_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwc9BaMdLSebvxspjVKNjh76uxbkMDPBvrY1ZV649Zr8QbjX8_ClkFrb02Z6dO-4JfP/exec';

(function () {
  const form = document.getElementById('waitlist');
  if (!form) return;
  const done = document.getElementById('wl-done');
  const error = document.getElementById('wl-error');
  const button = document.getElementById('wl-submit');

  // Where the visitor came from, kept with the signup so each channel can be counted.
  // Only campaign labels and the ad click id are read; nothing personal goes in or comes out of the URL.
  const params = new URLSearchParams(location.search);
  const source = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid'].forEach(function (k) {
    const v = params.get(k);
    if (v) source[k] = v.slice(0, 200);
  });
  if (document.referrer) {
    try { source.referrer = new URL(document.referrer).hostname; } catch (e) { /* ignore */ }
  }

  function fail(text) {
    error.textContent = text;
    error.hidden = false;
    button.disabled = false;
    button.textContent = 'Join the waitlist';
  }

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    error.hidden = true;
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fail('Enter your email address, like name@example.com.');
      form.email.focus();
      return;
    }
    if (!WAITLIST_ENDPOINT) {
      fail('The waitlist is not open yet. Please check back soon.');
      return;
    }
    const data = Object.assign({
      email: email,
      sells_on: Array.from(form.querySelectorAll('input[name="sells_on"]:checked')).map(function (c) { return c.value; }).join(', '),
      buys_lots: form.buys_lots.value,
      computer: form.computer.value,
      website: form.website.value,   // hidden field; only bots fill it in
      page: location.pathname
    }, source);

    button.disabled = true;
    button.textContent = 'Saving...';
    try {
      // A Google Apps Script address cannot answer the browser's pre-check for JSON posts, so it gets the same
      // JSON sent as plain text. Every other service gets ordinary JSON.
      const google = /^https:\/\/script\.google\.com\//.test(WAITLIST_ENDPOINT);
      const res = await fetch(WAITLIST_ENDPOINT, {
        method: 'POST',
        headers: google ? { 'Content-Type': 'text/plain;charset=utf-8' }
                        : { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('status ' + res.status);
      if (google) {
        const answer = await res.json();
        if (!answer.ok) throw new Error(answer.error || 'not saved');
      }
      form.hidden = true;
      done.hidden = false;
      // If the Meta Pixel is on the page, count the signup. Harmless when it is not.
      if (typeof window.fbq === 'function') window.fbq('track', 'Lead');
    } catch (e) {
      fail('That did not save. Check your connection and try again.');
    }
  });
})();
