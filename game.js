// Game canvas and context
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const gameOverElement = document.getElementById('gameOver');

// Load tank image
const tankImage = new Image();
tankImage.src = 'image/tank.png';

// Load rocket images
const normalRocketImage = new Image();
normalRocketImage.src = 'image/normal.png';

const bigRocketImage = new Image();
bigRocketImage.src = 'image/big.png';

// Game state
let gameRunning = true;
let score = 0;
let keys = {};
let lastShotTime = 0;
let lastPowerUpTime = 0;

// Weapon types
const WEAPON_TYPES = {
    BULLET: 'bullet',
    NORMAL: 'normal',
    BIG: 'big'
};

// Power-up types
const POWER_UP_TYPES = {
    ROCKET_NORMAL: 'rocket_normal',
    ROCKET_BIG: 'rocket_big',
    SHIELD: 'shield',
    MEDIKIT: 'medikit'
};

// Game objects
const tank = {
    x: canvas.width / 2 - 50,
    y: canvas.height - 120,
    width: 100,
    height: 80,
    speed: 5,
    color: '#00ff00',
    currentWeapon: WEAPON_TYPES.BULLET,
    health: 10,
    maxHealth: 10,
    shield: 0,
    maxShield: 10
};

const missiles = [];
const aliens = [];
const alienMissiles = [];
const powerUps = [];
const fireParticles = [];
let boss = null;
let bossLevel = 0; // Track boss appearances for difficulty scaling
let difficultyMultiplier = 1.0;

// Game settings
const MISSILE_SPEED = 7;
const ALIEN_MISSILE_SPEED = 3;
const ALIEN_SPEED = 2;
const ALIEN_SPAWN_RATE = 0.02;
const ALIEN_SHOOT_RATE = 0.005;
const SHOT_COOLDOWN = 200; // milliseconds between shots
const POWER_UP_INTERVAL = 8000; // 8 seconds for more variety
const POWER_UP_FALL_SPEED = 2;
const BOSS_SPAWN_SCORE = 200; // Boss spawns every 200 points

// Event listeners
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') {
        e.preventDefault();
    }
    if (e.code === 'KeyR' && !gameRunning) {
        restartGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Mobile touch controls
let touchControls = {
    left: false,
    right: false,
    shoot: false
};

function initMobileControls() {
    const leftControl = document.getElementById('leftControl');
    const rightControl = document.getElementById('rightControl');
    const shootControl = document.getElementById('shootControl');
    
    // Left control
    leftControl.addEventListener('touchstart', function(e) {
        e.preventDefault();
        touchControls.left = true;
        this.classList.add('control-pressed');
    });
    
    leftControl.addEventListener('touchend', function(e) {
        e.preventDefault();
        touchControls.left = false;
        this.classList.remove('control-pressed');
    });
    
    // Right control
    rightControl.addEventListener('touchstart', function(e) {
        e.preventDefault();
        touchControls.right = true;
        this.classList.add('control-pressed');
    });
    
    rightControl.addEventListener('touchend', function(e) {
        e.preventDefault();
        touchControls.right = false;
        this.classList.remove('control-pressed');
    });
    
    // Shoot control
    shootControl.addEventListener('touchstart', function(e) {
        e.preventDefault();
        touchControls.shoot = true;
        this.classList.add('control-pressed');
    });
    
    shootControl.addEventListener('touchend', function(e) {
        e.preventDefault();
        touchControls.shoot = false;
        this.classList.remove('control-pressed');
    });
    
    // Prevent scrolling on touch
    document.addEventListener('touchmove', function(e) {
        if (gameRunning) {
            e.preventDefault();
        }
    }, { passive: false });
}

// Game variables
let gameSettings = {
    soundEnabled: true,
    mobileControlsEnabled: false,
    showFPS: false
};

// Game state
let gameState = 'menu'; // 'menu', 'playing', 'gameOver'
let bestScore = 0;
let fps = 0;
let lastFPSUpdate = 0;
let frameCount = 0;

// Load best score from localStorage
function loadBestScore() {
    const saved = localStorage.getItem('spaceDefenderBestScore');
    bestScore = saved ? parseInt(saved) : 0;
    updateBestScoreDisplay();
}

// Save best score to localStorage
function saveBestScore() {
    localStorage.setItem('spaceDefenderBestScore', bestScore.toString());
}

// Update best score display
function updateBestScoreDisplay() {
    document.getElementById('bestScore').textContent = `Best: ${bestScore}`;
    document.getElementById('menuBestScore').textContent = bestScore;
}

// Mobile detection
function isMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
           window.innerWidth <= 768;
}

