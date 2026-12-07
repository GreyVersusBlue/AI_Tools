/* st-model.js — the model of 142 Seasons & Tilt (improvement list S11, AI-236).
   `window.SeasonsModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/seasons-and-tilt/test/st-model.test.mjs (npm run test:seasons-tilt).

   THE IDEA (NGSS MS-ESS1-1, the seasons). Earth's axis is tilted 23.44 degrees from upright to the
   plane of its orbit, and it keeps pointing the same way in space (toward Polaris) all year. So for
   half the year the north end of the axis is on the Sun's side and for half the year it is on the
   far side. That changes how high the Sun climbs at noon and how many hours it is up, and those two
   are the seasons. Earth's distance from the Sun changes too, by about 3 percent, but Earth is
   NEAREST the Sun in early January, in the northern winter: distance is not the cause.

   THE FORMULAS (the spec's, science.md "### S11"; angles in degrees unless named radians):
       day         1 = Jan 1 ... 365 = Dec 31 (a 365-day year); fractions are allowed
       lam         the Sun's ecliptic longitude, 360 (day - 79.5) / 365.25. 79.5 puts lam = 0 at the
                   March equinox, about Mar 20. Uniform in time (Earth's speed along its orbit
                   varies by about 3 percent, which this leaves out), so a date is good to about
                   2 days, which a classroom model can live with.
       delta       the Sun's declination, asin(sin(eps) sin(lam)): the latitude where the Sun is
                   straight overhead at noon. eps is the tilt.
       cosH        -tan(phi) tan(delta), phi the latitude. H is the Sun's hour angle at sunset.
       day length  2 acos(clamp(cosH, -1, 1)) x 12 / pi hours. cosH >= 1: the Sun never rises
                   (0 h, polar night); cosH <= -1: it never sets (24 h, polar day). This is the
                   geometric day, the Sun's centre on a flat horizon with no air: an almanac's
                   sunrise-to-sunset is longer, by about 6 to 11 minutes at middle latitudes and
                   more near the poles, because the air bends the light and sunrise is counted at
                   the Sun's top edge.
       noon height 90 - |phi - delta|: how high the Sun is at local noon. Below 0 it is under the
                   horizon all day.
       sunlight    the daily-mean sunlight on 1 square metre of level ground at the top of the
                   atmosphere, (S0 / pi)(H sin(phi) sin(delta) + cos(phi) cos(delta) sin(H)), H in
                   radians, S0 = 1361 W/m2 (the solar constant). The page shows it as a share of
                   the year's most at that latitude. The spec's formula leaves out the 1/r^2 change
                   with distance (at most 3.4 percent each way), so the number is the tilt's effect
                   alone; the distance readout is beside it.
       distance    r = 1 - 0.0167 cos(2 pi (day - 3) / 365.25) AU: nearest about Jan 3 (0.983 AU,
                   147 million km), farthest about Jul 4 (1.017 AU, 152 million km). 1 AU is
                   149.598 million km.
       seasons     by date, astronomical: northern spring from day 79 (Mar 20), summer from 172
                   (Jun 21), autumn from 265 (Sep 22), winter from 355 (Dec 21); the Southern
                   Hemisphere has the opposite season on the same date.

   API
       SeasonsModel.TILT (23.44), S0 (1361), AU_KM (149.598e6), PERIHELION_DAY (3), ECC (0.0167)
       SeasonsModel.lam(day)                    degrees, 0 to 360
       SeasonsModel.declination(day, eps)       degrees
       SeasonsModel.dayLength(phi, delta)       hours, 0 to 24
       SeasonsModel.noonHeight(phi, delta)      degrees (negative: below the horizon)
       SeasonsModel.sunlight(phi, delta)        W/m2, daily mean, top of the atmosphere
       SeasonsModel.yearSunlightMax(phi, eps)   the most `sunlight` reaches over days 1..365
       SeasonsModel.sunlightShare(day, phi, eps)  sunlight / the year's most, 0..1, or null when the
                                                  latitude gets none all year (a pole at tilt 0)
       SeasonsModel.distanceAU(day), distanceKm(day)
       SeasonsModel.at(day, phi, eps)           every number above for one moment, in one object
       SeasonsModel.season(day, hemisphere)     'spring' | 'summer' | 'autumn' | 'winter';
                                                hemisphere 'N' or 'S'
       SeasonsModel.wrapDay(day)                day folded into [1, 366)
       SeasonsModel.dateLabel(day)              'Jun 21' (the day rounded, a 365-day year)
       SeasonsModel.hoursText(h)                '14 h 50 min', '24 h', '0 h' (to the minute)
       SeasonsModel.latText(phi)                '40° N', '33.9° S', '0° (the equator)'
       SeasonsModel.degText(v)                  one decimal, a true minus sign, no -0.0 */
