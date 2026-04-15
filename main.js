const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const buildMenu = document.getElementById('build-menu');
const messageLog = document.getElementById('message-log');

canvas.width = 800;
canvas.height = 600;

const tileSize = 40;
let playerHealth = 100;
let playerMoney = 400;
let waveCount = 1;
let gameRunning = false;
let currentLevel = 0;

let enemies = [];
let towers = [];
let projectiles = [];
let particles = [];
let timeLeft = 60;
let bestWave = localStorage.getItem('bestWave') || 0;
let timerInterval = null;
let screenShake = 0;

const ELEMENT_TYPES = {
    fire: { color: '#ff4d4d', damage: 35, range: 130, rate: 1000, speed: 6 },
    water: { color: '#4d94ff', damage: 20, range: 160, rate: 800, speed: 8 },
    wind: { color: '#4dffdb', damage: 15, range: 220, rate: 500, speed: 12 },
    earth: { color: '#ffaa4d', damage: 120, range: 110, rate: 1800, speed: 5 }
};

const FUSION_RECIPES = {
    'fire-earth': { name: 'LAVA', color: '#ff6600', damage: 180, range: 140, rate: 1100 },
    'fire-water': { name: 'STEAM', color: '#e0e0e0', damage: 70, range: 190, rate: 300 },
    'water-wind': { name: 'ICE', color: '#a0e7ff', damage: 60, range: 170, rate: 800 },
    'earth-wind': { name: 'SAND', color: '#d2b48c', damage: 50, range: 260, rate: 250 },
    'water-earth': { name: 'MUD', color: '#8b5a2b', damage: 5, range: 160, rate: 150 },
    'fire-wind': { name: 'PLASMA', color: '#ff00ff', damage: 90, range: 360, rate: 120 },
    'earth-earth': { name: 'QUAKE', color: '#cd7f32', damage: 600, range: 90, rate: 2200 }
};

const LEVELS = [{
    map: [
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
        [0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    ],
    path: [
        {x:0, y:1.5*tileSize}, {x:18.5*tileSize, y:1.5*tileSize},
        {x:18.5*tileSize, y:3.5*tileSize}, {x:1.5*tileSize, y:3.5*tileSize},
        {x:1.5*tileSize, y:5.5*tileSize}, {x:18.5*tileSize, y:5.5*tileSize},
        {x:18.5*tileSize, y:7.5*tileSize}, {x:1.5*tileSize, y:7.5*tileSize},
        {x:1.5*tileSize, y:9.5*tileSize}, {x:18.5*tileSize, y:9.5*tileSize},
        {x:18.5*tileSize, y:11.5*tileSize}, {x:1.5*tileSize, y:11.5*tileSize},
        {x:1.5*tileSize, y:13.5*tileSize}, {x:20*tileSize, y:13.5*tileSize}
    ]
}];

class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y; this.color = color;
        this.vx = (Math.random()-0.5)*5;
        this.vy = (Math.random()-0.5)*5;
        this.life = 1.0;
    }
    update() { this.x += this.vx; this.y += this.vy; this.life -= 0.02; }
    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, 3, 3);
        ctx.globalAlpha = 1;
    }
}

const ENEMY_TYPES = {
    normal: { speed: 1.6, healthMult: 1, radius: 12, color: '#e94560' },
    speedy: { speed: 3.0, healthMult: 0.6, radius: 9, color: '#f9ed69' },
    tank: { speed: 0.8, healthMult: 3.5, radius: 19, color: '#b83b5e' }
};

class Enemy {
    constructor(wave, type = 'normal') {
        const config = ENEMY_TYPES[type];
        this.type = type;
        this.path = LEVELS[0].path;
        this.x = this.path[0].x;
        this.y = this.path[0].y;
        this.maxHealth = (120 + wave * 45) * config.healthMult;
        this.health = this.maxHealth;
        this.speed = config.speed + wave * 0.05;
        this.pathIndex = 1;
        this.radius = config.radius;
        this.color = config.color;
        this.slowFactor = 1;
        this.burnTicks = 0;
        this.freezeTicks = 0;
    }
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.freezeTicks > 0 ? '#a0e7ff' : (this.burnTicks > 0 ? '#ff6600' : this.color);
        ctx.fill();
        ctx.shadowBlur = 15; ctx.shadowColor = this.color;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.shadowBlur = 0;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(this.x - 15, this.y - 25, 30, 4);
        ctx.fillStyle = '#4ecca3';
        ctx.fillRect(this.x - 15, this.y - 25, 30 * (this.health / this.maxHealth), 4);
    }
    update() {
        if (this.freezeTicks > 0) { this.freezeTicks--; return; }
        if (this.burnTicks > 0) {
            this.health -= 0.6; this.burnTicks--;
            if (Math.random() > 0.8) particles.push(new Particle(this.x, this.y, '#ff4d4d'));
        }
        if (this.pathIndex < this.path.length) {
            const target = this.path[this.pathIndex];
            const dx = target.x - this.x; const dy = target.y - this.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            const move = this.speed * this.slowFactor;
            if (dist < move) { this.x = target.x; this.y = target.y; this.pathIndex++; }
            else { this.x += (dx/dist)*move; this.y += (dy/dist)*move; }
        }
        this.slowFactor = 1;
    }
}