// Auto-detect mobile and set controls
function autoDetectMobile() {
    if (isMobile()) {
        gameSettings.mobileControlsEnabled = true;
        document.getElementById('mobileToggle').classList.add('active');
        showMobileControls();
    }
}

// Show/hide mobile controls
function showMobileControls() {
    const mobileControls = document.getElementById('mobileControls');
    mobileControls.style.display = gameSettings.mobileControlsEnabled ? 'block' : 'none';
}

// Resize canvas for mobile
function resizeCanvas() {
    if (isMobile()) {
        const container = document.getElementById('gameContainer');
        const rect = container.getBoundingClientRect();
        canvas.style.width = '100vw';
        canvas.style.height = '60vh';
    }
}

// Initialize settings menu
function initSettingsMenu() {
    loadBestScore();
    autoDetectMobile();
    
    // Toggle switches
    document.getElementById('soundToggle').addEventListener('click', function() {
        gameSettings.soundEnabled = !gameSettings.soundEnabled;
        this.classList.toggle('active');
    });
    
    document.getElementById('mobileToggle').addEventListener('click', function() {
        gameSettings.mobileControlsEnabled = !gameSettings.mobileControlsEnabled;
        this.classList.toggle('active');
        showMobileControls();
    });
    
    document.getElementById('fpsToggle').addEventListener('click', function() {
        gameSettings.showFPS = !gameSettings.showFPS;
        this.classList.toggle('active');
    });
    
    // Buttons
    document.getElementById('startGameBtn').addEventListener('click', startGame);
    document.getElementById('resetScoreBtn').addEventListener('click', function() {
        if (confirm('Reset best score to 0?')) {
            bestScore = 0;
            saveBestScore();
            updateBestScoreDisplay();
        }
    });
    
    // Game over screen click
    document.getElementById('gameOver').addEventListener('click', function() {
        if (gameState === 'gameOver') {
            restartGame();
        }
    });
}

// Start game
function startGame() {
    document.getElementById('settingsMenu').style.display = 'none';
    gameState = 'playing';
    gameRunning = true;
    resizeCanvas();
    showMobileControls();
    initGame();
}

// Show menu
function showMenu() {
    gameState = 'menu';
    gameRunning = false;
    document.getElementById('settingsMenu').style.display = 'block';
    document.getElementById('gameOver').style.display = 'none';
    updateBestScoreDisplay();
}

// Game over
function gameOver() {
    gameState = 'menu';
    gameRunning = false;
    
    // Update best score
    if (score > bestScore) {
        bestScore = score;
        saveBestScore();
        updateBestScoreDisplay();
    }
    
    // Show settings menu for new game
    document.getElementById('settingsMenu').style.display = 'block';
    document.getElementById('gameOver').style.display = 'none';
    updateBestScoreDisplay();
}

// Restart game
function restartGame() {
    document.getElementById('gameOver').style.display = 'none';
    startGame();
}

