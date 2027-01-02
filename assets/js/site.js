/* Laxmi Moorti Museum: movement, sound and small tools.
   Pages change without a reload, so the music keeps playing. Everything still works as ordinary links if this file fails. */
(() => {
'use strict';
if (!document.querySelector('[data-top]')) return; // for example the "coming soon" page
const C = window.LMM || {}, root = document.documentElement, body = document.body;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wide = () => innerWidth >= 900;
/* how far one photo pixel may be enlarged: more on a fine phone screen, hardly at all on an ordinary monitor */
const fine = (phone, laptop, plain) => devicePixelRatio >= 2.5 ? phone : devicePixelRatio >= 1.5 ? laptop : plain;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
const get = (k, box = localStorage) => { try { return box.getItem(k); } catch { return null; } };
const set = (k, v, box = localStorage) => { try { box.setItem(k, v); } catch {} };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let session; try { session = sessionStorage; } catch { session = { getItem: () => null, setItem() {} }; }

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
gsap.defaults({ ease: 'expo.out', duration: 1.15 });
gsap.config({ nullTargetWarn: false });
ScrollTrigger.config({ ignoreMobileResize: true });
window.LMMready = true;

/* the words of this script in the language of the page; English is the original */
const T = (t, ...a) => a.reduce((x, v) => x.replace(/%[sd]/, v), (C.t && C.t[t]) || t);
const say = t => { const l = $('[data-live]'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };
const hit = k => { window.lmmCount?.(k); if (C.stats && C.rest && !C.static && navigator.sendBeacon) navigator.sendBeacon(C.rest + 'hit', new Blob([JSON.stringify({ k })], { type: 'application/json' })); };

/* ---------- sound: on by itself, off when the visitor says so ---------- */
/* one plain audio player and nothing in between: the phone keeps a long buffer, so the music cannot break up while pictures move */
const sound = (() => {
	const LEVEL = .75; let el, on = false, ramp, held = false;
	const paint = () => $$('[data-sound]').forEach(b => {
		b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
		$('[data-sound-word]', b).textContent = T(on ? 'Sound on' : 'Sound off'); $('[data-sound-short]', b).textContent = T(on ? 'On' : 'Off'); b.setAttribute('aria-label', T(on ? 'Sound on. Turn off the music' : 'Sound off. Turn on soft music'));
	});
	const fade = (v, s, then) => {
		clearInterval(ramp); const a = el.volume, t0 = performance.now();
		ramp = setInterval(() => { const k = clamp((performance.now() - t0) / (s * 1000), 0, 1); el.volume = a + (v - a) * k * k * (3 - 2 * k); if (k === 1) { clearInterval(ramp); then?.(); } }, 30);
	};
	async function play() {
		if (!el) {
			el = new Audio(); el.preload = 'auto'; el.loop = true; el.volume = 0; el.src = C.audio;
			const at = parseFloat(get('lmm-at', session)) || 0;
			if (at) el.addEventListener('loadedmetadata', () => { el.currentTime = Math.min(at, el.duration - 5); }, { once: true });
			// a slow connection gives a short silence and a soft return, never a stutter
			el.addEventListener('waiting', () => { if (on && !held && el.currentTime > .5) { held = true; clearInterval(ramp); el.volume = 0; el.pause(); const go = () => { held = false; if (on && !document.hidden) el.play().then(() => fade(LEVEL, 1.6)).catch(() => {}); }; el.readyState > 3 ? go() : el.addEventListener('canplaythrough', go, { once: true }); } });
		}
		await el.play(); fade(LEVEL, 1.8);
	}
	const keep = () => { if (el) set('lmm-at', el.currentTime.toFixed(1), session); };
	async function turn(v) {
		on = v; set('lmm-sound', v ? '1' : '0'); paint();
		if (!v) { if (el) fade(0, .7, () => { if (!on) el.pause(); }); return; }
		try { await play(); } catch { if (el && !el.paused) return; on = false; paint(); say(T('The music could not start')); }
	}
	addEventListener('pagehide', keep);
	document.addEventListener('visibilitychange', () => { if (!on || !el) return; if (document.hidden) { keep(); clearInterval(ramp); el.volume = 0; el.pause(); } else play().catch(() => {}); });
	// the music is on for everyone unless this visitor has turned it off; that choice is remembered in their own browser
	const refused = () => get('lmm-sound') === '0';
	function resume() {
		if (refused() || !C.audio) return;
		const K = ['pointerup', 'touchend', 'click', 'keydown'], stop = () => K.forEach(k => removeEventListener(k, go));
		const ok = () => { stop(); if (refused()) { if (!on) { clearInterval(ramp); el.pause(); } return; } on = true; paint(); if (document.hidden) { clearInterval(ramp); el.volume = 0; el.pause(); } };
		// browsers hold sound back until the first tap on a new site; then it starts by itself. The button says off until music is really heard
		const go = e => { if (on || refused() || e.target.closest?.('[data-sound]')) { stop(); return; } play().then(ok).catch(() => {}); };
		K.forEach(k => addEventListener(k, go));
		const first = () => { if (!on && !refused() && !document.hidden) play().then(ok).catch(() => {}); };
		document.readyState === 'complete' ? first() : addEventListener('load', first, { once: true });
	}
	return { turn, toggle: () => turn(!on), resume, paint, get on() { return on; }, get player() { return el; } };
})();

/* ---------- saved pieces, search data ---------- */
const saved = { list: (get('lmm-saved') || '').split(',').filter(Boolean), has(s) { return this.list.includes(s); }, set(s, v) { this.list = this.list.filter(x => x !== s); if (v) this.list.push(s); set('lmm-saved', this.list.join(',')); paintSaved(); } };
function paintSaved() {
	$$('[data-save]').forEach(b => { const v = saved.has(b.dataset.save); b.setAttribute('aria-pressed', v); const w = $('[data-save-word]', b); if (w) w.textContent = T(v ? 'Saved' : 'Save this piece'); });
	const n = $('[data-list-n]'); if (n) { n.textContent = saved.list.length; n.hidden = !saved.list.length; }
	$$('form[data-enquiry]').forEach(f => { if (!f.closest('dialog')) chips(f, saved.list); });
}
let indexP; const index = () => indexP || (indexP = fetch(C.index || C.rest + 'index' + (C.lang && C.lang !== 'en' ? '?lang=' + C.lang : '')).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { indexP = null; return []; }));
async function chips(form, skus) {
	const box = $('[data-picked]', form); form.pieces.value = skus.join(', '); box.dataset.want = skus.join();
	if (!skus.length) { box.hidden = true; box.innerHTML = ''; return; }
	const all = await index(); if (box.dataset.want !== skus.join()) return;
	box.innerHTML = skus.map(s => { const p = all.find(x => x.sku === s) || { sku: s, name: s, img: '' }; return `<span class="chip" data-sku="${esc(s)}">${p.img ? `<img src="${esc(p.img)}" alt="">` : ''}<span>${esc(p.name)}${p.name === s ? '' : ', ' + esc(s)}</span><button type="button" aria-label="${esc(T('Remove %s', s))}"><svg class="ico" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></span>`; }).join('');
	box.hidden = false;
	if (!form.closest('dialog')) return; // the saved pieces as one WhatsApp message, for the people at home
	const a = document.createElement('a'); a.className = 'link keep send'; a.target = '_blank'; a.rel = 'noopener'; a.dataset.hit = 'share'; a.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 4.5L3.500 11l6.500 2.800z"/><path d="M20.500 4.500L10 13.800V20l3.200-4.400"/></svg><span>' + esc(T('Send this list to family')) + '</span>';
	a.href = 'https://wa.me/?text=' + encodeURIComponent('Laxmi Moorti Museum, Jaipur\n\n' + skus.map(s => { const p = all.find(x => x.sku === s); return (p && p.name !== s ? p.name + ', ' : '') + s + (p && !C.static ? '\n' + p.url : ''); }).join('\n\n')); const l = document.createElement('p'); l.append(a); box.append(l);
}

/* ---------- sheets ---------- */
function open(d) { if (d.open) return; d.showModal(); d.getBoundingClientRect(); d.classList.add('in'); }
function shut(d) { if (!d.open || d.dataset.going) return; d.dataset.going = 1; d.classList.remove('in'); setTimeout(() => { delete d.dataset.going; d.close(); }, calm ? 0 : 480); }
$$('dialog').forEach(d => { d.addEventListener('cancel', e => { e.preventDefault(); shut(d); }); d.addEventListener('click', e => { if (e.target === d && !d.matches('.viewer')) shut(d); }); });

function quote(sku, height) {
	const d = $('[data-drawer]'), f = $('form', d), list = $('[data-list]', d), pieces = [...new Set([sku, ...saved.list].filter(Boolean))];
	$('#drawer-t').textContent = T(sku || sku === '' ? 'Request a quote' : 'Saved sculptures');
	list.innerHTML = pieces.length ? '' : (sku === '' ? '' : '<p>' + esc(T('Nothing saved yet. Tap the bookmark on any sculpture and it waits for you here.')) + '</p>');
	if (f.dataset.done) { delete f.dataset.done; f.hidden = false; $('.done', d)?.remove(); }
	if (height) f.height.value = height; f.dataset.t = Date.now(); chips(f, pieces); open(d);
}

/* ---------- menu ---------- */
const menuB = $('[data-menu]'), menuP = $('[data-menu-panel]'); menuP.hidden = false;
$$('.menu-links li', menuP).forEach((l, i) => l.style.setProperty('--i', i));
function menu(v) { menuB.setAttribute('aria-expanded', v); menuP.classList.toggle('open', v); $('#main').inert = v; $('.foot').inert = v; body.style.overflow = v ? 'hidden' : ''; }
/* ---------- languages ---------- */
$$('[data-open-langs]').forEach(b => b.addEventListener('click', () => open($('[data-langs]'))));
{
	const ask = $('[data-ask]'), away = () => { if (ask) { ask.classList.remove('in'); set('lmm-ask', '1'); } };
	const offer = () => $('.intro') || root.classList.contains('first') ? setTimeout(offer, 250) : setTimeout(() => ask.classList.add('in'), 900);
	if (ask && !get('lmm-ask') && (C.lang || 'en') === 'en') offer(); else ask?.remove();
	ask?.addEventListener('click', away); document.addEventListener('lmm:page', away);
	addEventListener('scroll', function f() { if (ask?.classList.contains('in') && scrollY > innerHeight * 1.4) { away(); removeEventListener('scroll', f); } }, { passive: true }); // whoever reads on has chosen
}
menuB.addEventListener('click', () => menu(menuB.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', e => { if (e.key === 'Escape' && menuB.getAttribute('aria-expanded') === 'true') { menu(false); menuB.focus(); } });

/* ---------- search ---------- */
/* a name is typed in many ways: Lakshmi is Laxmi, Moorti is Murti, and गरुड़ is गरुड */
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u093c\u09bc\u0abc\u200c\u200d]/g, '').replace(/\u0901/g, '\u0902');
const spell = w => { const t = w.replace(/x/g, 'ks').replace(/([bcdgjkpst])h/g, '$1').replace(/w/g, 'v').replace(/z/g, 'j').replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/y$/, 'i').replace(/(.)\1+/g, '$1'); return t.length > 3 ? t.replace(/a$/, '') : t; };
const slip = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i); }; // one letter wrong, missing or extra
const parts = s => plain(s).split(/[\s,.&()\/-]+/).filter(Boolean);
/* words that say nothing about which sculpture is meant */
const idle = new Set(parts('ji shri shree bhagwan lord god murti murtis murtiyan statue statues idol idols sculpture sculptures the of for in with and ki ke ka जी श्री भगवान मूर्ति मूर्ती मूर्तियाँ मूर्तियां प्रतिमा की के का જી શ્રી ભગવાન મૂર્તિ મૂર્તિઓ પ્રતિમા ની নি শ্রী ভগবান মূর্তি প্রতিমা சிலை சிலைகள் ஸ்ரீ విగ్రహం విగ్రహాలు శ్రీ').map(spell));
const known = p => { if (!p.a) { const all = [p.name, p.en, p.hi, p.sku, p.text, p.tags, p.find].join(' '); p.a = plain(all); p.w = new Set(parts(all)); p.n = parts([p.name, p.en, p.hi].join(' ')).map(spell); p.f = parts(p.find || '').map(spell); } return p; };
const among = (list, w) => [w, w.replace(/(ji|जी|જી)$/, '')].map(spell).some(s => s.length > 2 && list.some(x => x.startsWith(s) || s.length > 4 && x.length > 4 && slip(s, x)));
/* a short word with another after it must stand there as it is: "sai baba" is not a saint */
const fits = (p, w, i, all) => known(p) && (w.length < 4 && i < all.length - 1 ? p.w.has(w) : p.a.includes(w) || among(p.n, w) || among(p.f, w));
{
	const d = $('[data-search]'), q = $('#q'), out = $('[data-found]');
	const run = async () => {
		const t = plain(q.value.trim()); if (!t) { out.innerHTML = ''; return; }
		const all = await index(), num = t.match(/^(?:lmm)?[\s-]*(\d{1,3})$/), words = parts(t).filter(w => !idle.has(spell(w)));
		if (plain(q.value.trim()) !== t) return;
		const first = p => words.every(w => among(p.n, w)) ? 0 : words.every(w => among(p.n, w) || among(p.f, w)) ? 1 : 2; // the sculpture itself before one that only mentions the name
		const found = all.filter(p => num ? +p.sku.replace(/\D/g, '') === +num[1] : words.every((w, i) => fits(p, w, i, words)));
		const seen = {}, nth = new Map(found.map(p => { const k = p.tags.split(' ')[0]; return [p, seen[k] = (seen[k] || 0) + 1]; })); // "murti" alone shows one of each deity first
		if (!num) found.sort((a, b) => words.length ? first(a) - first(b) : nth.get(a) - nth.get(b));
		const link = (u, w, more = '') => `<p><a class="link" href="${esc(u)}"${more}>${esc(T(w))}</a></p>`;
		out.innerHTML = found.length ? found.slice(0, 12).map(p => `<a href="${esc(p.url)}"><img src="${esc(p.img)}" width="${+p.w}" height="${+p.h}" alt=""><b>${esc(p.name)}</b><span>${esc(p.sku)}</span></a>`).join('') + (found.length > 12 ? link((C.home || '/') + 'collections/', 'View the collections') : '')
			: '<p>' + esc(T('Nothing matches yet. Try a deity, or an LMM number such as 22.')) + '</p>' + link(waHref('Namaste, I am looking for: ' + q.value.trim()), 'Ask on WhatsApp', ' target="_blank" rel="noopener" data-hit="whatsapp"');
	};
	let tm; q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 140); });
	$('[data-search-form]').addEventListener('submit', e => { if (C.static || C.still) { e.preventDefault(); run(); return; } e.preventDefault(); const u = new URL(e.target.action); u.searchParams.set('s', q.value); u.searchParams.set('post_type', 'product'); go(u.href); shut(d); });
	$$('[data-open-search]').forEach(b => b.addEventListener('click', () => { open(d); q.focus(); index(); }));
}

