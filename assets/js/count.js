/* Visitors and enquiries, counted with Google Analytics. Nothing typed in a form is ever sent. */
(() => {
	const ID = 'G-GBTBJ0Z8Q3', live = /(^|\.)laxmimoortimuseum\.com$/.test(location.hostname);
	window.dataLayer = window.dataLayer || []; const gtag = function () { dataLayer.push(arguments); };
	const no = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
	gtag('consent', 'default', { ...no, analytics_storage: 'granted' });
	gtag('consent', 'default', { ...no, analytics_storage: 'denied', region: ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'] });
	gtag('js', new Date());
	gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
	const piece = () => { const m = location.pathname.match(/\/sculpture\/([^/]+)\//); if (!m) return null; const s = m[1], id = (s.match(/lmm-\d+$/) || [s])[0].toUpperCase(), n = s.replace(/-?lmm-\d+$/, '').replace(/-/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase()); return { item_id: id, item_name: (n + ' ' + id).trim() }; };
	const send = (name, more) => { const p = piece(); gtag('event', name, { ...(p ? { sculpture: p.item_name } : {}), ...more }); };
	window.lmmCount = k => {
		if (k.startsWith('page:')) { const p = piece(); if (p) gtag('event', 'view_item', { items: [p] }); }
		else if (k === 'form') send('enquiry_form');
		else if (k === 'lead') send('generate_lead', { method: 'website form' });
		else if (k === 'action:whatsapp') send('whatsapp_click');
		else if (k === 'action:call') send('call_click');
		else if (k === 'action:share') send('share');
		else if (k === 'action:save') send('save_sculpture');
	};
	const load = () => { if (!live) return; const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.append(s); };
	document.readyState === 'complete' ? load() : addEventListener('load', () => setTimeout(load, 300));
})();