// Game initialization - completely reset everything for new game
function initGame() {
    // Reset score
    score = 0;
    document.getElementById('score').textContent = `Score: ${score}`;
    
    // Reset tank to full health and starting position
    tank.x = canvas.width / 2 - 50;
    tank.y = canvas.height - 100;
    tank.currentWeapon = WEAPON_TYPES.BULLET; // Start with bullet weapon
    tank.health = tank.maxHealth; // Full health
    tank.shield = 0; // No shield at start
    
    // Reset difficulty progression
    bossLevel = 0;
    difficultyMultiplier = 1.0;
    
    // Clear ALL game objects - start completely fresh
    missiles.length = 0;        // Clear player missiles
    aliens.length = 0;          // Clear all aliens/enemies
    alienMissiles.length = 0;   // Clear enemy missiles
    powerUps.length = 0;        // Clear power-ups
    fireParticles.length = 0;   // Clear visual effects
    boss = null;                // Remove boss
    
    // Reset all timers
    lastPowerUpTime = Date.now();
    lastShotTime = 0;
    lastFPSUpdate = Date.now();
    frameCount = 0;
}

// Tank functions
function updateTank() {
    if (keys['ArrowLeft'] || keys['KeyA'] || touchControls.left) {
        tank.x -= tank.speed;
    }
    if (keys['ArrowRight'] || keys['KeyD'] || touchControls.right) {
        tank.x += tank.speed;
    }
    
    // Keep tank within bounds
    tank.x = Math.max(0, Math.min(canvas.width - tank.width, tank.x));
    
    // Continuous shooting while space is held
    if (keys['Space'] || touchControls.shoot) {
        shootMissile();
    }
}

