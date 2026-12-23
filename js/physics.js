// The equations. Every scene gets its numbers from here.
'use strict';
const Phys = (() => {
  const c = 299792458, G = 6.6743e-11, YEAR = 365.25 * 86400;
  const gamma = b => 1 / Math.sqrt((1 - b) * (1 + b));
  // 1-b given directly, for speeds too close to light for b itself to be precise
  const gammaNear = e => 1 / Math.sqrt(e * (2 - e));
  // Event (t,x) seen by someone moving at speed b along x (c = 1)
  const boost = (t, x, b) => { const g = gamma(b); return [g * (t - b * x), g * (x - b * t)]; };
  const doppler = (b, cos) => 1 / (gamma(b) * (1 - b * cos)); // cos: angle to the source in your own view
  const addSpeed = (u, v) => (u + v) / (1 + u * v);

  // Clocks around the Earth: gain or loss per day against a clock on the ground (sea level at the equator)
  const Re = 6378137, GMe = 3.986004418e14, spin = 465.1;
  function earthClock(h, orbiting = true) { // h in metres; returns microseconds per day {speed, height, net}
    const r = Re + h, day = 86400e6, v2 = orbiting ? GMe / r : 0;
    const height = (GMe / (c * c)) * (1 / Re - 1 / r) * day;
    const speed = -((v2 - (orbiting ? spin * spin : 0)) / (2 * c * c)) * day;
    return { speed, height, net: speed + height, v: Math.sqrt(v2) };
  }

  // Rest energy, in years of electricity for an average US home (about 10,500 kWh)
  const homeYear = 10500 * 3.6e6;
  const homes = kg => kg * c * c / homeYear;

  // Black hole, distances in units of the horizon radius
  const hover = r => Math.sqrt(1 - 1 / r); // clock rate of someone holding still at r
  const hoverAt = e => Math.sqrt(e / (1 + e)); // same, given height above the horizon as a fraction of its radius
  // Straight-down fall from rest at r0: r(tau) in units rs, tau in rs/c
  function fall(r0) {
    const k = Math.sqrt(r0 * r0 * r0); // tau = k/2 (eta + sin eta), r = r0/2 (1 + cos eta)
    return { total: k * Math.PI / 2, r(tau) { let a = 0, b = Math.PI; const T = tau * 2 / k; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; m + Math.sin(m) < T ? a = m : b = m; } return r0 / 2 * (1 + Math.cos(a)); } };
  }

  // Merging black holes: masses in Suns, leading-order chirp
  const Tsun = 4.925490947e-6; // one Sun's mass, in seconds
  function chirp(m1, m2) {
    const m = m1 + m2, mc = (m1 * m2) ** .6 / m ** .2, k = 5 / 256 / (mc * Tsun) ** (5 / 3) / Math.PI ** (8 / 3);
    const nu = m1 * m2 / (m * m);
    const spin = nu * (2 * Math.sqrt(3) - 3.871 * nu + 4.028 * nu * nu); // spin of the hole left behind (no spin to start with)
    const mf = m * (1 - nu * (1 - 2 * Math.sqrt(2) / 3) - .5698 * nu * nu); // its mass, after the waves have left
    const fRing = (1.5251 - 1.1568 * (1 - spin) ** .1292) / (TAU * mf * Tsun);
    const tauRing = (.7 + 1.4187 * (1 - spin) ** -.499) / (Math.PI * fRing);
    const fPeak = Math.min(fRing * .8, .11 / (m * Tsun) / Math.PI * 1.55);
    const f = tau => (k / Math.max(tau, 1e-9)) ** (3 / 8);
    const tauAt = fr => k / fr ** (8 / 3);
    return { m, mc, mf, spin, fRing, tauRing, f, tauAt, fPeak, lost: m - mf };
  }

  // Planet around a star with the first correction from general relativity (units: rs small, GM = 1)
  function accel(x, z, vx, vz, GM, corr) {
    const r2 = x * x + z * z, r = Math.sqrt(r2), L = x * vz - z * vx, a = -GM / (r2 * r) * (1 + corr * 3 * L * L / r2);
    return [a * x, a * z];
  }
  return { c, G, YEAR, gamma, gammaNear, boost, doppler, addSpeed, earthClock, homes, hover, hoverAt, fall, chirp, accel, Re };
})();

// ---- number formatting ----------------------------------------------------
const Fmt = {
  // percent of light speed; keeps showing nines so it never rounds up to 100%
  pct(b) { const e = 1 - b; if (b < .0005) return '0%'; if (b < .995) return (b * 100).toFixed(b < .1 ? 1 : 0) + '%'; const d = Math.min(12, Math.max(1, Math.ceil(-Math.log10(e)) - 2 + 1)); const k = 10 ** d; return (Math.floor(b * 100 * k + 1e-9) / k).toFixed(d) + '%'; },
  int: n => Math.round(n).toLocaleString('en-US'),
  big(n) { const a = Math.abs(n); if (a >= 1e12) return +(n / 1e12).toPrecision(3) + ' trillion'; if (a >= 1e9) return +(n / 1e9).toPrecision(3) + ' billion'; if (a >= 1e6) return +(n / 1e6).toPrecision(3) + ' million'; if (a >= 1e4) return Math.round(+n.toPrecision(3)).toLocaleString('en-US'); if (a >= 100) return Math.round(n).toLocaleString('en-US'); return +n.toPrecision(a >= 10 ? 3 : 2) + ''; },
  span(y) { // a time in years, in the friendliest unit
    const s = y * Phys.YEAR; const u = (n, w) => { const t = n >= 100 ? Fmt.int(n) : n >= 10 ? n.toFixed(0) : (+n.toFixed(1)) + ''; return t + ' ' + w + (t === '1' ? '' : 's'); };
    if (s < 60) return u(s, 'second'); if (s < 3600) return u(s / 60, 'minute'); if (s < 172800) return u(s / 3600, 'hour'); if (s < 60 * 86400) return u(s / 86400, 'day'); if (y < 1.5) return u(y * 12, 'month'); if (y < 1e4) return u(y, 'year'); return Fmt.big(y) + ' years';
  },
};