class Tower {
    constructor(col, row, type, config) {
        this.col = col; this.row = row;
        this.x = col * tileSize + tileSize/2;
        this.y = row * tileSize + tileSize/2;
        this.type = type;
        this.name = config.name || type.toUpperCase();
        this.color = config.color;
        this.range = config.range;
        this.damage = config.damage;
        this.rate = config.rate;
        this.lastFire = 0;
        this.angle = 0;
        this.maxLife = 12000;
        this.remainingLife = 12000;
        this.startTime = null;
    }
    draw(ctx, isSelected) {
        this.angle += 0.05;
        if (isSelected) {
            ctx.beginPath(); ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
            ctx.fillStyle = this.color + '11'; ctx.fill();
            ctx.strokeStyle = this.color + '44'; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.save(); ctx.translate(this.x, this.y);
        ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(-15, 22, 30, 3);
        ctx.fillStyle = this.color; ctx.fillRect(-15, 22, 30 * (this.remainingLife/this.maxLife), 3);
        ctx.rotate(this.angle);
        ctx.shadowBlur = 15; ctx.shadowColor = this.color;
        ctx.strokeStyle = this.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, 8); ctx.moveTo(8, -8); ctx.lineTo(-8, 8); ctx.stroke();
        ctx.restore();
    }
    update(timestamp) {
        if (!this.startTime) this.startTime = timestamp;
        this.remainingLife -= 16;
        if (this.remainingLife <= 0) return true;
        if (timestamp - this.lastFire > this.rate) {
            const target = enemies.find(e => Math.sqrt((e.x-this.x)**2 + (e.y-this.y)**2) <= this.range);
            if (target) {
                projectiles.push(new Projectile(this.x, this.y, target, this));
                this.lastFire = timestamp;
            }
        }
        return false;
    }
}

class Projectile {
    constructor(x, y, target, tower) {
        this.x = x; this.y = y; this.target = target;
        this.tower = tower; this.speed = 10;
    }
    update() {
        if (!enemies.includes(this.target)) return true;
        const dx = this.target.x - this.x; const dy = this.target.y - this.y;
        const d = Math.sqrt(dx*dx + dy*dy);
        if (d < this.speed) {
            this.target.health -= this.tower.damage;
            if (this.tower.type === 'water') this.target.slowFactor = 0.2;
            else if (this.tower.type === 'mud') this.target.slowFactor = 0.05;
            else if (this.tower.type === 'fire') this.target.burnTicks = 180;
            else if (this.tower.type === 'quake') screenShake = 8;
            for(let i=0; i<6; i++) particles.push(new Particle(this.x, this.y, this.tower.color));
            return true;
        }
        this.x += (dx/d)*this.speed; this.y += (dy/d)*this.speed;
        return false;
    }
    draw(ctx) {
        ctx.fillStyle = this.tower.color; ctx.beginPath(); ctx.arc(this.x, this.y, 4, 0, Math.PI*2); ctx.fill();
    }
}

function updateUI() {
    document.getElementById('playerHealth').textContent = playerHealth;
    document.getElementById('playerMoney').textContent = playerMoney;
    document.getElementById('waveCount').textContent = waveCount;
    document.getElementById('timerDisplay').textContent = Math.max(0, Math.ceil(timeLeft));
    document.getElementById('bestWave').textContent = bestWave;
}

function gameOver() {
    gameRunning = false; clearInterval(timerInterval);
    if (waveCount > bestWave) { bestWave = waveCount; localStorage.setItem('bestWave', bestWave); }
    document.getElementById('finalWave').textContent = waveCount;
    document.getElementById('finalBest').textContent = bestWave;
    document.getElementById('game-over-overlay').style.display = 'flex';
}

function drawMap() {
    const level = LEVELS[0];
    ctx.strokeStyle = 'rgba(78, 204, 163, 0.1)';
    for(let i=0; i<canvas.width; i+=tileSize) { ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,canvas.height); ctx.stroke(); }
    for(let r=0; r<level.map.length; r++) {
        for(let c=0; c<level.map[r].length; c++) {
            if(level.map[r][c] === 1) {
                ctx.fillStyle = 'rgba(233, 69, 96, 0.15)';
                ctx.fillRect(c*tileSize, r*tileSize, tileSize, tileSize);
                ctx.strokeStyle = 'rgba(233, 69, 96, 0.3)';
                ctx.strokeRect(c*tileSize, r*tileSize, tileSize, tileSize);
            }
        }
    }
}