function drawTank() {
    // Draw tank image if loaded, otherwise fall back to rectangles
    if (tankImage.complete && tankImage.naturalHeight !== 0) {
        ctx.drawImage(tankImage, tank.x, tank.y, tank.width, tank.height);
    } else {
        // Fallback to rectangle drawing
        ctx.fillStyle = tank.color;
        ctx.fillRect(tank.x, tank.y, tank.width, tank.height);
        
        // Tank cannon
        ctx.fillStyle = '#008800';
        ctx.fillRect(tank.x + tank.width/2 - 3, tank.y - 15, 6, 20);
        
        // Tank tracks
        ctx.fillStyle = '#004400';
        ctx.fillRect(tank.x - 5, tank.y + tank.height - 5, tank.width + 10, 8);
    }
    
    // Draw shield circle if active
    if (tank.shield > 0) {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(tank.x + tank.width/2, tank.y + tank.height/2, tank.width/2 + 15, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    
    // Display current weapon type
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.fillText(`Weapon: ${tank.currentWeapon.toUpperCase()}`, 10, 30);
    
    // Display health and shield
    ctx.fillStyle = '#ff0000';
    ctx.fillText(`Health: ${tank.health}`, 10, 55);
    if (tank.shield > 0) {
        ctx.fillStyle = '#00ffff';
        ctx.fillText(`Shield: ${tank.shield}`, 10, 80);
    }
}

// Missile functions
function shootMissile() {
    if (!gameRunning) return;
    
    const currentTime = Date.now();
    if (currentTime - lastShotTime < SHOT_COOLDOWN) return;
    
    let missile;
    
    if (tank.currentWeapon === WEAPON_TYPES.BULLET) {
        // Bullet is smaller and faster
        missile = {
            x: tank.x + tank.width/2 - 2,
            y: tank.y - 10,
            width: 4,
            height: 12,
            speed: MISSILE_SPEED + 2,
            type: tank.currentWeapon,
            createdTime: currentTime
        };
    } else {
        // Rockets are larger
        missile = {
            x: tank.x + tank.width/2 - 8,
            y: tank.y - 15,
            width: 16,
            height: 32,
            speed: MISSILE_SPEED,
            type: tank.currentWeapon,
            createdTime: currentTime
        };
    }
    
    missiles.push(missile);
    lastShotTime = currentTime;
}

function updateMissiles() {
    const currentTime = Date.now();
    
    for (let i = missiles.length - 1; i >= 0; i--) {
        const missile = missiles[i];
        
        // Remove missiles that have been alive for more than 3 seconds
        if (currentTime - missile.createdTime > 3000) {
            missiles.splice(i, 1);
            continue;
        }
        
        // All weapons move straight up
        missile.y -= missile.speed;
        
        // Remove missiles that go off screen
        if (missile.y < -100 || missile.x < -100 || missile.x > canvas.width + 100) {
            missiles.splice(i, 1);
        }
    }
}

function drawMissiles() {
    missiles.forEach(missile => {
        if (missile.type === WEAPON_TYPES.BULLET) {
            // Draw simple bullet
            ctx.fillStyle = '#ffff00';
            ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
        } else {
            // Add fire particles below rockets only
            for (let i = 0; i < 3; i++) {
                fireParticles.push(createFireParticle(missile.x + missile.width/2, missile.y + missile.height));
            }
            
            let image;
            switch (missile.type) {
                case WEAPON_TYPES.NORMAL:
                    image = normalRocketImage;
                    break;
                case WEAPON_TYPES.BIG:
                    image = bigRocketImage;
                    break;
            }
            
            // Draw rocket image if loaded, otherwise fall back to rectangle
            if (image && image.complete && image.naturalHeight !== 0) {
                ctx.drawImage(image, missile.x - 8, missile.y, missile.width + 16, missile.height + 16);
            } else {
                // Fallback to rectangle drawing
                ctx.fillStyle = missile.type === WEAPON_TYPES.BIG ? '#ff8800' : '#ffff00';
                ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
            }
        }
    });
}

// Fire particle system
function createFireParticle(x, y) {
    return {
        x: x + (Math.random() - 0.5) * 8,
        y: y,
        vx: (Math.random() - 0.5) * 2,
        vy: Math.random() * 3 + 2,
        life: 1.0,
        decay: Math.random() * 0.05 + 0.02,
        size: Math.random() * 3 + 2
    };
}

function updateFireParticles() {
    for (let i = fireParticles.length - 1; i >= 0; i--) {
        const particle = fireParticles[i];
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.life -= particle.decay;
        
        if (particle.life <= 0) {
            fireParticles.splice(i, 1);
        }
    }
}

function drawFireParticles() {
    fireParticles.forEach(particle => {
        const alpha = particle.life;
        const red = Math.floor(255 * alpha);
        const green = Math.floor(100 * alpha);
        
        ctx.fillStyle = `rgba(${red}, ${green}, 0, ${alpha})`;
        ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    });
}

// Power-up functions
function spawnPowerUp() {
    const currentTime = Date.now();
    if (currentTime - lastPowerUpTime < POWER_UP_INTERVAL) return;
    
    const powerUpTypes = [
        POWER_UP_TYPES.ROCKET_NORMAL,
        POWER_UP_TYPES.ROCKET_BIG,
        POWER_UP_TYPES.SHIELD,
        POWER_UP_TYPES.MEDIKIT
    ];
    const randomType = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
    
    let color, text;
    switch (randomType) {
        case POWER_UP_TYPES.ROCKET_NORMAL:
            color = '#ffff00';
            text = 'NORMAL';
            break;
        case POWER_UP_TYPES.ROCKET_BIG:
            color = '#ff8800';
            text = 'BIG';
            break;
        case POWER_UP_TYPES.SHIELD:
            color = '#00ffff';
            text = 'SHIELD';
            break;
        case POWER_UP_TYPES.MEDIKIT:
            color = '#ff0088';
            text = 'HEAL';
            break;
    }
    
    powerUps.push({
        x: Math.random() * (canvas.width - 40),
        y: -40,
        width: 40,
        height: 40,
        speed: POWER_UP_FALL_SPEED,
        type: randomType,
        color: color,
        text: text
    });
    
    lastPowerUpTime = currentTime;
}

function updatePowerUps() {
    for (let i = powerUps.length - 1; i >= 0; i--) {
        powerUps[i].y += powerUps[i].speed;
        
        // Remove power-ups that go off screen
        if (powerUps[i].y > canvas.height) {
            powerUps.splice(i, 1);
        }
    }
}

function drawPowerUps() {
    powerUps.forEach(powerUp => {
        // Draw power-up
        ctx.fillStyle = powerUp.color;
        ctx.fillRect(powerUp.x, powerUp.y, powerUp.width, powerUp.height);
        
        // Draw border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(powerUp.x, powerUp.y, powerUp.width, powerUp.height);
        
        // Draw text
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(powerUp.text, powerUp.x + powerUp.width/2, powerUp.y + powerUp.height/2 + 3);
        ctx.textAlign = 'left';
    });
}

// Boss functions
function spawnBoss() {
    if (boss !== null) return; // Only one boss at a time
    
    bossLevel++; // Increase boss level each time
    difficultyMultiplier = 1.0 + (bossLevel - 1) * 0.3; // 30% increase per boss level
    
    boss = {
        x: canvas.width / 2 - 75,
        y: 50,
        width: 150,
        height: 100,
        speed: ALIEN_SPEED * 2 * difficultyMultiplier, // Speed increases with difficulty
        direction: 1,
        health: Math.floor(50 * difficultyMultiplier), // Health scales with difficulty
        maxHealth: Math.floor(50 * difficultyMultiplier),
        shield: Math.floor(100 * difficultyMultiplier), // Shield scales with difficulty
        maxShield: Math.floor(100 * difficultyMultiplier),
        lastShot: 0,
        color: '#ff0000',
        level: bossLevel
    };
    
    // Spawn boss army - more enemies with each boss level
    spawnBossArmy();
}

function spawnBossArmy() {
    const armySize = 3 + (bossLevel * 2); // Start with 3, add 2 per level
    
    for (let i = 0; i < armySize; i++) {
        setTimeout(() => {
            if (boss) { // Only spawn if boss is still alive
                aliens.push({
                    x: Math.random() * (canvas.width - 40),
                    y: -40 - (i * 30), // Stagger spawn positions
                    width: 40,
                    height: 30,
                    speed: ALIEN_SPEED * difficultyMultiplier,
                    direction: Math.random() < 0.5 ? -1 : 1,
                    color: `hsl(${Math.random() * 60 + 300}, 70%, 50%)`,
                    health: Math.ceil(2 * difficultyMultiplier), // Army health scales
                    maxHealth: Math.ceil(2 * difficultyMultiplier),
                    isBossArmy: true // Mark as boss army member
                });
            }
        }, i * 200); // Spawn army members over time
    }
}

function updateBoss() {
    if (!boss) return;
    
    // Move boss side to side at scaled speed
    boss.x += boss.direction * boss.speed;
    
    // Bounce off walls
    if (boss.x <= 0 || boss.x >= canvas.width - boss.width) {
        boss.direction *= -1;
    }
    
    const currentTime = Date.now();
    
    // Simple shooting system - 3 bullets every 3 seconds
    if (currentTime - boss.lastShot > 3000) {
        for (let i = 0; i < 3; i++) {
            alienMissiles.push({
                x: boss.x + (boss.width / 4) * (i + 1) - 2,
                y: boss.y + boss.height,
                width: 4,
                height: 8,
                speed: ALIEN_MISSILE_SPEED,
                isBossMissile: true
            });
        }
        boss.lastShot = currentTime;
    }
}

function drawBoss() {
    if (!boss) return;
    
    // Draw boss body with level indicator
    ctx.fillStyle = boss.color;
    ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
    
    // Draw boss details
    ctx.fillStyle = '#ffff00';
    ctx.fillRect(boss.x + 20, boss.y + 20, 30, 20);
    ctx.fillRect(boss.x + boss.width - 50, boss.y + 20, 30, 20);
    
    // Draw boss cannon
    ctx.fillStyle = '#880000';
    ctx.fillRect(boss.x + boss.width/2 - 10, boss.y + boss.height - 10, 20, 15);
    
    // Draw shield bar (above health bar)
    if (boss.shield > 0) {
        const shieldBarWidth = boss.width;
        const shieldBarHeight = 6;
        const shieldPercentage = boss.shield / boss.maxShield;
        
        // Shield bar background
        ctx.fillStyle = '#333333';
        ctx.fillRect(boss.x, boss.y - 25, shieldBarWidth, shieldBarHeight);
        
        // Shield bar fill
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(boss.x, boss.y - 25, shieldBarWidth * shieldPercentage, shieldBarHeight);
        
        // Shield bar border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(boss.x, boss.y - 25, shieldBarWidth, shieldBarHeight);
        
        // Shield label
        ctx.fillStyle = '#00ffff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`Shield: ${boss.shield}`, boss.x, boss.y - 28);
    }
    
    // Draw health bar
    const healthBarWidth = boss.width;
    const healthBarHeight = 8;
    const healthPercentage = boss.health / boss.maxHealth;
    
    // Health bar background
    ctx.fillStyle = '#333333';
    ctx.fillRect(boss.x, boss.y - 15, healthBarWidth, healthBarHeight);
    
    // Health bar fill
    ctx.fillStyle = healthPercentage > 0.5 ? '#00ff00' : healthPercentage > 0.25 ? '#ffff00' : '#ff0000';
    ctx.fillRect(boss.x, boss.y - 15, healthBarWidth * healthPercentage, healthBarHeight);
    
    // Health bar border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(boss.x, boss.y - 15, healthBarWidth, healthBarHeight);
    
    // Health label
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`Health: ${boss.health}`, boss.x, boss.y - 18);
    
    // Boss level label
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`BOSS LV.${boss.level}`, boss.x + boss.width/2, boss.y - 35);
    ctx.textAlign = 'left';
    
    // Difficulty indicator
    ctx.fillStyle = '#ffff00';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`Difficulty: ${difficultyMultiplier.toFixed(1)}x`, boss.x + boss.width/2, boss.y - 50);
    ctx.textAlign = 'left';
}

