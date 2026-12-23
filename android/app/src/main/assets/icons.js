const paths={
 logo:'M3 10v5M7.5 5v14M12 2v20M16.5 7v11M21 10v4',
 play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
 pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 prev:'M18 5L7 12l11 7ZM5 5v14',next:'M6 5l11 7-11 7ZM19 5v14',
 add:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 heart:'M12 21C-9 8 8-2 12 7c4-9 21 1 0 14Z',
 down:'M5 9l7 7 7-7',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',
 pen:'M4 16L17 3a2.8 2.8 0 014 4L8 20l-5 1zM15 5l4 4',
 list:'M3 5h18M3 11h11M3 17h9M17 14l5 3-5 3z',
 repeat:'M4 12V9q0-3 3-3h13l-3-3m3 3-3 3M20 12v3q0 3-3 3H4l3 3m-3-3 3-3',
 one:'M4 12V9q0-3 3-3h13l-3-3M20 12v3q0 3-3 3H4l3 3M10 11l2-2v6',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-6q1-3 4-3h2m-3-3 3 3-3 3',
 more:'M4 12h.1m7.9 0h.1m7.9 0h.1',locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5',
 settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 sort:'M4 6h16M4 12h11M4 18h6',folder:'M2 7V5q0-1 2-1h6l2 3h9q1 0 1 2v9q0 2-2 2H4q-2 0-2-2z',
 note:'M10 17V6l10-2v12M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 16a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 check:'M4 12l5 5L20 6',trash:'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7',
 words:'M3 5h18v13H8l-5 4ZM7 10h10M7 14h6',undo:'M8 4L3 9l5 5M3 9h11a6 6 0 010 12H8'
};
function svg(name){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(s.namespaceURI,'path');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',paths[name]);s.append(p);s.classList.add(name);return s;
}