/* ---------- photograph viewer: real pixels, pinch, wheel, drag ---------- */
const view = (() => {
	const d = $('[data-viewer]'), st = $('[data-vstage]'), im = $('img', st), P = new Map(); let W, H, w0, h0, s = 1, x = 0, y = 0, max = 3, last = 0, moved = 0, nat = 1, g0;
	const draw = () => { const w = w0 * s, h = h0 * s; x = w <= W ? (W - w) / 2 : clamp(x, W - w, 0); y = h <= H ? (H - h) / 2 : clamp(y, H - h, 0); im.style.cssText = `position:absolute;left:0;top:0;max-width:none;max-height:none;width:${w}px;height:${h}px;transform:translate(${x}px,${y}px)`; if (s > 1.02) d.classList.add('used'); };
	const zoom = (k, cx, cy) => { const n = clamp(s * k, 1, max); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; draw(); };
	const glide = (k, cx = W / 2, cy = H / 2) => { const a = s, b = clamp(s * k, 1, max), o = { v: a }; gsap.to(o, { v: b, duration: calm ? 0 : .6, ease: 'power3.out', onUpdate: () => zoom(o.v / s, cx, cy) }); };
	const fit = () => { W = st.clientWidth; H = st.clientHeight; const r = im.dataset.w / im.dataset.h, box = Math.min(W, H * r) * .96; w0 = Math.min(box, +im.dataset.w); h0 = w0 / r; max = Math.max(1.5, im.dataset.w * fine(2.1, 1.6, 1.2) / (w0 * (devicePixelRatio || 1))); s = 1; draw(); };
	st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (P.size === 2) { const [a, b] = [...P.values()]; g0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
	st.addEventListener('pointermove', e => {
		if (!P.has(e.pointerId)) return; const o = P.get(e.pointerId), n = [e.clientX, e.clientY];
		if (P.size === 1) { x += n[0] - o[0]; y += n[1] - o[1]; moved += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]); draw(); }
		P.set(e.pointerId, n);
		if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (g0) zoom(g / g0, cx, cy); g0 = g; moved = 99; }
	});
	const up = e => { if (!P.delete(e.pointerId)) return; g0 = 0; if (!P.size && moved < 8) { const t = Date.now(); if (t - last < 320) { glide(s > 1.3 ? 1 / s : 2.4, e.clientX, e.clientY); last = 0; } else last = t; } };
	st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
	st.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -80, 80) * .0042), e.clientX, e.clientY); }, { passive: false });
	$('[data-z=in]', d).onclick = () => glide(1.5); $('[data-z=out]', d).onclick = () => glide(1 / 1.5);
	d.addEventListener('keydown', e => { const k = { '+': 1.35, '=': 1.35, '-': 1 / 1.35 }[e.key]; if (k) glide(k); const m = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; if (m) { e.preventDefault(); x += m[0]; y += m[1]; draw(); } });
	addEventListener('resize', () => { if (d.open) fit(); });
	return (src, w, h, alt, wall, small) => { d.dataset.wall = wall || 'light'; d.classList.remove('used'); im.dataset.w = w; im.dataset.h = h; im.alt = alt || ''; im.src = small || src; open(d); fit(); if (small && small !== src) { const f = new Image(); f.src = src; f.decode().then(() => { if (d.open && im.dataset.w == w) im.src = src; }).catch(() => {}); } };
})();
const largest = img => { const m = (img.srcset || '').split(',').map(t => t.trim().split(/\s+/)).map(([u, w]) => [u, parseInt(w)]).sort((a, b) => b[1] - a[1])[0]; return m && m[1] ? m[0] : (img.currentSrc || img.src); };