// Alien functions
function spawnAlien() {
    if (Math.random() < ALIEN_SPAWN_RATE) {
        aliens.push({
            x: Math.random() * (canvas.width - 40),
            y: -40,
            width: 40,
            height: 30,
            speed: ALIEN_SPEED + Math.random() * 2,
            direction: Math.random() < 0.5 ? -1 : 1,
            color: `hsl(${Math.random() * 60 + 300}, 70%, 50%)`,
            health: 2, // Normal aliens now have 2 health (for bullets)
            maxHealth: 2
        });
    }
    
    // Spawn boss when score reaches certain thresholds
    if (score > 0 && score % BOSS_SPAWN_SCORE === 0 && boss === null) {
        spawnBoss();
    }
}

function updateAliens() {
    for (let i = aliens.length - 1; i >= 0; i--) {
        const alien = aliens[i];
        
        // Move alien down and side to side
        alien.y += alien.speed * 0.5;
        alien.x += alien.direction * alien.speed * 0.3;
        
        // Bounce off walls
        if (alien.x <= 0 || alien.x >= canvas.width - alien.width) {
            alien.direction *= -1;
        }
        
        // Alien shooting
        if (Math.random() < ALIEN_SHOOT_RATE) {
            alienMissiles.push({
                x: alien.x + alien.width/2 - 2,
                y: alien.y + alien.height,
                width: 4,
                height: 8,
                speed: ALIEN_MISSILE_SPEED,
                vx: (Math.random() - 0.5) * 2 // Spread pattern
            });
        }
        
        // Remove aliens that go off screen
        if (alien.y > canvas.height) {
            aliens.splice(i, 1);
        }
    }
}

