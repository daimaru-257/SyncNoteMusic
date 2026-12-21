const shapes={
note:'M9 18V5L20 3v13 M9 18a3.5 2.8 0 1 1-7 0 3.5 2.8 0 0 1 7 0 M20 16a3.5 2.8 0 1 1-7 0 3.5 2.8 0 0 1 7 0',
file:'M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M13 2v7h7 M8 13h8 M8 17h6',
save:'M12 3v12m-5-5 5 5 5-5M3 16v3q0 2 2 2h14q2 0 2-2v-3',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.3 2.7Q12 12.5 12 14M12 17h.01',
expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
shrink:'M4 8h4V4m8 0v4h4M8 20v-4H4m16 0h-4v4',
repeat:'m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3',
prev:'M5 5v14M19 5 9 12l10 7Z',next:'M19 5v14M5 5l10 7-10 7Z',
play:'M7 4.5q0-1.2 1.2-.6l12 7.5q.9.6 0 1.2l-12 7.5q-1.2.6-1.2-.6Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
back:'M4 8a9 9 0 1 1-.9 7M4 3v5h5',forward:'M20 8a9 9 0 1 0 .9 7M20 3v5h-5',
down:'M6 9l6 6 6-6',volume:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
reset:'M3 4v6h6M3 10a9 9 0 1 1 2.5 8.5',
ok:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7.5 12l3 3 6-6',
warn:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 7v6m0 4h.01',
pen:'m4 15 12-12q1.5-1.5 3 0l2 2q1 1 0 2L9 19l-6 2z M14 5l5 5',close:'m6 6 12 12M6 18 18 6'
};
function icon(k){
 const filled=['prev','next','play','pause'].includes(k);
 return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path fill="'+(filled?'currentColor':'none')+'" d="'+shapes[k]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{
 el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
 if(el.title&&!el.textContent)el.setAttribute('aria-label',el.title);
});