/* ---------- clicks anywhere ---------- */
document.addEventListener('click', e => {
	const t = e.target.closest('button,a,[data-open]'); if (!t) return;
	if (t.matches('[data-sound]')) { sound.toggle(); if (sound.on) hit('action:sound'); }
	else if (t.matches('[data-close]')) shut(t.closest('dialog'));
	else if (t.matches('[data-open-list]')) quote();
	else if (t.matches('[data-quote]')) { const r = t.closest('[data-scale]'); quote(t.dataset.quote, t.hasAttribute('data-with-height') && r ? $('output', r).textContent : ''); }
	else if (t.matches('[data-save]')) { const v = !saved.has(t.dataset.save); saved.set(t.dataset.save, v); if (v) hit('action:save'); say(T(v ? 'Saved. Open the list from the top of the page.' : 'Removed from your list')); }
	else if (t.matches('[data-share]') && navigator.share && !C.static) { e.preventDefault(); navigator.share({ title: document.title, text: $('h1').textContent.trim() + ', ' + t.dataset.share, url: location.href.split(/[?#]/)[0] }).catch(() => {}); }
	else if (t.closest('.chip')) { const f = t.closest('form'), k = t.closest('.chip').dataset.sku, l = f.pieces.value.split(', ').filter(x => x && x !== k); if (saved.has(k)) saved.set(k, false); chips(f, l); }
	else if (t.matches('[data-open]')) { const i = $('img', t); if (i) view(largest(i), i.getAttribute('width'), i.getAttribute('height'), i.alt, 'light', i.currentSrc); }
	if (t.dataset.hit) hit('action:' + t.dataset.hit);
});

/* ---------- forms ---------- */
const F = { name: 'Name', phone: 'Phone', email: 'Email', city: 'City', company: 'Company', role: 'Role', need: 'First step', for: 'It is for', pieces: 'Sculptures', height: 'Height', date: 'Needed by', stone: 'Stone and finish', budget: 'Budget', message: 'Message' };
const waText = f => 'Namaste, this is an enquiry from the website.\n' + Object.keys(F).map(k => f[k] && f[k].value.trim() ? `${F[k]}: ${f[k].value.trim()}` : '').filter(Boolean).join('\n');
const waOpen = u => { const w = window.open(u, '_blank'); if (w) w.opener = null; else location.href = u; };
document.addEventListener('click', e => { const a = e.target.closest?.('[data-wa-form]'); if (!a) return; e.preventDefault(); hit('lead'); waOpen(waHref(waText(a.closest('form')))); });
const waHref = t => C.wa + (C.wa.includes('?') ? '&' : '?') + 'text=' + encodeURIComponent(t);
document.addEventListener('focusin', e => { const f = e.target.closest?.('form[data-enquiry]'); if (f && !f.dataset.t) f.dataset.t = Date.now(); });
document.addEventListener('submit', async e => {
	const f = e.target;
	if (f.matches('[data-buy]')) { if (!C.wcajax) return; e.preventDefault(); buy(f); return; }
	if (!f.matches('[data-enquiry]')) return;
	e.preventDefault();
	const note = $('[data-note]', f), btn = $('button[type=submit]', f), err = {};
	const bad = (o) => { $$('.field', f).forEach(p => { const i = $('input,textarea,select', p), m = o[i.name] || '', s = $('.err', p); p.classList.toggle('bad', !!m); if (s) { s.textContent = m; m ? (i.setAttribute('aria-invalid', 'true'), i.setAttribute('aria-describedby', s.id)) : i.removeAttribute('aria-invalid'); } }); const first = $('.bad input,.bad textarea', f); first?.focus(); };
	if (f.name.value.trim().length < 2) err.name = T('Please add your name.');
	const dg = f.phone.value.replace(/\D/g, '');
	if (!f.phone.value.trim() && !f.email.value.trim()) err.phone = T('Add a phone number or an email so that we can reply.'); else if (f.phone.value.trim() && (dg.length < 7 || dg.length > 15)) err.phone = T('This number looks incomplete. Add the country code if you are outside India.');
	if (f.email.value.trim() && !/^\S+@\S+\.\S{2,}$/.test(f.email.value.trim())) err.email = T('This email address looks incomplete.');
	bad(err); note.className = 'form-note'; note.textContent = ''; if (Object.keys(err).length) return;
	const wa = waHref(waText(f)), done = (h, p, l) => { const b = document.createElement('div'); b.className = 'done'; b.innerHTML = `<h3 class="form-note ok" tabindex="-1">${esc(h)}</h3><p>${esc(p)}</p><p><a class="link" target="_blank" rel="noopener" href="${esc(C.wa.split('?')[0])}">${esc(l)}</a></p>`; $('a', b).addEventListener('click', e => { e.preventDefault(); hit('lead'); waOpen(wa); }); f.hidden = true; f.dataset.done = 1; f.after(b); $('h3', b).focus(); };
	if (C.static) { done(T('This is a preview, so nothing was sent.'), T('On the finished website this enquiry is saved in the admin and comes to your email. The WhatsApp message already works.'), T('Open the WhatsApp message')); return; }
	if (C.still) { hit('form'); done(T('One step is left.'), T('Press the link below and send the message on WhatsApp. Only then does your enquiry reach us.'), T('Open the WhatsApp message')); return; } // a copy without a server says so
	btn.disabled = true; note.textContent = T('Sending');
	try {
		const r = await fetch(f.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(f)), page: location.pathname, took: Math.round((Date.now() - (+f.dataset.t || Date.now())) / 1000) }) }), j = await r.json();
		if (j.ok) { const n = f.name.value.trim().split(/\s+/)[0]; done(T('Thank you, %s. We have your enquiry.', n), T('Your reference is %s. We will reply on the number or the email you gave.', j.ref), T('Continue on WhatsApp')); f.reset(); }
		else if (j.errors) { note.textContent = ''; Object.keys(j.errors).forEach(k => { j.errors[k] = T(j.errors[k]); }); bad(j.errors); } else note.textContent = T(j.message || 'This could not be sent. Please try WhatsApp.');
	} catch { note.textContent = T('The connection dropped, so this was not sent. Try again, or send it on WhatsApp.'); }
	btn.disabled = false;
});
async function buy(f) {
	const b = $('button', f), w = $('span', b), was = w.textContent; b.disabled = true; w.textContent = T('Adding');
	try {
		const r = await fetch(C.wcajax, { method: 'POST', body: new URLSearchParams({ product_id: f['add-to-cart'].value, quantity: 1 }) }), j = await r.json();
		if (j.error) { location.href = C.cart; return; }
		const c = $('[data-cart]'); c.hidden = false; $('[data-cart-n]').textContent = +$('[data-cart-n]').textContent + 1; w.textContent = T('In your cart'); say(T('Added to your cart'));
		if (!$('.see', f.parentNode)) f.insertAdjacentHTML('afterend', `<a class="link see" href="${esc(C.cart)}">${esc(T('View your cart'))}</a>`);
	} catch { f.submit(); return; }
	await wait(1800); b.disabled = false; w.textContent = was;
}

/* ---------- photographs are never stretched past their own pixels ---------- */
function sharp() {
	const d = devicePixelRatio || 1;
	$$('.look,.row-fig:not(.is-cutout),.note-fig').forEach(f => { const i = $('.pic', f); if (!i) return; f.style.maxWidth = ''; const now = f.clientWidth, lim = i.getAttribute('width') * 1.2 / d; if (now > lim) f.style.maxWidth = Math.max(lim, now * .6) + 'px'; });
	$$('.hero-img,.head-piece .pic,.door .pic,.closing-fig .pic,.story-stage .pic,.stage-in .pic').forEach(i => { i.style.maxHeight = ''; const now = i.clientHeight, lim = i.getAttribute('height') * 1.2 / d; if (now > lim) i.style.maxHeight = Math.max(lim, now * .6) + 'px'; });
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(sharp, 200); });