function drawAliens() {
    aliens.forEach(alien => {
        // Alien body with army indicator
        ctx.fillStyle = alien.isBossArmy ? '#ff6600' : alien.color; // Army members are orange-tinted
        ctx.fillRect(alien.x, alien.y, alien.width, alien.height);
        
        // Alien details
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(alien.x + 5, alien.y + 5, 8, 8);
        ctx.fillRect(alien.x + alien.width - 13, alien.y + 5, 8, 8);
        
        // Alien antenna
        ctx.strokeStyle = alien.isBossArmy ? '#ff6600' : alien.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(alien.x + alien.width/2, alien.y);
        ctx.lineTo(alien.x + alien.width/2, alien.y - 10);
        ctx.stroke();
        
        // Health indicator for damaged aliens
        if (alien.health < alien.maxHealth) {
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(alien.x, alien.y - 5, alien.width * (alien.health / alien.maxHealth), 3);
        }
        
        // Army member indicator
        if (alien.isBossArmy) {
            ctx.fillStyle = '#ffff00';
            ctx.font = '8px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('ARMY', alien.x + alien.width/2, alien.y - 8);
            ctx.textAlign = 'left';
        }
    });
}

// Alien missile functions
function updateAlienMissiles() {
    for (let i = alienMissiles.length - 1; i >= 0; i--) {
        const missile = alienMissiles[i];
        
        // All missiles move straight down - no homing behavior
        missile.y += missile.speed;
        
        // Handle spread pattern (horizontal movement) for regular alien missiles only
        if (missile.vx !== undefined && !missile.isBossMissile) {
            missile.x += missile.vx;
        }
        
        // Remove missiles that go off screen
        if (missile.y > canvas.height || missile.x < -50 || missile.x > canvas.width + 50) {
            alienMissiles.splice(i, 1);
        }
    }
}

