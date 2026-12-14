import BaseCombatScene from './BaseCombatScene.js';

export default class TrainingScene extends BaseCombatScene {
    constructor() {
        super('TrainingScene');
    }

    preload() {
        if (!this.textures.exists('bg')) {
            this.load.image('bg', 'assets/bg.png');
        }
        this.preloadPlayerAssets();
        this.preloadEnemyAssets();
    }

    create() {
        this.bg = this.add.image(0, 0, 'bg')
            .setOrigin(0, 0)
            .setDisplaySize(this.scale.width, this.scale.height)
            .setScrollFactor(0);

        // === PLATFORMS ===
        this.platforms = this.physics.add.staticGroup();
        const floorHeight = 4;
        const floorY = this.scale.height - floorHeight / 2;
        this.floorTop = floorY - floorHeight / 2;
        this.createNeonPlatform(512, floorY, 1024, floorHeight);
        this.physics.world.setBounds(0, 0, this.scale.width, this.floorTop);

        // Ceiling (full width across top)
        const ceilingHeight = 16;
        this.ceilingBottom = ceilingHeight;
        this.createNeonPlatform(512, ceilingHeight / 2, 1024, ceilingHeight);

        // Vertical Walls (flush from ceiling bottom down to floor)
        const wallHeight = this.scale.height - ceilingHeight;
        const wallCenterY = ceilingHeight + wallHeight / 2;
        this.createNeonPlatform(20, wallCenterY, 40, wallHeight);
        this.createNeonPlatform(1004, wallCenterY, 40, wallHeight);

        // Pillars and Small Platforms
        this.createNeonPlatform(300, 550, 150, 16);
        this.createNeonPlatform(724, 480, 150, 16);
        this.createNeonPlatform(512, 250, 60, 200);

        this.add.text(this.scale.width - 16, 22, 'SALA DE TREINAMENTO', {
            fontSize: '18px',
            fill: '#00ffff',
            fontStyle: 'bold'
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(20);

        // === ANIMATIONS & COMBAT SYSTEM ===
        this.createPlayerAnimations();
        this.initCombatSystem();

        // === PLAYER ===
        this.setupPlayer(100, 300, this.platforms);
        this.setupPlayerHpHud(this.scale.width - 176, 64, this.scale.width - 16, 46, 1);

        // === ENEMIES (Mummy + Peeping Eye + Arachne on ceiling) ===
        this.pendingWaveSpawns = 0;
        this.waveTimers = [];

        this.spawnMummy(760, this.floorTop, 120, 900);
        this.spawnPeepingEye(640, 230, 170, 860, {
            bounds: {
                minX: 70,
                maxX: this.scale.width - 70,
                minY: 85,
                maxY: this.floorTop - 110
            }
        });
        this.spawnArachne(
            512,
            this.ceilingBottom,
            {
                minX: 40,
                maxX: 984,
                minY: this.ceilingBottom,
                maxY: this.floorTop,
                walls: {
                    ceiling: true,
                    leftWall: true,
                    rightWall: true,
                    floor: true
                }
            },
            { surface: 'ceiling', crawlDir: -1 }
        );
    }

    createNeonPlatform(x, y, w, h) {
        const key = `neonPlat_${x}_${y}_${w}_${h}`;
        if (!this.textures.exists(key)) {
            const gfx = this.make.graphics({ add: false });
            if (h <= 4) {
                gfx.fillStyle(0x00ffff, 1);
                gfx.fillRect(0, 0, w, Math.max(1, h - 1));
                if (h > 1) {
                    gfx.fillStyle(0xff00ff, 0.6);
                    gfx.fillRect(0, h - 1, w, 1);
                }
            } else {
                gfx.fillStyle(0x0a0a2e, 1);
                gfx.fillRect(0, 0, w, h);
                gfx.fillStyle(0x00ffff, 1);
                gfx.fillRect(0, 0, w, 3);
                gfx.fillStyle(0xff00ff, 0.6);
                gfx.fillRect(0, h - 2, w, 2);
            }
            gfx.generateTexture(key, w, h);
            gfx.destroy();
        }
        this.platforms.create(x, y, key);
    }

    onEnemyDied() {
        this.checkWaveRespawn();
    }

    checkWaveRespawn() {
        if (this.pendingWaveSpawns > 0 || !this.enemies || this.enemies.length === 0) return;

        const anyAlive = this.enemies.some((e) => e.state !== 'dead');
        if (anyAlive) return;

        // All enemies defeated: respawn them one by one, 3 seconds apart
        const waveList = [...this.enemies];
        this.pendingWaveSpawns = waveList.length;

        waveList.forEach((enemy, idx) => {
            const delayMs = (idx + 1) * 3000;
            const timer = this.time.delayedCall(delayMs, () => {
                this.pendingWaveSpawns = Math.max(0, this.pendingWaveSpawns - 1);
                this.respawnEnemy(enemy);
                // If player cleared earlier spawns before the last one finished, re-check cleanly
                if (this.pendingWaveSpawns === 0) {
                    this.checkWaveRespawn();
                }
            });
            this.waveTimers.push(timer);
        });
    }

    getPlayerRespawnPoint() {
        return { x: 100, y: 300 };
    }

    update() {
        this.updateCombatLoop();
        this.updatePlayer();
    }
}
