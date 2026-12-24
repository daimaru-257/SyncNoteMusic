const paths={
 grip:'M5 8h14M5 12h14M5 16h14',
 logo:'M3 10v5M7.5 5v14M12 2v20M16.5 7v11M21 10v4',
 play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
 pause:'M4 4Q4 2 6 2H9Q11 2 11 4V20Q11 22 9 22H6Q4 22 4 20ZM13 4Q13 2 15 2H18Q20 2 20 4V20Q20 22 18 22H15Q13 22 13 20Z',
 prev:'M11.9 6.5Q11.9 5 10.5 5.8L1.2 11.1Q-.2 12 1.2 12.9L10.5 18.2Q11.9 19 11.9 17.5V12.6L21.7 18.2Q23.2 19 23.2 17.5V6.5Q23.2 5 21.7 5.8L11.9 11.4Z',
 next:'M12.1 6.5Q12.1 5 13.5 5.8L22.8 11.1Q24.2 12 22.8 12.9L13.5 18.2Q12.1 19 12.1 17.5V12.6L2.3 18.2Q.8 19 .8 17.5V6.5Q.8 5 2.3 5.8L12.1 11.4Z',
 dots:'M12 4v.1M12 12v.1M12 20v.1',
 star:'M12 2.4l2.6 6.3 6.8.5-5.2 4.5 1.7 6.7L12 16.7l-5.9 3.7 1.7-6.7-5.2-4.5 6.8-.5Z',
 bubble:'M6 3h12q4 0 4 4v8q0 4-4 4H9l-5 4v-4q-2-1-2-4V7q0-4 4-4ZM7 10a2.25 2.25 0 1 1 4.5 0q0 3-3.5 4.6l-.6-1.2q1.6-.9 1.8-1.4A2 2 0 0 1 7 10ZM13 10a2.25 2.25 0 1 1 4.5 0q0 3-3.5 4.6l-.6-1.2q1.6-.9 1.8-1.4A2 2 0 0 1 13 10Z',
 translate:'M10 15H7l-3 2v-2Q1 15 1 12V6q0-2 2-2h9q2 0 2 2v2M4 12l2.4-6 2.4 6m-4-2h3.4M12 8h9q2 0 2 2v7q0 2-2 2v2l-4-2h-5q-2 0-2-2v-7q0-2 2-2Zm1 4h7m-3.5-1v1m-2 1q1 3 5 4m-1-5q-1 4-5 5',
 output:'M2 7V4h20v16h-4M2 11a9 9 0 0 1 9 9M2 15a5 5 0 0 1 5 5M2 19v1h1',
 playlist:'M3 5h.1M3 12h.1M3 19h.1M8 5h13M8 12h13M8 19h13',
 wave:'M1 7h2c4 0 4 10 8 10h1M6 7h1c4 0 4 10 8 10h2M11 7h1c4 0 4 10 8 10h3',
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