(function (global) {
  'use strict';

  var TILT = 23.44;
  var S0 = 1361;
  var AU_KM = 149.598e6;
  var ECC = 0.0167;
  var PERIHELION_DAY = 3;
  var EQUINOX_DAY = 79.5;
  var YEAR = 365.25;
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function lam(day) {
    var l = 360 * (day - EQUINOX_DAY) / YEAR;
    l = l % 360;
    return l < 0 ? l + 360 : l;
  }

  function declination(day, eps) {
    if (eps === undefined) eps = TILT;
    return Math.asin(Math.sin(eps * D2R) * Math.sin(lam(day) * D2R)) * R2D;
  }

  /* cos of the sunset hour angle. At a pole tan() is about 1.6e16, not infinite, so the product
     with a declination of exactly 0 is 0 (12 h, the Sun circling on the horizon), and with any
     other declination it is far past +-1, which the clamp turns into 0 h or 24 h. */
  function cosH(phi, delta) {
    return -Math.tan(phi * D2R) * Math.tan(delta * D2R);
  }

  function hourAngle(phi, delta) {           /* radians, 0..pi */
    return Math.acos(clamp(cosH(phi, delta), -1, 1));
  }

  function dayLength(phi, delta) {
    return 2 * hourAngle(phi, delta) * 12 / Math.PI;
  }

  function noonHeight(phi, delta) {
    return 90 - Math.abs(phi - delta);
  }

  function sunlight(phi, delta) {
    var H = hourAngle(phi, delta), p = phi * D2R, d = delta * D2R;
    var q = (S0 / Math.PI) * (H * Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.sin(H));
    return q < 0 ? 0 : q;                    /* rounding at a pole can give -1e-13 */
  }

  function yearSunlightMax(phi, eps) {
    var most = 0;
    for (var d = 1; d <= 365; d++) {
      var q = sunlight(phi, declination(d, eps));
      if (q > most) most = q;
    }
    return most;
  }

  function sunlightShare(day, phi, eps) {
    var most = yearSunlightMax(phi, eps);
    if (most < 1e-6 * S0) return null;
    return clamp(sunlight(phi, declination(day, eps)) / most, 0, 1);
  }

  function distanceAU(day) {
    return 1 - ECC * Math.cos(2 * Math.PI * (day - PERIHELION_DAY) / YEAR);
  }
  function distanceKm(day) { return distanceAU(day) * AU_KM; }

  function at(day, phi, eps) {
    if (eps === undefined) eps = TILT;
    var delta = declination(day, eps);
    return {
      day: day, phi: phi, eps: eps,
      lam: lam(day),
      delta: delta,
      hours: dayLength(phi, delta),
      noon: noonHeight(phi, delta),
      sunlight: sunlight(phi, delta),
      share: sunlightShare(day, phi, eps),
      au: distanceAU(day),
      km: distanceKm(day)
    };
  }

  var SEASONS_N = ['winter', 'spring', 'summer', 'autumn'];
  var OPPOSITE = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };
  function season(day, hemisphere) {
    var d = Math.round(wrapDay(day));
    if (d > 365) d = 1;
    var s = d >= 355 || d < 79 ? SEASONS_N[0] : d < 172 ? SEASONS_N[1] : d < 265 ? SEASONS_N[2] : SEASONS_N[3];
    return hemisphere === 'S' ? OPPOSITE[s] : s;
  }

  function wrapDay(day) {
    var d = (day - 1) % 365;
    if (d < 0) d += 365;
    return d + 1;
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function dateLabel(day) {
    var d = Math.round(wrapDay(day));
    if (d > 365) d = 1;
    for (var m = 0; m < 12; m++) {
      if (d <= LENGTHS[m]) return MONTHS[m] + ' ' + d;
      d -= LENGTHS[m];
    }
    return 'Dec 31';
  }

  function hoursText(h) {
    var min = Math.round(clamp(h, 0, 24) * 60);
    var hh = Math.floor(min / 60), mm = min - hh * 60;
    return mm ? hh + ' h ' + mm + ' min' : hh + ' h';
  }

  function degText(v) {
    var t = (Math.round(v * 10) / 10).toFixed(1);
    if (t === '-0.0') t = '0.0';
    return t.replace('-', '−');
  }

  function latText(phi) {
    var a = Math.round(Math.abs(phi) * 100) / 100;
    if (a === 0) return '0° (the equator)';
    return String(a) + '° ' + (phi > 0 ? 'N' : 'S');
  }

  global.SeasonsModel = {
    TILT: TILT, S0: S0, AU_KM: AU_KM, ECC: ECC, PERIHELION_DAY: PERIHELION_DAY, EQUINOX_DAY: EQUINOX_DAY,
    lam: lam, declination: declination, cosH: cosH, dayLength: dayLength, noonHeight: noonHeight,
    sunlight: sunlight, yearSunlightMax: yearSunlightMax, sunlightShare: sunlightShare,
    distanceAU: distanceAU, distanceKm: distanceKm, at: at, season: season, wrapDay: wrapDay,
    dateLabel: dateLabel, hoursText: hoursText, degText: degText, latText: latText
  };
})(typeof window !== 'undefined' ? window : this);
