// --- Load / Initialize Player ---
let saved = load();
let player = saved || {
    points: new Decimal(0),
    pointsPS: new Decimal(0),
    upgrades: {},
    timePlayed: 0,
    devPS: 0   // <-- new field for Dev Console CPS
};

// Restore decimals and upgrades
if(saved){
    player.points = new Decimal(saved.points.value || saved.points);
    player.pointsPS = new Decimal(saved.pointsPS.value || saved.pointsPS);
    player.devPS = saved.devPS || 0;
}

// --- Upgrades ---
const upgrades = [
    {id:'#1P', name:"A generic start", desc:"Gives +1₱/s", cost:0, ps: new Decimal(1), bought:false, multiple:false},
    {id:'#2P', name:"A bigger quantity", desc:"Gives +2₱/s", cost:10, ps: new Decimal(2), bought:false, multiple:false},
    {id:'#3P', name:"Double Effect", desc:"Makes points twice as effective", cost:100, psFunc:(ps)=>ps.times(2), bought:false, multiple:false},
    {id:'#4P', name:"The long wait...", desc:"Boost by time played", cost:1000, psFunc:(ps)=>ps.times(Math.max(Math.pow(player.timePlayed,0.015),1.15)), bought:false, multiple:false},
    {id:'#5P', name:"Multiple Increases", desc:"Increases P/s by +0.5x per time bought", cost:300, bought:false, multiple:true, max:3},
    {id:'#6P', name:"Clocks ticking...", desc:"Gives +0.5 P/s per second owned", cost:2750, bought:false, multiple:false, max:1}, // <-- changed to one-time purchase
    {id:'#7P', name:"The more the merrier", desc:"Increases #5P cap to 10, makes price exponential", cost:100000, bought:false, multiple:false}
];

// Initialize upgrades state in player
upgrades.forEach(u=>{
    if(!player.upgrades[u.id]){
        player.upgrades[u.id] = {bought: false, timesBought:0};
    } else {
        u.bought = player.upgrades[u.id].bought;
        u.timesBought = player.upgrades[u.id].timesBought || 0;
    }
});

// --- DOM Elements ---
const pointsDiv = document.getElementById('points');
const upgradesDiv = document.getElementById('upgrades');
const timeDiv = document.getElementById('timePlayed');

// --- Number Formatter ---
function formatNumber(d){
    const units = ["","K","M","B","T","QD","QN","SX","SP","OC","NO","DE","UDE","DDE","TD","QDD","QND","SXD","SPD","OCD","NOD","VG"];
    let n = new Decimal(d);
    let i = 0;
    while(n.gte(1000) && i<units.length-1){
        n = n.div(1000);
        i++;
    }
    return n.toFixed(2)+units[i];
}

// --- Calculate points per second ---
function calculatePS(){
    let basePS = new Decimal(0);

    upgrades.forEach(u=>{
        const state = player.upgrades[u.id];
        if(u.id === '#5P'){
            basePS = basePS.plus(new Decimal(0.5).times(state.timesBought));
        } else if(u.id === '#6P'){
            if(state.bought){
                const elapsed = player.timePlayed - (state.purchaseTime || player.timePlayed);
                basePS = basePS.plus(new Decimal(0.5).times(elapsed));
            }
        } else if(u.ps && state.bought){
            basePS = basePS.plus(u.ps);
        }
    });

    // Apply psFunc multipliers (#3P and #4P)
    upgrades.forEach(u=>{
        const state = player.upgrades[u.id];
        if(u.psFunc && state.bought){
            basePS = u.psFunc(basePS);
        }
    });

    // Apply #7P effect (cap #5P at 10)
    const state7 = player.upgrades['#7P'];
    if(state7.bought){
        const state5 = player.upgrades['#5P'];
        if(state5.timesBought > 10) state5.timesBought = 10;
    }

    // Add Dev Console CPS
    basePS = basePS.plus(new Decimal(player.devPS));

    player.pointsPS = basePS;
}

// --- Update Points Display ---
function updatePointsDisplay(){
    calculatePS();
    pointsDiv.textContent = `₱${formatNumber(player.points)} (${formatNumber(player.pointsPS)}₱/s)`;
    timeDiv.textContent = `Time Played: ${Math.floor(player.timePlayed)}s`;
}

// --- Render Upgrades ---
function renderUpgrades(){
    upgradesDiv.innerHTML = '';
    upgrades.forEach(u=>{
        const state = player.upgrades[u.id];
        const div = document.createElement('div');
        div.className = 'upgrade';

        // Handle bought state
        if(!u.multiple && state.bought) {
            div.classList.add('bought');
        }
        if(u.id === '#5P') {
            const cap = player.upgrades['#7P'].bought ? 10 : u.max;
            if(state.timesBought >= cap) div.classList.add('bought');
        }

        let extraLine = u.multiple ? `<br>Owned: ${state.timesBought}` : '';
        div.innerHTML = `<b>${u.id} ${u.name}</b><br>${u.desc}<br>Cost: ${formatNumber(u.cost)}₱${extraLine}`;

        div.onclick = ()=>{
            if(player.points.gte(u.cost)){
                if(!u.multiple && !state.bought){
                    player.points = player.points.minus(u.cost);
                    state.bought = true;
                    u.bought = true;
                    if(u.id === '#6P') state.purchaseTime = player.timePlayed; // record time for 6P
                } else if(u.multiple){
                    if(u.id === '#5P'){
                        const cap = player.upgrades['#7P'].bought ? 10 : u.max;
                        if(state.timesBought >= cap) return;
                        state.timesBought += 1;
                        player.points = player.points.minus(u.cost);
                        if(player.upgrades['#7P'].bought){
                            u.cost = new Decimal(300).times(Decimal.pow(2, state.timesBought));
                        } else {
                            u.cost = 300 * (state.timesBought + 1);
                        }
                    }
                }
                if(u.id === '#7P') state.bought = true;
                save();
                renderUpgrades();
                updatePointsDisplay();
            }
        };
        upgradesDiv.appendChild(div);
    });
}

// --- Game Loop ---
let lastTime = Date.now();
function gameLoop(){
    let now = Date.now();
    let diff = (now-lastTime)/1000;
    lastTime = now;

    player.points = player.points.plus(player.pointsPS.times(diff));
    player.timePlayed += diff;

    updatePointsDisplay();
    save();
    requestAnimationFrame(gameLoop);
}

// --- Save / Load ---
function save(){ localStorage.setItem('player', JSON.stringify(player)); }
function load(){ let p=localStorage.getItem('player'); return p ? JSON.parse(p) : null; }

// --- Dev Console ---
const devConsole = document.getElementById('devConsole');
document.addEventListener('keydown', e=>{
    if(e.key==='F6'){ devConsole.style.display = devConsole.style.display==='none' ? 'block' : 'none'; }
});

function setPoints(){
    player.points = new Decimal(parseFloat(document.getElementById('devPoints').value)||0);
    updatePointsDisplay();
}
function setPS(){
    player.devPS = parseFloat(document.getElementById('devPS').value)||0;
    updatePointsDisplay();
}
function setTime(){
    player.timePlayed = parseFloat(document.getElementById('devTime').value)||0;
    updatePointsDisplay();
}
function setUpgrades(){
    let indices = document.getElementById('devUpgrades').value.split(',').map(x=>x.trim());
    upgrades.forEach(u=>{
        const state = player.upgrades[u.id];
        state.bought = indices.includes(u.id);
        if(u.multiple) state.timesBought = indices.includes(u.id) ? state.timesBought : 0;
    });
    renderUpgrades();
}

// --- Start ---
renderUpgrades();
gameLoop();
