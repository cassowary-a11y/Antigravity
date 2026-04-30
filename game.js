const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreElement = document.getElementById('scoreValue');
const healthElement = document.getElementById('healthValue');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreElement = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// Set canvas size
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Game State
let isPlaying = false;
let score = 0;
let animationId;
let frames = 0;

// Input handling
const keys = {
    w: false, a: false, s: false, d: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
    Space: false
};

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = true;
    if (e.code === 'Space') keys.Space = true;
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
    if (e.code === 'Space') keys.Space = false;
});

// Utility
const random = (min, max) => Math.random() * (max - min) + min;

// Entities
let player;
let projectiles = [];
let enemies = [];
let particles = [];
let stars = [];
let powerups = []; // NEW

class Player {
    constructor() {
        this.width = 40;
        this.height = 40;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - this.height - 20;
        this.speed = 6;
        this.color = '#0ff';
        this.lives = 3;
        this.lastShot = 0;
        this.fireRate = 180; // slightly nerfed to balance spread shot
        
        // Powerup states
        this.spreadShotActive = false;
        this.spreadShotTimer = 0;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 15;
        // Make the ship glow differently if powerup is active
        ctx.shadowColor = this.spreadShotActive ? '#ff0' : this.color;
        
        ctx.beginPath();
        // Spaceship shape
        ctx.moveTo(this.x + this.width / 2, this.y); 
        ctx.lineTo(this.x + this.width, this.y + this.height); 
        ctx.lineTo(this.x + this.width / 2, this.y + this.height - 10); 
        ctx.lineTo(this.x, this.y + this.height); 
        ctx.closePath();
        
        ctx.fillStyle = '#050510';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.spreadShotActive ? '#ff0' : this.color;
        ctx.stroke();
        ctx.restore();
    }

    update() {
        // Movement
        if ((keys.w || keys.ArrowUp) && this.y > 0) this.y -= this.speed;
        if ((keys.s || keys.ArrowDown) && this.y + this.height < canvas.height) this.y += this.speed;
        if ((keys.a || keys.ArrowLeft) && this.x > 0) this.x -= this.speed;
        if ((keys.d || keys.ArrowRight) && this.x + this.width < canvas.width) this.x += this.speed;

        // Powerup timer
        if (this.spreadShotActive) {
            this.spreadShotTimer--;
            if (this.spreadShotTimer <= 0) {
                this.spreadShotActive = false;
            }
        }

        // Shooting
        const currentTime = Date.now();
        if (keys.Space && currentTime - this.lastShot > this.fireRate) {
            if (this.spreadShotActive) {
                // Shoot 3 bullets
                projectiles.push(new Projectile(this.x + this.width / 2, this.y, 0)); // Straight
                projectiles.push(new Projectile(this.x + this.width / 2, this.y, -3)); // Left angled
                projectiles.push(new Projectile(this.x + this.width / 2, this.y, 3)); // Right angled
            } else {
                projectiles.push(new Projectile(this.x + this.width / 2, this.y, 0));
            }
            this.lastShot = currentTime;
        }

        this.draw();
    }
}

class Projectile {
    constructor(x, y, vx = 0) {
        this.x = x;
        this.y = y;
        this.radius = 4;
        this.speed = 12;
        this.vx = vx;
        this.color = player.spreadShotActive ? '#fff' : '#ff0'; // visually distinct bullets for spreadshot
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.y -= this.speed;
        this.x += this.vx;
        this.draw();
    }
}