function drawAlienMissiles() {
    alienMissiles.forEach(missile => {
        if (missile.isBossMissile) {
            // Draw boss missiles with special effect
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
            
            // Add intensity glow for boss missiles
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 3;
            ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
            ctx.shadowBlur = 0;
        } else {
            // Draw normal alien missile
            ctx.fillStyle = '#ff4444';
            ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
        }
    });
}

// Collision detection
function checkCollisions() {
    // Tank missiles vs aliens
    for (let i = missiles.length - 1; i >= 0; i--) {
        const missile = missiles[i];
        let missileUsed = false;
        
        // Check collision with boss first
        if (boss && isColliding(missile, boss)) {
            let damage = 1;
            if (missile.type === WEAPON_TYPES.NORMAL) damage = 2;
            if (missile.type === WEAPON_TYPES.BIG) damage = 5;
            
            boss.health -= damage;
            missiles.splice(i, 1);
            missileUsed = true;
            
            if (boss.health <= 0) {
                score += 100; // Big bonus for defeating boss
                boss = null;
                scoreElement.textContent = `Score: ${score}`;
            }
            continue;
        }
        
        if (missileUsed) continue;
        
        // Check collision with normal aliens
        let hitAliens = [];
        
        for (let j = aliens.length - 1; j >= 0; j--) {
            if (isColliding(missile, aliens[j])) {
                const alien = aliens[j];
                
                // Apply damage based on weapon type
                if (missile.type === WEAPON_TYPES.BULLET) {
                    alien.health -= 1; // Bullets do 1 damage
                } else if (missile.type === WEAPON_TYPES.NORMAL) {
                    alien.health -= 2; // Normal rockets do 2 damage (kills in 1 hit)
                } else if (missile.type === WEAPON_TYPES.BIG) {
                    alien.health -= 2; // Big rockets do 2 damage
                }
                
                // Remove alien if health reaches 0
                if (alien.health <= 0) {
                    hitAliens.push(j);
                    
                    // Big rocket explosion effect - damage nearby aliens
                    if (missile.type === WEAPON_TYPES.BIG) {
                        for (let k = aliens.length - 1; k >= 0; k--) {
                            if (k !== j && hitAliens.length < 2) {
                                const distance = Math.sqrt(
                                    Math.pow(aliens[k].x - alien.x, 2) + 
                                    Math.pow(aliens[k].y - alien.y, 2)
                                );
                                if (distance < 80) { // Explosion range
                                    aliens[k].health -= 2; // Explosion damage
                                    if (aliens[k].health <= 0) {
                                        hitAliens.push(k);
                                    }
                                }
                            }
                        }
                    }
                }
                break; // Missile hits only one alien directly
            }
        }
        
        if (hitAliens.length > 0) {
            // Remove destroyed aliens (sort indices to remove from highest to lowest)
            hitAliens.sort((a, b) => b - a);
            hitAliens.forEach(index => {
                aliens.splice(index, 1);
                score += 10;
            });
            
            missiles.splice(i, 1);
            scoreElement.textContent = `Score: ${score}`;
        }
    }
    
    // Tank vs power-ups
    for (let i = powerUps.length - 1; i >= 0; i--) {
        if (isColliding(tank, powerUps[i])) {
            const powerUp = powerUps[i];
            
            switch (powerUp.type) {
                case POWER_UP_TYPES.ROCKET_NORMAL:
                    tank.currentWeapon = WEAPON_TYPES.NORMAL;
                    break;
                case POWER_UP_TYPES.ROCKET_BIG:
                    tank.currentWeapon = WEAPON_TYPES.BIG;
                    break;
                case POWER_UP_TYPES.SHIELD:
                    tank.shield = Math.min(tank.maxShield, tank.shield + 10);
                    break;
                case POWER_UP_TYPES.MEDIKIT:
                    tank.health = Math.min(tank.maxHealth, tank.health + 3);
                    break;
            }
            
            powerUps.splice(i, 1);
        }
    }
    
    // Alien missiles vs tank
    for (let i = alienMissiles.length - 1; i >= 0; i--) {
        if (isColliding(alienMissiles[i], tank)) {
            takeDamage();
            alienMissiles.splice(i, 1);
            break;
        }
    }
    
    // Aliens vs tank
    for (let i = aliens.length - 1; i >= 0; i--) {
        if (isColliding(aliens[i], tank)) {
            takeDamage();
            aliens.splice(i, 1);
            break;
        }
    }
}

