function save(){ localStorage.setItem('player', JSON.stringify(player)); }
function load(){ let p = localStorage.getItem('player'); return p ? JSON.parse(p) : null; }