class Enemy {
    constructor(difficultyMultiplier) {
        // Roll for enemy type (Normal = 60%, Fast = 25%, Tank = 15%)
        const roll = Math.random();
        
        if (roll < 0.15) {
            this.type = 'tank';
            this.width = random(50, 70);
            this.speed = random(1.5, 2.5) * difficultyMultiplier;
            this.color = '#f55'; // Red/Orange
            this.maxHp = Math.floor(this.width / 10) + 2; // High HP
        } else if (roll < 0.40) {
            this.type = 'fast';
            this.width = random(20, 30);
            this.speed = random(5, 7) * difficultyMultiplier;
            this.color = '#0ff'; // Cyan
            this.maxHp = 1; // Dies in 1 hit
        } else {
            this.type = 'normal';
            this.width = random(30, 45);
            this.speed = random(2.5, 4.5) * difficultyMultiplier;
            this.color = `hsl(${random(280, 340)}, 100%, 60%)`; // Pink/purple
            this.maxHp = Math.floor(this.width / 20) + 1;
        }

        this.height = this.width;
        this.x = random(0, canvas.width - this.width);
        this.y = -this.height;
        this.hp = this.maxHp;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        
        ctx.beginPath();
        if (this.type === 'fast') {
            // Triangle pointing down
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.width, this.y);
            ctx.lineTo(this.x + this.width / 2, this.y + this.height);
        } else if (this.type === 'tank') {
            // Hexagon ish or bulky square
            ctx.rect(this.x, this.y, this.width, this.height);
        } else {
            // Diamond
            ctx.moveTo(this.x + this.width / 2, this.y);
            ctx.lineTo(this.x + this.width, this.y + this.height / 2);
            ctx.lineTo(this.x + this.width / 2, this.y + this.height);
            ctx.lineTo(this.x, this.y + this.height / 2);
        }
        ctx.closePath();

        ctx.fillStyle = '#050510';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = this.color;
        ctx.stroke();

        // Draw HP indicator for tanks
        if (this.hp > 1 && this.type === 'tank') {
            ctx.fillStyle = this.color;
            ctx.font = "12px Arial";
            ctx.fillText(this.hp, this.x + this.width/2 - 4, this.y + this.height/2 + 4);
        }

        ctx.restore();
    }

    update() {
        this.y += this.speed;
        this.draw();
    }
}

class PowerUp {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 12;
        this.speed = 2;
        
        // 50/50 chance for Health vs Spread Shot
        if (Math.random() > 0.5) {
            this.type = 'health';
            this.color = '#0f0';
        } else {
            this.type = 'spread';
            this.color = '#ff0';
        }
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        // A little pulsing effect could be done with radius, but strict render is fine
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#050510';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = this.color;
        ctx.stroke();

        // Inner icon
        ctx.fillStyle = this.color;
        ctx.font = "12px bold Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.type === 'health' ? 'H' : 'S', this.x, this.y);
        ctx.restore();
    }

    update() {
        this.y += this.speed;
        this.draw();
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.radius = random(1, 3);
        const velocityMultiplier = random(1, 4);
        const angle = random(0, Math.PI * 2);
        this.velocity = {
            x: Math.cos(angle) * velocityMultiplier,
            y: Math.sin(angle) * velocityMultiplier
        };
        this.color = color;
        this.alpha = 1;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.shadowBlur = 5;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.02;
        this.draw();
    }
}