function takeDamage() {
    if (tank.shield > 0) {
        tank.shield--;
    } else {
        tank.health--;
        if (tank.health <= 0) {
            gameOver();
        }
    }
}

function isColliding(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Background stars
const stars = [];
for (let i = 0; i < 100; i++) {
    stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2,
        speed: Math.random() * 0.5 + 0.1
    });
}

function updateStars() {
    stars.forEach(star => {
        star.y += star.speed;
        if (star.y > canvas.height) {
            star.y = 0;
            star.x = Math.random() * canvas.width;
        }
    });
}

function drawStars() {
    ctx.fillStyle = '#ffffff';
    stars.forEach(star => {
        ctx.fillRect(star.x, star.y, star.size, star.size);
    });
}

// FPS counter
function updateFPS() {
    frameCount++;
    const now = Date.now();
    if (now - lastFPSUpdate >= 1000) {
        fps = Math.round((frameCount * 1000) / (now - lastFPSUpdate));
        frameCount = 0;
        lastFPSUpdate = now;
    }
}

// Draw FPS
function drawFPS() {
    if (gameSettings.showFPS) {
        ctx.fillStyle = '#ffff00';
        ctx.font = '16px Arial';
        ctx.fillText(`FPS: ${fps}`, canvas.width - 80, 25);
    }
}

// Main game loop
function gameLoop() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw background stars
    drawStars();
    updateStars();
    
    if (gameRunning) {
        // Update game objects
        updateTank();
        updateMissiles();
        updateAliens();
        updateBoss();
        updateAlienMissiles();
        updatePowerUps();
        updateFireParticles();
        spawnAlien();
        spawnPowerUp();
        checkCollisions();
    }
    
    // Draw fire particles first (behind everything)
    drawFireParticles();
    
    // Draw game objects
    drawTank();
    drawMissiles();
    drawAliens();
    drawBoss();
    drawAlienMissiles();
    drawPowerUps();
    
    // Draw FPS
    drawFPS();
    
    requestAnimationFrame(gameLoop);
}

// Start the game
initMobileControls();
initSettingsMenu();
gameLoop();
