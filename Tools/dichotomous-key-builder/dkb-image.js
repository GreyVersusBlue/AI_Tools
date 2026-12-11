/* dkb-image.js — 057 Dichotomous Key Builder's specimen pictures
 * (improvement list S21, part 4).
 *
 * A teacher may give any example specimen a picture of their own: a photo of
 * the leaf on their tray, a drawing, a scan. It shows on the projected walk's
 * result screen and as a small picture beside the specimen on the printed
 * worksheet and answer key. NO PICTURE SHIPS WITH THE TOOL (licensing): the
 * five starter keys are text only, and every picture here is one a teacher
 * chose from their own files.
 *
 * WHERE A PICTURE IS KEPT. On the saved key's own entry in the dkb_key_v1
 * library (dkb-library.js), in one optional field:
 *
 *   specimenImages: { '<specimen name, trimmed, lower case>': value }
 *
 * where a value is `idb:<id>` (a Blob in the shared media store,
 * _shared/media-db.js, database `gvb-media`, namespace `dkb`) or, only when
 * this browser's IndexedDB refused it, the picture's `data:image/...` URL.
 * The field is written only once a key has a picture, so every key saved
 * before part 4 is stored exactly as it was. The name is the lower-cased
 * `examples` entry, so "Red maple" and "red maple " are one specimen.
 *
 * A picture is kept by name, not by couplet: a name that leaves the example
 * list (typed over, moved, deleted) keeps its picture until the key is
 * deleted, so retyping a name brings it back. Images no saved key points at
 * are deleted when the page next loads (MediaDB.images().gc, which spares
 * anything saved in the last ten minutes, for another open tab).
 *
 * WHAT LEAVES THE BROWSER. Nothing: a share link and its .json carry the
 * key's { title, steps } only, as they always have. 009 Backup & Restore
 * backs `gvb-media` up by default, so a backup carries the pictures, and the
 * year rollover keeps them (teacher content, not student data).
 *
 *   DkbImage.NS                         'dkb'
 *   DkbImage.MAX_DIM                    640 (px, long edge)
 *   DkbImage.nameKey(name)              the map key for a specimen name
 *   DkbImage.pictureOf(entry, name)     the stored value, or ''
 *   DkbImage.setPicture(entry, name, v) put (or, with '', take out) a picture;
 *                                       drops the field when it empties
 *   DkbImage.valuesIn(entry)            every picture value an entry holds
 *   DkbImage.clean(entry)               drops values that are not a stored
 *                                       reference or an inline image
 *   DkbImage.fromFile(file)             a picked file -> Promise of a value
 *   DkbImage.url(value)                 what an <img src> gets ('' if none)
 *   DkbImage.hydrate(values) / gc(keep) the MediaDB.images() layer
 *
 * The pure half needs nothing; the store half needs window.MediaDB, so
 * _shared/media-db.js is linked before this file. The Node suite loads this
 * file through vm with no MediaDB and calls only the pure half. */
(function (root) {
  'use strict';

  var NS = 'dkb';
  var MAX_DIM = 640;          // px: sharp on a projector's result screen, small on disk
  var FALLBACK_DIM = 320;     // px: the inline copy kept in localStorage when IndexedDB refuses
  var FIELD = 'specimenImages';
  var REF_RE = /^idb:[A-Za-z0-9_-]{1,40}$/;
  /* An inline picture has to look like this to be kept: a base64 data URL of
     a type an <img> shows. */
  var INLINE_RE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+=*$/;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isValue(v) { return typeof v === 'string' && (REF_RE.test(v) || INLINE_RE.test(v)); }

  function nameKey(name) {
    return String(name == null ? '' : name).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function pictureOf(entry, name) {
    var map = isObj(entry) && isObj(entry[FIELD]) ? entry[FIELD] : null;
    var k = nameKey(name);
    if (!map || !k || !Object.prototype.hasOwnProperty.call(map, k)) return '';
    return isValue(map[k]) ? map[k] : '';
  }

  /* Returns true when the entry changed. */
  function setPicture(entry, name, value) {
    if (!isObj(entry)) return false;
    var k = nameKey(name);
    if (!k) return false;
    var map = isObj(entry[FIELD]) ? entry[FIELD] : null;
    if (!value) {
      if (!map || !Object.prototype.hasOwnProperty.call(map, k)) return false;
      delete map[k];
      if (!Object.keys(map).length) delete entry[FIELD];
      return true;
    }
    if (!isValue(value)) return false;
    if (map && map[k] === value) return false;
    if (!map) { map = {}; entry[FIELD] = map; }
    map[k] = value;
    return true;
  }

  function valuesIn(entry) {
    var map = isObj(entry) && isObj(entry[FIELD]) ? entry[FIELD] : null;
    if (!map) return [];
    return Object.keys(map).map(function (k) { return map[k]; }).filter(isValue);
  }

  /* A key read from disk or a file: anything in the field that is not a
     picture value is taken out, so nothing else can reach an <img src>.
     Returns true when the entry changed. */
  function clean(entry) {
    if (!isObj(entry) || !Object.prototype.hasOwnProperty.call(entry, FIELD)) return false;
    var map = entry[FIELD];
    if (!isObj(map)) { delete entry[FIELD]; return true; }
    var changed = false;
    Object.keys(map).forEach(function (k) {
      if (!isValue(map[k]) || k !== nameKey(k) || !k) { delete map[k]; changed = true; }
    });
    if (!Object.keys(map).length) { delete entry[FIELD]; changed = true; }
    return changed;
  }

  /* ---- the store half: MediaDB.images({ ns: 'dkb' }) ---- */
  var images = null;
  function layer() {
    if (!images) images = root.MediaDB.images({ ns: 'dkb', owner: 'dichotomous-key-builder' });
    return images;
  }

  /** A picked file -> a Promise of the value to keep: an `idb:` reference to
      the downscaled JPEG (white under any transparency, as on paper), or,
      when IndexedDB will not take it but there is room otherwise, a smaller
      inline copy. A quota refusal is passed on with MediaDB's message, so the
      page says so instead of filling localStorage with it. */
  function fromFile(file) {
    if (!file || !/^image\//.test(file.type || '')) {
      return Promise.reject(new Error('That file is not a picture. Choose a JPEG, PNG, GIF or WebP file.'));
    }
    var M = root.MediaDB;
    return M.downscaleImage(file, { maxDim: MAX_DIM, type: 'image/jpeg', quality: 0.82, background: '#fff' })
      .then(function (out) {
        return layer().keep(out.blob)['catch'](function (err) {
          if (err && err.quota) throw err;
          return M.downscaleImage(file, { maxDim: FALLBACK_DIM, type: 'image/jpeg', quality: 0.75, background: '#fff', as: 'dataUrl' })
            .then(function (small) { return small.dataUrl; });
        });
      });
  }

  /* An inline picture is its own src; a stored one has an object URL once
     hydrate() has read it, and is '' until then. Never anything else. */
  function url(value) {
    if (typeof value !== 'string') return '';
    if (INLINE_RE.test(value)) return value;
    return REF_RE.test(value) && images ? images.url(value) : '';
  }

  root.DkbImage = {
    NS: NS, MAX_DIM: MAX_DIM, FIELD: FIELD,
    nameKey: nameKey, pictureOf: pictureOf, setPicture: setPicture,
    valuesIn: valuesIn, clean: clean, isValue: isValue,
    fromFile: fromFile,
    url: url,
    isMissing: function (v) { return !!images && images.isMissing(v); },
    hydrate: function (values) { return layer().hydrate(values); },
    gc: function (keep) { return layer().gc(keep); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