class Star {
    constructor() {
        this.x = random(0, canvas.width);
        this.y = random(0, canvas.height);
        this.radius = random(0.5, 2);
        this.speed = this.radius * 0.5; // parallax effect
        this.alpha = random(0.3, 1);
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    update() {
        // Star speed increases slightly with game progress
        const speedMultiplier = 1 + (score / 10000);
        this.y += this.speed * speedMultiplier;
        if (this.y > canvas.height) {
            this.y = 0;
            this.x = random(0, canvas.width);
        }
        this.draw();
    }
}

// Helper: create explosion
function createExplosion(x, y, color, amount) {
    for (let i = 0; i < amount; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// AABB Collision bounds for objects
function checkCollision(rect1, rect2) {
    // For circular objects
    const r1 = rect1.radius ? { x: rect1.x - rect1.radius, y: rect1.y - rect1.radius, width: rect1.radius*2, height: rect1.radius*2 } : rect1;
    const r2 = rect2.radius ? { x: rect2.x - rect2.radius, y: rect2.y - rect2.radius, width: rect2.radius*2, height: rect2.radius*2 } : rect2;

    return (r1.x < r2.x + r2.width &&
            r1.x + r1.width > r2.x &&
            r1.y < r2.y + r2.height &&
            r1.y + r1.height > r2.y);
}

function init() {
    isPlaying = true;
    score = 0;
    frames = 0;
    scoreElement.innerText = score;
    
    player = new Player();
    healthElement.innerText = player.lives;
    
    projectiles = [];
    enemies = [];
    particles = [];
    stars = [];
    powerups = [];
    
    // Create initial stars
    for (let i = 0; i < 100; i++) {
        stars.push(new Star());
    }

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    animate();
}

function gameOver() {
    isPlaying = false;
    cancelAnimationFrame(animationId);
    finalScoreElement.innerText = score;
    gameOverScreen.classList.remove('hidden');
}

function animate() {
    if (!isPlaying) return;
    animationId = requestAnimationFrame(animate);

    // Clear canvas with a slightly transparent black for motion trails
    ctx.fillStyle = 'rgba(5, 5, 16, 0.3)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw stars
    stars.forEach(star => star.update());

    // Update Player
    player.update();

    // Spawn Enemies - dynamic difficulty (base 70 frames, faster as score goes up, caps at 20)
    let spawnRate = Math.floor(70 - (score / 200));
    spawnRate = Math.max(spawnRate, 20); // max difficulty cap
    
    if (frames % spawnRate === 0) {
        // Difficulty multiplier speeds up enemies slightly over time
        const difficultyMultiplier = 1 + (score / 5000);
        enemies.push(new Enemy(difficultyMultiplier));
    }

    // Update Particles
    particles.forEach((particle, index) => {
        if (particle.alpha <= 0) {
            particles.splice(index, 1);
        } else {
            particle.update();
        }
    });

    // Update Powerups
    powerups.forEach((powerup, index) => {
        powerup.update();
        
        // Check collision with player
        if (checkCollision(player, powerup)) {
            if (powerup.type === 'health') {
                player.lives += 1;
                healthElement.innerText = player.lives;
                createExplosion(powerup.x, powerup.y, '#0f0', 15);
            } else if (powerup.type === 'spread') {
                player.spreadShotActive = true;
                player.spreadShotTimer = 400; // frames to keep it active
                createExplosion(powerup.x, powerup.y, '#ff0', 15);
            }
            powerups.splice(index, 1);
        }
        // Remove if off screen
        else if (powerup.y > canvas.height) {
            powerups.splice(index, 1);
        }
    });

    // Update Projectiles
    projectiles.forEach((projectile, pIndex) => {
        projectile.update();
        
        // Remove if off screen
        if (projectile.y + projectile.radius < 0 || projectile.x < 0 || projectile.x > canvas.width) {
            projectiles.splice(pIndex, 1);
        }
    });

    // Update Enemies & handle collisions
    enemies.forEach((enemy, eIndex) => {
        enemy.update();

        // Remove if off screen
        if (enemy.y > canvas.height) {
            enemies.splice(eIndex, 1);
        }

        // Projectile hits Enemy
        projectiles.forEach((projectile, pIndex) => {
            if (checkCollision(projectile, enemy)) {
                
                // Only destroy projectile if it hasn't technically despawned from splice loops
                if (projectiles[pIndex]) {
                     projectiles.splice(pIndex, 1);
                }
                
                enemy.hp -= 1;
                createExplosion(projectile.x, projectile.y, projectile.color, 5);

                if (enemy.hp <= 0) {
                    // Score points based on type
                    let points = 100;
                    if (enemy.type === 'fast') points = 150;
                    if (enemy.type === 'tank') points = 250;
                    
                    score += points;
                    scoreElement.innerText = score;
                    createExplosion(enemy.x + enemy.width/2, enemy.y + enemy.height/2, enemy.color, 25);
                    
                    // 5% chance to drop Powerup
                    if (Math.random() < 0.05) {
                        powerups.push(new PowerUp(enemy.x + enemy.width/2, enemy.y + enemy.height/2));
                    }
                    
                    enemies.splice(eIndex, 1);
                }
            }
        });

        // Enemy hits Player
        if (checkCollision(enemy, player)) {
            // Ensure we only process this if the enemy hasn't already been spliced out by a bullet
            if (enemies[eIndex]) {
                enemies.splice(eIndex, 1);
                player.lives -= 1;
                healthElement.innerText = player.lives;
                createExplosion(player.x + player.width/2, player.y + player.height/2, '#f00', 30);
                
                if (player.lives <= 0) {
                    gameOver();
                }
            }
        }
    });

    frames++;
}

startBtn.addEventListener('click', init);
restartBtn.addEventListener('click', init);

// Initial draw to show background before starting
ctx.fillStyle = '#050510';
ctx.fillRect(0, 0, canvas.width, canvas.height);