let lastSpawn = 0;
let spawnedThisWave = 0;
function update(timestamp) {
    if(!gameRunning) return;
    const maxEnemies = 5 + waveCount * 2;
    if (spawnedThisWave < maxEnemies && timestamp - lastSpawn > 1000) {
        const types = ['normal', 'normal', 'speedy', 'tank'];
        enemies.push(new Enemy(waveCount, types[Math.floor(Math.random()*types.length)]));
        spawnedThisWave++; lastSpawn = timestamp;
    }
    if (spawnedThisWave >= maxEnemies && enemies.length === 0) {
        waveCount++; spawnedThisWave = 0;
        timeLeft += 12; // 獎勵時間
        messageLog.textContent = `第 ${waveCount} 波開始！+12s 獎勵！`;
        updateUI();
    }
    towers = towers.filter(t => {
        const expired = t.update(timestamp);
        if (expired) LEVELS[0].map[t.row][t.col] = 0;
        return !expired;
    });
    projectiles = projectiles.filter(p => !p.update());
    enemies = enemies.filter(e => {
        e.update();
        if (e.health <= 0) { playerMoney += 40; updateUI(); return false; }
        if (e.pathIndex >= e.path.length) { playerHealth -= 15; updateUI(); return false; }
        return true;
    });
    particles = particles.filter(p => { p.update(); return p.life > 0; });
    if (playerHealth <= 0 || timeLeft <= 0) gameOver();
}

function render() {
    ctx.save();
    if (screenShake > 0) {
        ctx.translate((Math.random()-0.5)*screenShake, (Math.random()-0.5)*screenShake);
        screenShake *= 0.9;
    }
    ctx.fillStyle = '#0a0a1a'; ctx.fillRect(0,0,canvas.width, canvas.height);
    drawMap();
    towers.forEach(t => t.draw(ctx, selectedTile && selectedTile.tower === t));
    enemies.forEach(e => e.draw(ctx));
    projectiles.forEach(p => p.draw(ctx));
    particles.forEach(p => p.draw(ctx));
    ctx.restore();
}

function loop(t) { update(t); render(); requestAnimationFrame(loop); }

function startTimer() {
    timerInterval = setInterval(() => { if(gameRunning) { timeLeft -= 1; updateUI(); } }, 1000);
}

document.getElementById('skill-freeze').addEventListener('click', () => {
    if (playerMoney >= 200) {
        playerMoney -= 200; updateUI();
        messageLog.textContent = "全場凍結！❄️";
        enemies.forEach(e => {
            e.freezeTicks = 180; // 約 3 秒
            for(let i=0; i<10; i++) particles.push(new Particle(e.x, e.y, '#a0e7ff'));
        });
        screenShake = 5;
    } else {
        messageLog.textContent = "MANA 不足 (需 200)！";
    }
});

document.getElementById('skill-storm').addEventListener('click', () => {
    if (playerMoney >= 150) {
        playerMoney -= 150; updateUI(); screenShake = 20;
        enemies.forEach((e, i) => {
            setTimeout(() => {
                e.health -= 350;
                for(let j=0; j<15; j++) particles.push(new Particle(e.x, e.y, '#fff'));
            }, i * 100);
        });
    }
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor((e.clientX - rect.left)/tileSize);
    const row = Math.floor((e.clientY - rect.top)/tileSize);
    const tower = towers.find(t => t.col === col && t.row === row);
    if (tower) {
        if (selectedTile && selectedTile.tower && selectedTile.tower !== tower) {
            attemptFusion(selectedTile.tower, tower);
            selectedTile = null; buildMenu.style.display = 'none';
        } else { selectedTile = { col, row, tower }; }
    } else if (LEVELS[0].map[row] && LEVELS[0].map[row][col] === 0) {
        selectedTile = { col, row }; buildMenu.style.display = 'block';
        buildMenu.style.left = `${e.clientX}px`; buildMenu.style.top = `${e.clientY}px`;
    } else { buildMenu.style.display = 'none'; selectedTile = null; }
});

function attemptFusion(t1, t2) {
    const recipe = FUSION_RECIPES[`${t1.type}-${t2.type}`] || FUSION_RECIPES[`${t2.type}-${t1.type}`];
    if (recipe) {
        LEVELS[0].map[t1.row][t1.col] = 0;
        towers = towers.filter(t => t !== t1 && t !== t2);
        const nt = new Tower(t2.col, t2.row, recipe.name.toLowerCase(), recipe);
        LEVELS[0].map[t2.row][t2.col] = 2; towers.push(nt);
        for(let i=0; i<30; i++) particles.push(new Particle(t2.x, t2.y, recipe.color));
    }
}

document.querySelectorAll('.build-option').forEach(opt => {
    opt.addEventListener('click', () => {
        const type = opt.dataset.type;
        if (playerMoney >= 50) {
            const nt = new Tower(selectedTile.col, selectedTile.row, type, ELEMENT_TYPES[type]);
            towers.push(nt); LEVELS[0].map[selectedTile.row][selectedTile.col] = 2;
            playerMoney -= 50; updateUI(); buildMenu.style.display = 'none';
        }
    });
});

document.getElementById('startGameButton').addEventListener('click', () => {
    gameRunning = true; document.getElementById('startGameButton').style.display = 'none';
    startTimer(); requestAnimationFrame(loop);
});
document.getElementById('restartButton').addEventListener('click', () => location.reload());
updateUI();