/* ---------- what a page does when it arrives ---------- */
let ctx, off = [];
const once = (el, start = 'top 86%') => ({ trigger: el, start, once: true });
/* the page we are on is marked in the top menu, the full menu and the bar on phones */
function mark() {
	const rest = C.static ? (now === 'home' ? '' : now) : $('#main').hasAttribute('data-lost') ? '' : location.href.split('#')[0].slice((C.home || '').length); // the links to the other languages lead to this same page
	$$('a[data-lang]').forEach(a => { const l = a.dataset.lang; a.href = C.static ? '#' + (l === 'en' ? rest || 'home' : l + '/' + rest) : (C.root || '/') + (l === 'en' ? '' : l + '/') + rest; });
 const here = $('#main').dataset.nav; $$('.top-nav a,.dock a,.menu-links a').forEach(a => { if (here && a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
function enter(first) {
	off = []; mark(); paintSaved(); sound.paint(); sharp();
	$$('details').forEach(fold);
	$$('[data-shelf]').forEach(shelf); $$('[data-stage]').forEach(stage); $$('[data-scale]').forEach(scale); $$('[data-hall]').forEach(hall);
	const bar = $('[data-buybar]'), acts = $('.piece-info .stack');
	if (bar && acts) { const o = new IntersectionObserver(([e]) => bar.classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(acts); off.push(() => o.disconnect()); }
	if (calm) { root.classList.remove('first'); return; }
	ctx = gsap.context(() => {
		$$('[data-lines]').forEach(el => { const seen0 = el.getBoundingClientRect().top < innerHeight; SplitText.create(el, { aria: 'none', type: 'lines', mask: 'lines', linesClass: 'sl', autoSplit: true, onSplit: s => { gsap.set(el, { visibility: 'visible' }); return gsap.from(s.lines, { yPercent: 112, stagger: .09, scrollTrigger: once(el, seen0 ? 'top bottom' : 'top 92%') }); } }); });
		$$('[data-words]').forEach(el => { const s = SplitText.create(el, { aria: 'none', type: 'words' }); gsap.set(el, { visibility: 'visible' }); gsap.fromTo(s.words, { opacity: .13 }, { opacity: 1, stagger: .12, duration: .4, ease: 'none', scrollTrigger: { trigger: el, start: 'top 84%', end: 'bottom 48%', scrub: .5 } }); });
		/* sculptures come up from behind their floor line */
		const rise = '.lineup .pic,.card-stage.is-cutout .pic,.door.is-cutout .pic,.row-fig.is-cutout .pic,.head-piece .pic';
		gsap.set(rise, { yPercent: 102 });
		ScrollTrigger.batch(rise, { start: 'top 130%', once: true, onEnter: b => gsap.to(b, { yPercent: 0, duration: 1.35, stagger: .075, overwrite: 'auto', clearProps: 'transform' }) });
		$$('.head-piece,.row-fig.is-cutout .tile').forEach(e => { e.style.overflow = 'clip'; });
		$$('.head-piece .niche').forEach(n => gsap.to(n, { scaleY: 1, duration: 1.1, ease: 'expo.inOut' }));
		gsap.set('.door i', { scaleY: 0 }); ScrollTrigger.batch('.door i', { start: 'top 92%', once: true, onEnter: b => gsap.to(b, { scaleY: 1, duration: 1.15, stagger: .08, ease: 'expo.inOut', clearProps: 'transform' }) });
		$$('.card-stage.is-photograph .pic,.door.is-photograph .pic').forEach(e => gsap.from(e, { opacity: 0, y: 26, scrollTrigger: once(e) }));
		$$('.look .tile,.row-fig:not(.is-cutout) .tile,.jitem .tile,.note-fig .tile,.project-fig').forEach(t => { gsap.from(t, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: once(t, 'top 88%'), clearProps: 'clipPath' }); const i = $('.pic', t); if (i) gsap.from(i, { scale: 1.1, duration: 1.9, scrollTrigger: once(t, 'top 88%'), clearProps: 'transform' }); });
		if (wide()) $$('.look').forEach((e, i) => gsap.fromTo(e, { y: 34 + i % 2 * 26 }, { y: -34 - i % 2 * 26, ease: 'none', scrollTrigger: { trigger: e, start: 'top bottom', end: 'bottom top', scrub: .8 } }));
		hero(first); story(); making(); closing();
	});
	ScrollTrigger.refresh();
}
function leave() { off.forEach(f => f()); off = []; ctx?.revert(); ctx = null; ScrollTrigger.getAll().forEach(t => t.kill()); }

function hero(first) {
	const h = $('[data-hero]'); if (!h || !$('.hero-img', h)) { root.classList.remove('first'); $('.intro')?.remove(); if (h) gsap.set($('[data-hero-title]', h), { visibility: 'visible' }); return; }
	const title = $('[data-hero-title]', h), img = $('.hero-img', h), niche = $('[data-niche]', h), intro = $('.intro'), show = first && intro && root.classList.contains('first') && C.intro !== false && scrollY < 40;
	const tl = gsap.timeline(), at = show ? 2.4 : .3;
	gsap.set(img, { xPercent: wide() ? -50 : 0, x: 0 });
	if (show) {
		set('lmmSeen', '1', session);
		const r = niche.getBoundingClientRect(), W = root.clientWidth, H = innerHeight;
		tl.to('.intro-ring', { '--turn': '360deg', duration: 1.1, ease: 'power2.inOut' }, .05).to('.intro-mark', { opacity: 1, duration: .8, ease: 'power1.out' }, .35)
			.to('.intro-logo', { opacity: 0, y: -14, duration: .36, ease: 'power1.in' }, 1.5)
			.fromTo(intro, { clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px)`, duration: 1, ease: 'expo.inOut' }, 1.5)
			.to(intro, { opacity: 0, duration: .16, ease: 'none' }, 2.36).add(() => { root.classList.remove('first'); intro.remove(); });
		const fast = () => tl.time() < 2.2 && tl.timeScale(3.2);
		['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(k => addEventListener(k, fast, { once: true, passive: true }));
	} else { root.classList.remove('first'); intro?.remove(); set('lmmSeen', '1', session); tl.from(niche, { scaleY: 0, transformOrigin: 'bottom', duration: 1.05, ease: 'expo.inOut' }, 0); }
	/* the first sculpture comes up from behind the floor line, like every other one after it */
	tl.fromTo(img, { yPercent: 102 }, { yPercent: 0, duration: 1.7 }, at);
	const s = SplitText.create(title, { aria: 'none', type: 'lines', mask: 'lines', linesClass: 'sl' }); gsap.set(title, { visibility: 'visible' });
	tl.from(s.lines, { yPercent: 112, stagger: .11, duration: 1.3, onComplete: () => s.revert() }, at + .15);
	tl.from('.hero-sub,.hero-acts,.hero-cap', { opacity: 0, duration: .9, stagger: .1, ease: 'power1.out' }, at + .6).from('.floor', { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.5, ease: 'expo.inOut', clearProps: 'clipPath' }, at - .1);
	gsap.to(niche, { yPercent: 9, ease: 'none', scrollTrigger: { trigger: h, start: 'top top+=' + $('.top').offsetHeight, end: 'bottom top', scrub: true } });
}

function story() {
	const s = $('[data-story]'); if (!s) return;
	const v = $$('.story-stage .pic', s), p = $$('.story-steps p', s), n = v.length;
	gsap.set(v, { xPercent: -50, x: 0 });
	const tl = gsap.timeline({ defaults: { ease: 'power1.inOut' }, scrollTrigger: { trigger: s, start: 'top top', end: 'bottom bottom', scrub: .8 } });
	tl.fromTo('.story-stage', { scale: .97 }, { scale: 1.03, duration: n, ease: 'none', transformOrigin: '50% 100%' }, 0);
	for (let i = 1; i < n; i++) {
		const at = i - .12; tl.to(v[i - 1], { opacity: 0, x: -70, duration: .34 }, at).fromTo(v[i], { opacity: 0, x: 80 }, { opacity: 1, x: 0, duration: .4 }, at + .08);
		if (p[i]) tl.to(p[i - 1], { opacity: 0, y: -14, duration: .2 }, at).fromTo(p[i], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .26 }, at + .18);
	}
	gsap.from($('h2', s), { opacity: 0, y: 24, scrollTrigger: { trigger: s, start: 'top 45%', once: true } });
}

function making() {
	const m = $('[data-making]'); if (!m) return;
	const li = $$('.making-steps li', m), st = { trigger: null, start: wide() ? 'top 78%' : 'top 92%', end: wide() ? 'top 24%' : 'top 56%', scrub: .6 }, up = (el, i) => li[i] && el && gsap.to(el, { clipPath: 'inset(0% 0 0 0)', ease: 'none', scrollTrigger: { ...st, trigger: li[i] } });
	const paths = $$('.m1', m); gsap.from(paths, { clipPath: 'inset(0% 100% 0% 0%)', duration: 2.2, ease: 'power2.inOut' });
	gsap.fromTo($('.block', m), { opacity: 0, y: 40 }, { opacity: 1, y: 0, ease: 'none', scrollTrigger: { ...st, trigger: li[1] } });
	up($('.m2', m), 2); up($('.m3', m), 3); up($('.m4', m), 4);
	gsap.to($('.block', m), { opacity: 0, ease: 'none', scrollTrigger: { ...st, trigger: li[2] }, immediateRender: false });
	gsap.to($('.m1', m), { opacity: 0, ease: 'none', scrollTrigger: { ...st, trigger: li[3] } });
	const c = $('.crate', m); if (li[5]) { gsap.to(c, { opacity: 1, duration: .1, scrollTrigger: { trigger: li[5], start: st.start, toggleActions: 'play none none reverse' } }); gsap.fromTo($('path', c), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { ...st, trigger: li[5] } }); }
	li.forEach((l, i) => i && gsap.from(l.children, { opacity: 0, y: 26, stagger: .08, scrollTrigger: once(l, 'top 72%') }));
}

function closing() {
	const c = $('[data-closing]'); if (!c) return;
	gsap.fromTo($('.closing-bg', c), { clipPath: wide() ? 'inset(16% 7% 0% 62%)' : 'inset(58% 19% 0% 19%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.inOut', scrollTrigger: { trigger: c, start: 'top 88%', end: wide() ? 'top 22%' : 'top 34%', scrub: .6 } });
	gsap.from($('.closing-fig .pic', c), { y: 90, ease: 'none', scrollTrigger: { trigger: c, start: 'top 95%', end: 'top 25%', scrub: .6 } });
	gsap.from($$('.closing-text>p', c), { opacity: 0, y: 18, stagger: .1, scrollTrigger: once($('.closing-text', c), wide() ? 'top 52%' : 'top 46%') });
}

/* a hall, drawn line by line */
function hall(h) {
	const pics = $$('.hall-piece .pic', h), box = $('.hall-piece', h), r = $('input', h), out = $('output', h), pick = $$('.hall-pick button', h), room = $('.hall-room', h), CM = 460; let i = 0;
	const size = () => { const cm = r.value * 2.54; box.style.height = cm / CM * 100 + '%'; const f = +pics[i].dataset.foot || 0; pics.forEach(p => { p.style.marginBottom = ''; }); if (f) pics[i].style.marginBottom = -f * room.clientHeight * cm / CM + 'px'; out.textContent = feet(+r.value); };
	r.addEventListener('input', size); size();
	pick.forEach((b, n) => b.addEventListener('click', () => { i = n; pick.forEach((x, k) => x.setAttribute('aria-pressed', k === n)); pics.forEach((p, k) => p.classList.toggle('on', k === n)); size(); }));
	const rs = () => size(); addEventListener('resize', rs); off.push(() => removeEventListener('resize', rs));
	if (calm) return;
	const L = $$('.hall-lines path', h); gsap.set(L, { strokeDasharray: 1, strokeDashoffset: 1 });
	const tl = gsap.timeline({ scrollTrigger: { trigger: room, start: 'top 74%', once: true } }); off.push(() => { tl.scrollTrigger?.kill(); tl.kill(); });
	tl.to(L, { strokeDashoffset: 0, duration: 1.9, stagger: .12, ease: 'power2.inOut' }).from($('.hall-niche', h), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut' }, .7).from($('.plinth', h), { clipPath: 'inset(100% 0% 0% 0%)', duration: .7 }, 1.35).from(box, { opacity: 0, y: 30, duration: 1.2, clearProps: 'transform' }, 1.6).from($('.person', h), { opacity: 0, duration: 1 }, 1.7);
}
const feet = n => { const f = Math.floor(n / 12), i = n % 12; return (f ? T('%s ft', f) + ' ' : '') + (i || !f ? T('%s in', i) : '') + ` (${Math.round(n * 2.54)} cm)`; };

function scale(el) {
	const room = $('.scale-room', el), r = $('input', el), out = $('output', el), piece = $('.scale-piece', el), man = $('.person', el), t = $('.scale-ticks', el), ratio = +el.dataset.ratio;
	const size = () => {
		const cm = r.value * 2.54, H = room.clientHeight, W = room.clientWidth, top = Math.max(188, cm * 1.1), px = Math.min(H / top, W * .62 / (cm * ratio));
		piece.style.height = cm * px + 'px'; man.style.height = 168 * px + 'px'; man.style.transition = 'height .5s cubic-bezier(.16,1,.3,1)'; t.style.setProperty('--foot-px', 30.48 * px + 'px');
		t.innerHTML = [...Array(Math.floor(H / (30.48 * px)))].map((_, i) => `<span style="bottom:${(i + 1) * 30.48 * px - 7}px">${T('%s ft', i + 1)}</span>`).join(''); out.textContent = feet(+r.value);
	};
	r.addEventListener('input', size); size(); const o = new ResizeObserver(size); o.observe(room); off.push(() => o.disconnect());
}

/* smooth questions and answers */
function fold(d) {
	if (d.dataset.f) return; d.dataset.f = 1; const s = $('summary', d), b = document.createElement('div'); b.className = 'fold'; b.append(...[...d.childNodes].filter(n => n !== s)); d.append(b);
	s.addEventListener('click', e => {
		if (calm) return; e.preventDefault(); gsap.killTweensOf(b);
		if (d.open && !d.classList.contains('shut')) { d.classList.add('shut'); gsap.fromTo(b, { height: b.offsetHeight, overflow: 'hidden' }, { height: 0, duration: .5, ease: 'expo.inOut', onComplete: () => { d.open = false; d.classList.remove('shut'); b.style.cssText = ''; } }); }
		else { d.classList.remove('shut'); d.open = true; gsap.fromTo(b, { height: b.style.height || 0, overflow: 'hidden', opacity: 0 }, { height: 'auto', opacity: 1, duration: .7, onComplete: () => { b.style.cssText = ''; ScrollTrigger.refresh(); } }); }
	});
}

/* filters answer at once when the whole collection is on the page */
function shelf(sec) {
	const grid = $('[data-grid]', sec), none = $('[data-none]', sec), cards = $$('.card', grid), tabs = $$('[data-filter=deity]', sec), fin = $('[data-filter=finish]', sec), sort = $('[data-sort]', sec), S = { deity: '', finish: fin ? fin.value : '', sort: sort ? sort.value : 'menu_order' };
	const asked = C.still && new URLSearchParams(location.search);
	S.deity = tabs.find(t => t.getAttribute('aria-current') === 'true')?.dataset.value || '';
	if (sec.dataset.all !== '1' || S.deity || S.finish) { $$('select', sec).forEach(x => x.addEventListener('change', () => { const u = new URL(x.form.action, location.href); if (S.deity) u.searchParams.set('deity', S.deity); new FormData(x.form).forEach((v, k) => v && u.searchParams.set(k, v)); C.static ? 0 : go(u.href); })); return; }
	const name = c => $('.card-name', c).textContent, num = c => +c.dataset.sku.replace(/\D/g, ''), by = { menu_order: (a, b) => a.dataset.order - b.dataset.order, title: (a, b) => name(a).localeCompare(name(b)) || num(a) - num(b), sku: (a, b) => num(a) - num(b) };
	const apply = () => {
		gsap.killTweensOf($$('.pic', grid)); gsap.set($$('.card-stage .pic', grid), { clearProps: 'transform,opacity,y,yPercent' });
		const st = calm ? null : Flip.getState(cards); let n = 0;
		cards.forEach(c => { const ok = (!S.deity || c.dataset.deity === S.deity) && (!S.finish || c.dataset.finish === S.finish); c.hidden = !ok; n += ok; });
		cards.sort(by[S.sort]).forEach(c => grid.append(c));
		tabs.forEach(t => { t.setAttribute('aria-current', t.dataset.value === S.deity); const k = cards.filter(c => (!t.dataset.value || c.dataset.deity === t.dataset.value) && (!S.finish || c.dataset.finish === S.finish)).length; $('sup', t).textContent = k; });
		$('[data-count]', sec).textContent = n === 1 ? T('%d piece', 1) : T('%d pieces', n); none.hidden = !!n;
		if (!n) none.innerHTML = `<p class="lead">${esc(none.dataset.none)}</p><p class="acts"><a class="link" target="_blank" rel="noopener" data-hit="whatsapp" href="${esc(waHref('Namaste, I am looking for: ' + [S.deity, S.finish].filter(Boolean).join(', ').replace(/-/g, ' ')))}">${esc(T('Ask on WhatsApp'))}</a></p>`;
		if (st) Flip.from(st, { duration: .85, ease: 'expo.inOut', absoluteOnLeave: true, nested: true, onEnter: e => gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: .7, delay: .25, ease: 'power1.out' }), onLeave: e => gsap.to(e, { opacity: 0, duration: .25, ease: 'none' }), onComplete: () => { gsap.set(cards, { clearProps: 'all' }); cards.forEach(c => { c.hidden = c.hidden; }); ScrollTrigger.refresh(); } });
		if (!C.static) { const u = new URL(location.href); ['deity', 'finish'].forEach(k => S[k] ? u.searchParams.set(k, S[k]) : u.searchParams.delete(k)); history.replaceState(history.state, '', u); }
	};
	tabs.forEach(t => t.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (S.deity === t.dataset.value) return; S.deity = t.dataset.value; apply(); t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); }));
	if (asked && (asked.get('deity') || asked.get('finish'))) { S.deity = asked.get('deity') || ''; if (fin && asked.get('finish')) S.finish = fin.value = asked.get('finish'); apply(); }
	fin?.addEventListener('change', () => { S.finish = fin.value; apply(); }); sort?.addEventListener('change', () => { S.sort = sort.value; apply(); });
}

/* the sculpture page: walk up to the stone */
function stage(el) {
	const inr = $('[data-stage-in]', el), img = $('.pic', inr), T = $$('.thumb', el.parentNode); if (!img) return;
	const first = { src: img.getAttribute('src'), srcset: img.getAttribute('srcset') || '', w: img.dataset.w, h: img.dataset.h, alt: img.alt, kind: [...el.classList].find(c => c.startsWith('is-')).slice(3), full: img.dataset.full }, sizes = img.sizes; let now = first;
	const home = () => { inr.style.transform = ''; };
	const near = (x, y) => {
		inr.style.transformOrigin = '0 0'; const w = img.offsetWidth, h = img.offsetHeight, z = clamp(now.w * fine(1.67, 1.35, 1.1) / (w * (devicePixelRatio || 1)), 1.35, 2.7);
		img.sizes = Math.ceil(w * z) + 'px'; inr.style.transform = `translate(${el.clientWidth / 2 - z * (img.offsetLeft + x * w)}px,${el.clientHeight * .5 - z * (img.offsetTop + y * h)}px) scale(${z})`;
	};
	const use = async (v) => {
		if (now === v) return; now = v; const t = new Image(); t.sizes = sizes; if (v.srcset) t.srcset = v.srcset; t.src = v.src; try { await t.decode(); } catch {} if (now !== v) return;
		const put = () => { home(); img.sizes = sizes; img.srcset = v.srcset; img.src = v.src; img.width = v.w; img.height = v.h; img.alt = v.alt; el.className = el.className.replace(/is-\w+/, 'is-' + v.kind); };
		if (calm) { put(); return; } await gsap.to(img, { opacity: 0, duration: .25, ease: 'none' }); inr.style.transition = 'none'; put(); inr.getBoundingClientRect(); inr.style.transition = ''; gsap.to(img, { opacity: 1, duration: .6, ease: 'power1.out' });
	};
	T.forEach(b => b.addEventListener('click', async () => {
		T.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' });
		if (b.dataset.src) use(b.v || (b.v = { src: b.dataset.src, srcset: b.dataset.srcset, w: b.dataset.w, h: b.dataset.h, alt: b.dataset.alt, kind: b.dataset.kind, full: b.dataset.src }));
		else { if (now !== first) await use(first); b.dataset.x ? near(+b.dataset.x, +b.dataset.y) : home(); }
	}));
	const big = () => view(now.full, now.w, now.h, now.alt, el.dataset.wall, img.currentSrc);
	img.addEventListener('click', big); $('[data-zoom]', el)?.addEventListener('click', big);
	const rs = () => { const b = T.find(t => t.classList.contains('on')); if (b?.dataset.x) near(+b.dataset.x, +b.dataset.y); }; addEventListener('resize', rs); off.push(() => removeEventListener('resize', rs));
}

/* ---------- changing pages ---------- */
const cache = new Map(), parser = new DOMParser();
const inside = a => {
	if (!a || a.target || a.dataset.lang || a.hasAttribute('download') || a.dataset.filter && C.static) return false;
	if (C.static) return a.getAttribute('href')?.startsWith('#') && a.getAttribute('href').length > 1 && a.getAttribute('href') !== '#main';
	const u = new URL(a.href, location.href);
	return u.origin === location.origin && !/\/wp-(admin|login|content|json)|\.\w{2,5}$/.test(u.pathname) && !u.searchParams.has('add-to-cart') && !(C.full || []).some(p => p && u.pathname.startsWith(p)) && !(u.hash && u.pathname === location.pathname && u.search === location.search);
};
const pre = C.static && C.lang && C.lang !== 'en' ? C.lang + '/' : ''; // the stand-alone preview keeps the language in front of the page name
const key = u => C.static ? ((u.split('#')[1] || '').replace(/^(hi|gu|mr|bn|ta|te)(\/|$)/, '') || 'home') : u.split('#')[0];
let bookP; const book = () => bookP || (bookP = fetch(C.pages).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { bookP = null; throw e; })); // the stand-alone preview keeps its pages in one file
async function read(u) {
	if (C.static) { const p = (await book()).find(x => x.page === key(u)); if (!p) throw 0; return { title: p.title, main: $('main', parser.parseFromString(p.html, 'text/html')), cls: p.body, nav: null }; }
	const r = await fetch(u, { credentials: 'same-origin' }); if (!(r.ok || r.status === 404) || !/html/.test(r.headers.get('content-type') || '')) throw 0;
	const d = parser.parseFromString(await r.text(), 'text/html'), main = $('#main', d); if (!main || (C.full || []).some(p => p && new URL(r.url).pathname.startsWith(p))) throw 0;
	return { title: d.title, main, cls: d.body.className, nav: $('.top-nav', d)?.innerHTML, url: r.redirected ? r.url : null };
}
function load(u) { const k = key(u), c = cache.get(k); if (c && Date.now() - c.t < 3e5) return c.p; const p = read(u); cache.set(k, { p, t: Date.now() }); p.catch(() => cache.delete(k)); if (cache.size > 24) cache.delete(cache.keys().next().value); return p; }
const again = async u => { const n = await load(u); return { ...n, main: document.importNode(n.main, true) }; };
let busy = 0, mine = 0, now = C.static ? key(location.hash || '#home') : ''; const seen = {};
async function go(u, o = {}) {
	const me = ++busy, main = $('#main'), wipe = $('[data-wipe]'); menu(false); $$('dialog[open]').forEach(shut);
	if (C.static) seen[now] = scrollY; else if (!o.pop) history.replaceState({ ...history.state, y: scrollY }, ''); if (C.static) now = key(u);
	let fly, r0, src = o.from && !calm && $('.pic', o.from);
	if (src && src.complete && src.naturalWidth) {
		r0 = src.getBoundingClientRect(); fly = src.cloneNode(); fly.removeAttribute('loading'); fly.className = 'flyer'; fly.alt = ''; fly.style.cssText = `width:${r0.width}px;height:${r0.height}px`; gsap.set(fly, { x: r0.left, y: r0.top }); body.append(fly); src.style.visibility = 'hidden';
		gsap.to(main, { opacity: 0, duration: .4, ease: 'power1.out' });
	} else if (!calm) { gsap.killTweensOf(wipe); gsap.set(wipe, { visibility: 'visible', yPercent: 100, y: 0 }); }
	const cover = fly ? wait(380) : calm ? 0 : gsap.to(wipe, { yPercent: 0, duration: .62, ease: 'expo.inOut' }).then();
	let next; try { [next] = await Promise.all([Promise.race([again(u), wait(9000).then(() => { throw 0; })]), cover]); } catch { if (C.static) { fly?.remove(); gsap.set(main, { opacity: 1 }); gsap.set(wipe, { visibility: 'hidden' }); return; } location.href = u; return; }
	if (me !== busy) { fly?.remove(); return; }
	leave(); $('.intro')?.remove(); root.classList.remove('first');
	const nm = next.main; nm.id = 'main'; nm.tabIndex = -1; $('#main').replaceWith(nm); document.title = next.title; body.className = next.cls; if (next.nav) $('.top-nav').innerHTML = next.nav;
	document.dispatchEvent(new Event('lmm:page')); const to = next.url || u; if (!o.pop) { if (C.static) { mine = 1; location.hash = pre + key(u); } else history.pushState({ y: 0 }, '', to); }
	scrollTo(0, o.pop ? o.y || 0 : 0); $('.top').classList.remove('away', 'line');
	nm.focus({ preventScroll: true }); say(document.title.split(' | ')[0]);
	enter(false);
	const target = fly && $('[data-stage] .pic');
	if (target) {
		gsap.fromTo(nm, { opacity: 0 }, { opacity: 1, duration: .7, delay: .1, ease: 'power1.out', clearProps: 'opacity' }); target.style.visibility = 'hidden';
		const t = target.getBoundingClientRect(), k = t.width / r0.width;
		await gsap.to(fly, { x: t.left, y: t.top, scale: k, duration: 1.05, ease: 'expo.inOut' }).then(); await Promise.race([target.decode().catch(() => {}), wait(2500)]); target.style.visibility = ''; fly.remove();
	} else if (fly) { fly.remove(); gsap.fromTo(nm, { opacity: 0 }, { opacity: 1, duration: .6, ease: 'power1.out', clearProps: 'opacity' }); }
	else if (!calm) gsap.to(wipe, { yPercent: -101, duration: .8, ease: 'expo.inOut', onComplete: () => gsap.set(wipe, { visibility: 'hidden' }) });
	if (!C.static) hit('page:' + new URL(to, location.href).pathname);
}
history.scrollRestoration = 'manual';
document.addEventListener('click', e => {
	if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
	const a = e.target.closest('a[href]'); if (!inside(a)) return; e.preventDefault();
	const h = a.getAttribute('href'); if (key(C.static ? h : a.href) === (C.static ? now : key(location.href))) { menu(false); $$('dialog[open]').forEach(shut); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); return; }
	go(C.static ? h : a.href, { from: a.matches('.card-link,.hero-piece,.head-piece') ? a : null });
});
if (C.static) addEventListener('hashchange', () => { if (mine) { mine = 0; return; } const h = location.hash || '#home'; if (h === '#main') return; if (((h.match(/^#(hi|gu|mr|bn|ta|te)(\/|$)/) || [])[1] || 'en') !== (C.lang || 'en')) { location.reload(); return; } go(h, { pop: 1, y: seen[key(h)] }); });
else addEventListener('popstate', e => go(location.href, { pop: 1, y: e.state?.y }));
let warm; const soon = e => { const a = e.target.closest?.('a[href]'); if (!inside(a) || navigator.connection?.saveData) return; clearTimeout(warm); warm = setTimeout(() => load(C.static ? a.getAttribute('href') : a.href).catch(() => {}), e.type === 'pointerover' ? 90 : 0); };
document.addEventListener('pointerover', soon, { passive: true }); document.addEventListener('touchstart', soon, { passive: true });

/* the top bar steps aside while reading down */
let y0 = 0; addEventListener('scroll', () => { const y = scrollY, t = $('.top'); t.classList.toggle('line', y > 8); if (Math.abs(y - y0) > 6) { t.classList.toggle('away', y > y0 && y > innerHeight * .6 && menuB.getAttribute('aria-expanded') !== 'true'); y0 = y; } }, { passive: true });

/* the year at the foot of the page looks after itself */
$$('[data-year]').forEach(e => { e.textContent = Math.max(+e.textContent, new Date().getFullYear()); });

/* ---------- begin ---------- */
(async () => {
	sound.paint(); sound.resume();
	await Promise.race([document.fonts ? Promise.all([document.fonts.load('40px Marcellus'), document.fonts.load('16px "Instrument Sans"')]) : 0, wait(1200)]);
	if (C.static && location.hash.length > 1 && location.hash !== '#home') { try { const n = await again(location.hash); $('#main').replaceWith(n.main); n.main.id = 'main'; document.title = n.title; body.className = n.cls; root.classList.remove('first'); } catch {} }
	enter(true); hit('page:' + location.pathname); if (C.static) setTimeout(() => book().catch(() => {}), 3200);
})();
})();
