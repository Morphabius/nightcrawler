import Phaser from 'phaser';
import BasePlayerScene from './BasePlayerScene.js';

export default class BaseCombatScene extends BasePlayerScene {
    constructor(key) {
        super(key);
    }

    preloadEnemyAssets() {
        const loadImg = (key, url) => {
            if (!this.textures.exists(key)) {
                this.load.image(key, url);
            }
        };

        loadImg('mummyWalkSheet', 'assets/Enemies/Mummy/E1_Walking.png');
        loadImg('mummyAttackSheet', 'assets/Enemies/Mummy/E1_Attack.png');
        loadImg('mummyDeathSheet', 'assets/Enemies/Mummy/E1_death.png');
        loadImg('peepingEyeSheet', 'assets/Sprites_Sheets/Peeping%20Eye.png');
        loadImg('arachneSheet', 'assets/Enemies/arachne/Arachne.png');
    }

    initCombatSystem() {
        this.enemies = [];
        this.enemyProjectiles = [];
        this.playerRespawnTimer = null;

        this.extractMummyTextures();
        this.extractPeepingEyeTextures();
        this.extractArachneTextures();
    }

    setupPlayerHpHud(barX, barY, textX, textY, textOriginX = 1) {
        this.hpHudLayout = { barX, barY, barW: 160, barH: 12 };
        this.playerHpBar = this.add.graphics().setScrollFactor(0).setDepth(30);
        this.playerHpText = this.add.text(textX, textY, 'HP 100/100', {
            fontSize: '13px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(textOriginX, 0).setScrollFactor(0).setDepth(31);
        this.drawPlayerHpBar();
    }

    drawPlayerHpBar() {
        if (!this.playerHpBar || !this.hpHudLayout) return;
        const { barX, barY, barW, barH } = this.hpHudLayout;
        const ratio = Phaser.Math.Clamp(this.playerHp / this.playerMaxHp, 0, 1);

        this.playerHpBar.clear();
        this.playerHpBar.fillStyle(0x0a0a2e, 0.85);
        this.playerHpBar.fillRect(barX, barY, barW, barH);
        this.playerHpBar.fillStyle(ratio > 0.35 ? 0x00ffff : 0xff2a6d, 1);
        this.playerHpBar.fillRect(barX + 2, barY + 2, Math.round((barW - 4) * ratio), barH - 4);
        this.playerHpBar.lineStyle(1, 0x00ffff, 0.8);
        this.playerHpBar.strokeRect(barX, barY, barW, barH);

        if (this.playerHpText) {
            this.playerHpText.setText(`HP ${this.playerHp}/${this.playerMaxHp}`);
        }
    }

    createTransparentFrames(sheetKey, prefix, frameRects, padW, padH, rightAnchorX = null, cropH = null) {
        const srcImg = this.textures.get(sheetKey).getSourceImage();
        const srcW = srcImg.width;
        const srcH = cropH ? Math.min(cropH, srcImg.height) : srcImg.height;

        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = srcW;
        tmpCanvas.height = srcH;
        const tmpCtx = tmpCanvas.getContext('2d', { willReadFrequently: true });
        tmpCtx.drawImage(srcImg, 0, 0, srcW, srcH, 0, 0, srcW, srcH);

        const imgData = tmpCtx.getImageData(0, 0, srcW, srcH);
        const data = imgData.data;
        const bgR = data[0];
        const bgG = data[1];
        const bgB = data[2];
        const bgA = data[3];

        if (bgA > 0) {
            for (let i = 0; i < data.length; i += 4) {
                if (
                    Math.abs(data[i] - bgR) <= 4 &&
                    Math.abs(data[i + 1] - bgG) <= 4 &&
                    Math.abs(data[i + 2] - bgB) <= 4
                ) {
                    data[i + 3] = 0;
                }
            }
            tmpCtx.putImageData(imgData, 0, 0);
        }

        frameRects.forEach((rect, idx) => {
            const texKey = `${prefix}${idx + 1}`;
            if (this.textures.exists(texKey)) return;

            const canvasTex = this.textures.createCanvas(texKey, padW, padH);
            const ctx = canvasTex.getContext();
            ctx.imageSmoothingEnabled = false;
            const destX = rightAnchorX !== null
                ? rightAnchorX - rect.w
                : Math.floor((padW - rect.w) / 2);
            const destY = padH - srcH;
            ctx.drawImage(tmpCanvas, rect.x, 0, rect.w, srcH, destX, destY, rect.w, srcH);
            canvasTex.refresh();
        });
    }

    extractMummyTextures() {
        this.createTransparentFrames('mummyWalkSheet', 'mummyWalk', [
            { x: 0, w: 37 },
            { x: 38, w: 34 },
            { x: 72, w: 33 },
            { x: 106, w: 35 },
            { x: 142, w: 36 }
        ], 64, 64, 44);

        this.createTransparentFrames('mummyAttackSheet', 'mummyAttack', [
            { x: 0, w: 33 },
            { x: 34, w: 29 },
            { x: 64, w: 31 },
            { x: 96, w: 39 },
            { x: 136, w: 41 }
        ], 64, 64, 44);

        this.createTransparentFrames('mummyDeathSheet', 'mummyDeath', [
            { x: 0, w: 43 },
            { x: 104, w: 40 },
            { x: 204, w: 39 },
            { x: 300, w: 42 },
            { x: 399, w: 42 }
        ], 64, 64, null, 60);

        this.createSafeAnim('mummyWalk', 'mummyWalk', 5, 7, -1);
        this.createSafeAnim('mummyAttack', 'mummyAttack', 5, 9, 0);
        this.createSafeAnim('mummyDeath', 'mummyDeath', 5, 7, 0);
        if (!this.anims.exists('mummyRise')) {
            this.anims.create({
                key: 'mummyRise',
                frames: [
                    { key: 'mummyDeath5' },
                    { key: 'mummyDeath4' },
                    { key: 'mummyDeath3' },
                    { key: 'mummyDeath2' },
                    { key: 'mummyDeath1' }
                ],
                frameRate: 7,
                repeat: 0
            });
        }
    }

    extractPeepingEyeTextures() {
        const srcImg = this.textures.get('peepingEyeSheet').getSourceImage();
        const srcW = srcImg.width;
        const srcH = srcImg.height;

        const tmp = document.createElement('canvas');
        tmp.width = srcW;
        tmp.height = srcH;
        const tCtx = tmp.getContext('2d', { willReadFrequently: true });
        tCtx.drawImage(srcImg, 0, 0);

        const imgData = tCtx.getImageData(0, 0, srcW, srcH);
        const d = imgData.data;
        const bgR = d[0], bgG = d[1], bgB = d[2];
        for (let i = 0; i < d.length; i += 4) {
            if (Math.abs(d[i] - bgR) <= 6 && Math.abs(d[i + 1] - bgG) <= 6 && Math.abs(d[i + 2] - bgB) <= 6) {
                d[i + 3] = 0;
            }
        }
        tCtx.putImageData(imgData, 0, 0);

        const slices = [
            { key: 'peepEyeOpen', x: 18, y: 32, w: 16, h: 16 },
            { key: 'peepSeg1', x: 21, y: 53, w: 10, h: 9 },
            { key: 'peepSeg2', x: 21, y: 65, w: 10, h: 10 },
            { key: 'peepSeg3', x: 22, y: 79, w: 8, h: 8 },
            { key: 'peepSeg4', x: 22, y: 91, w: 8, h: 8 },
            { key: 'peepSeg5', x: 23, y: 103, w: 6, h: 6 },
            { key: 'peepTip', x: 22, y: 114, w: 8, h: 13 },
            { key: 'peepPupil', x: 87, y: 124, w: 6, h: 5 },
            { key: 'peepBlink1', x: 14, y: 156, w: 16, h: 16 },
            { key: 'peepBlink2', x: 40, y: 156, w: 16, h: 16 },
            { key: 'peepBlink3', x: 68, y: 156, w: 16, h: 16 },
            { key: 'peepBlink4', x: 93, y: 156, w: 16, h: 16 },
            { key: 'peepBlink5', x: 118, y: 156, w: 16, h: 16 },
            { key: 'peepBlink6', x: 142, y: 156, w: 16, h: 16 },
            { key: 'peepBlink7', x: 168, y: 156, w: 16, h: 16 }
        ];

        for (const s of slices) {
            if (this.textures.exists(s.key)) continue;
            const tex = this.textures.createCanvas(s.key, s.w, s.h);
            const ctx = tex.getContext();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(tmp, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
            tex.refresh();
        }

        if (!this.anims.exists('peepBlink')) {
            this.anims.create({
                key: 'peepBlink',
                frames: [
                    { key: 'peepBlink4' },
                    { key: 'peepBlink5' },
                    { key: 'peepBlink6' },
                    { key: 'peepBlink7' },
                    { key: 'peepBlink1' },
                    { key: 'peepBlink2' },
                    { key: 'peepBlink3' },
                    { key: 'peepBlink4' }
                ],
                frameRate: 16,
                repeat: 0
            });
        }

        if (!this.textures.exists('peepShot')) {
            const g = this.make.graphics({ add: false });
            g.fillStyle(0xff1e7a, 0.35);
            g.fillCircle(8, 8, 8);
            g.fillStyle(0xff2a6d, 1);
            g.fillCircle(8, 8, 5);
            g.fillStyle(0xffe0f0, 1);
            g.fillCircle(7, 7, 2);
            g.generateTexture('peepShot', 16, 16);
            g.destroy();
        }
    }

    extractArachneTextures() {
        const srcImg = this.textures.get('arachneSheet').getSourceImage();
        const srcW = srcImg.width;
        const srcH = srcImg.height;

        const tmp = document.createElement('canvas');
        tmp.width = srcW;
        tmp.height = srcH;
        const tCtx = tmp.getContext('2d', { willReadFrequently: true });
        tCtx.drawImage(srcImg, 0, 0);

        const imgData = tCtx.getImageData(0, 0, srcW, srcH);
        const d = imgData.data;
        const bgR = d[0], bgG = d[1], bgB = d[2];
        for (let i = 0; i < d.length; i += 4) {
            if (Math.abs(d[i] - bgR) <= 8 && Math.abs(d[i + 1] - bgG) <= 8 && Math.abs(d[i + 2] - bgB) <= 8) {
                d[i + 3] = 0;
            }
        }
        tCtx.putImageData(imgData, 0, 0);

        const padW = 86;
        const padH = 68;
        const rightAnchorX = 66;
        const sliceRightBottomAligned = (key, r) => {
            if (this.textures.exists(key)) return;
            const tex = this.textures.createCanvas(key, padW, padH);
            const ctx = tex.getContext();
            ctx.imageSmoothingEnabled = false;
            const dx = Math.max(0, rightAnchorX - r.w);
            const dy = Math.max(0, padH - r.h);
            ctx.drawImage(tmp, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h);
            tex.refresh();
        };

        const walkRects = [
            { x: 26, y: 36, w: 46, h: 50 },
            { x: 105, y: 36, w: 44, h: 50 },
            { x: 183, y: 34, w: 44, h: 52 },
            { x: 255, y: 34, w: 49, h: 52 },
            { x: 329, y: 34, w: 49, h: 52 },
            { x: 406, y: 36, w: 49, h: 50 },
            { x: 492, y: 36, w: 45, h: 50 },
            { x: 568, y: 36, w: 44, h: 50 },
            { x: 636, y: 36, w: 44, h: 50 },
            { x: 711, y: 36, w: 46, h: 50 },
            { x: 788, y: 36, w: 46, h: 50 },
            { x: 875, y: 36, w: 46, h: 50 }
        ];
        walkRects.forEach((r, idx) => sliceRightBottomAligned(`arachneWalk${idx + 1}`, r));

        // Melee claw-slash frames (windup + wide luminous claw arc)
        const attackRects = [
            { x: 16, y: 145, w: 49, h: 52 },
            { x: 76, y: 132, w: 64, h: 65 }
        ];
        attackRects.forEach((r, idx) => sliceRightBottomAligned(`arachneAttack${idx + 1}`, r));

        sliceRightBottomAligned('arachneDeath1', { x: 436, y: 154, w: 49, h: 49 });

        this.createSafeAnim('arachneWalk', 'arachneWalk', 12, 12, -1);
        if (!this.anims.exists('arachneAttack')) {
            this.anims.create({
                key: 'arachneAttack',
                frames: [
                    { key: 'arachneAttack1' },
                    { key: 'arachneAttack2' },
                    { key: 'arachneAttack2' }
                ],
                frameRate: 9,
                repeat: 0
            });
        }
    }

    spawnMummy(x, y, patrolMinX, patrolMaxX, options = {}) {
        const sprite = this.physics.add.sprite(x, y, 'mummyWalk1');
        sprite.setScale(1.6);
        sprite.setOrigin(0.5, 1);
        sprite.setDepth(5);
        sprite.setBounce(0);
        sprite.setCollideWorldBounds(true);
        sprite.body.setSize(24, 46);
        sprite.body.setOffset(20, 18);
        const collider = this.physics.add.collider(sprite, this.platforms);

        sprite.play('mummyWalk');

        const hpBar = this.add.graphics().setDepth(9);

        const enemy = {
            type: 'mummy',
            sprite,
            collider,
            hpBar,
            homeX: x,
            homeY: y,
            state: 'patrol',
            maxHp: 100,
            hp: 100,
            lastHitAttackId: -1,
            hurtUntil: 0,
            attackHitDone: false,
            respawnTimer: null,
            patrolDir: -1,
            patrolMinX,
            patrolMaxX,
            patrolSpeed: 70,
            chaseSpeed: 125,
            detectRange: 320,
            attackRange: 85,
            attackCooldownUntil: 0,
            roomEnemyId: options.roomEnemyId || null
        };
        this.enemies.push(enemy);
        return enemy;
    }

    spawnPeepingEye(x, y, patrolMinX, patrolMaxX, options = {}) {
        const scale = 2.6;
        const sprite = this.physics.add.sprite(x, y, 'peepEyeOpen');
        sprite.setScale(scale);
        sprite.setOrigin(0.5, 0.5);
        sprite.setDepth(6);
        sprite.body.setAllowGravity(false);
        sprite.body.setSize(14, 14, true);

        const pupil = this.add.sprite(x, y, 'peepPupil').setScale(scale).setOrigin(0.5, 0.5).setDepth(7);

        const tailKeys = ['peepSeg1', 'peepSeg2', 'peepSeg3', 'peepSeg4', 'peepSeg5', 'peepTip'];
        const tailSprites = tailKeys.map((k, idx) =>
            this.add.sprite(x, y + (idx + 1) * 14, k)
                .setScale(scale)
                .setOrigin(0.5, 0.5)
                .setDepth(5 - idx * 0.05)
        );

        const hpBar = this.add.graphics().setDepth(9);

        const bounds = options.bounds || {
            minX: 70,
            maxX: this.scale.width - 70,
            minY: 85,
            maxY: (this.floorTop !== undefined ? this.floorTop : this.scale.height) - 110
        };

        const enemy = {
            type: 'peepingEye',
            sprite,
            pupil,
            tailSprites,
            hpBar,
            bounds,
            state: 'patrol',
            maxHp: 60,
            hp: 60,
            lastHitAttackId: -1,
            hurtUntil: 0,
            respawnTimer: null,
            homeX: x,
            homeY: y,
            baseScale: scale,
            patrolDir: -1,
            patrolMinX,
            patrolMaxX,
            patrolSpeed: 95,
            chaseSpeed: 145,
            detectRange: 470,
            tailAttackRange: 230,
            tailStrikePhase: 'none',
            tailStrikeStart: 0,
            tailStrikeDuration: 0,
            tailStrikeUntil: 0,
            tailStrikeCooldownUntil: 0,
            strikeTargetX: x,
            strikeTargetY: y,
            strikeAngle: Math.PI / 2,
            slitherPhase: Math.random() * Math.PI * 2,
            slitherPhase2: Math.random() * Math.PI * 2,
            slitherSpeed: 3.6,
            slitherTargetSpeed: 3.6,
            slitherAmp: 1.0,
            slitherTargetAmp: 1.0,
            slitherBias: 0,
            slitherTargetBias: 0,
            nextSlitherShiftAt: this.time.now + 1500,
            lastUpdateAt: this.time.now,
            nextBlinkAt: this.time.now + 2200,
            nextShotAt: this.time.now + 2400,
            chargeUntil: 0,
            phase: Math.random() * Math.PI * 2,
            roomEnemyId: options.roomEnemyId || null
        };

        this.enemies.push(enemy);
        return enemy;
    }

    spawnArachne(x, surfaceY, crawlBounds, options = {}) {
        const scale = 1.45;
        const surfaceOffset = 45;
        const startSurface = options.surface || 'ceiling';
        const startDir = options.crawlDir !== undefined ? options.crawlDir : -1;

        let spawnX = x;
        let spawnY = surfaceY;
        let startAngle = 180;
        if (startSurface === 'ceiling') {
            spawnY = crawlBounds.minY + surfaceOffset;
            startAngle = 180;
        } else if (startSurface === 'floor') {
            spawnY = crawlBounds.maxY - surfaceOffset;
            startAngle = 0;
        } else if (startSurface === 'leftWall') {
            spawnX = crawlBounds.minX + surfaceOffset;
            startAngle = 90;
        } else if (startSurface === 'rightWall') {
            spawnX = crawlBounds.maxX - surfaceOffset;
            startAngle = -90;
        }

        const sprite = this.physics.add.sprite(spawnX, spawnY, 'arachneWalk1');
        sprite.setScale(scale);
        sprite.setOrigin(0.5, 0.5);
        sprite.setDepth(6);
        sprite.setAngle(startAngle);
        sprite.setFlipX(startDir < 0);
        sprite.body.setAllowGravity(false);
        sprite.body.setSize(38, 38);
        sprite.body.setOffset(24, startSurface === 'ceiling' ? 7 : 23);
        sprite.play('arachneWalk');

        const hpBar = this.add.graphics().setDepth(9);

        const enemy = {
            type: 'arachne',
            sprite,
            hpBar,
            homeX: spawnX,
            homeY: spawnY,
            homeSurface: startSurface,
            homeDir: startDir,
            baseScale: scale,
            surfaceOffset,
            crawlBounds,
            surface: startSurface,
            crawlDir: startDir,
            crawlSpeed: 95,
            attackRange: 115,
            attackHitDone: false,
            state: 'patrol',
            maxHp: 100, // Same HP as Mummy
            hp: 100,
            lastHitAttackId: -1,
            hurtUntil: 0,
            attackCooldownUntil: this.time.now + 700,
            respawnTimer: null,
            roomEnemyId: options.roomEnemyId || null
        };

        this.enemies.push(enemy);
        return enemy;
    }

    destroyEnemyObject(enemy) {
        if (!enemy) return;
        if (enemy.respawnTimer) {
            enemy.respawnTimer.remove(false);
            enemy.respawnTimer = null;
        }
        if (enemy.collider) {
            enemy.collider.destroy();
            enemy.collider = null;
        }
        if (enemy.hpBar) enemy.hpBar.destroy();
        if (enemy.pupil) enemy.pupil.destroy();
        if (enemy.tailSprites) {
            enemy.tailSprites.forEach((ts) => ts && ts.destroy());
        }
        if (enemy.sprite) enemy.sprite.destroy();
        const idx = this.enemies.indexOf(enemy);
        if (idx !== -1) this.enemies.splice(idx, 1);
    }

    firePeepingProjectile(enemy) {
        if (enemy.state === 'dead' || enemy.state === 'rising') return;
        const eBody = enemy.sprite.body;
        const pBody = this.playerBody.body;
        if (!eBody || !pBody) return;

        const shot = this.physics.add.sprite(eBody.center.x, eBody.center.y, 'peepShot');
        shot.setDepth(8);
        shot.body.setAllowGravity(false);
        shot.body.setCircle(6, 2, 2);

        const angle = Phaser.Math.Angle.Between(eBody.center.x, eBody.center.y, pBody.center.x, pBody.center.y);
        const speed = 320;
        shot.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

        const proj = {
            sprite: shot,
            damage: 15,
            burstColor: 0xff2a6d,
            expiresAt: this.time.now + 3500
        };

        this.physics.add.collider(shot, this.platforms, () => {
            this.destroyProjectile(proj);
        });

        this.enemyProjectiles.push(proj);
    }

    destroyProjectile(proj) {
        if (!proj || proj.destroyed) return;
        proj.destroyed = true;
        if (proj.sprite && proj.sprite.active) {
            const x = proj.sprite.x;
            const y = proj.sprite.y;
            proj.sprite.destroy();
            const burst = this.add.circle(x, y, 9, proj.burstColor || 0xff2a6d, 0.85).setDepth(9);
            this.tweens.add({
                targets: burst,
                scale: 1.8,
                alpha: 0,
                duration: 180,
                onComplete: () => burst.destroy()
            });
        }
    }

    updateProjectiles() {
        if (!this.enemyProjectiles || this.enemyProjectiles.length === 0) return;

        const pBody = this.playerBody.body;
        const playerRect = new Phaser.Geom.Rectangle(pBody.left, pBody.top, pBody.width, pBody.height);
        const attackInfo = (!this.isTeleporting && !this.isHurt && !this.isDead) ? this.getPlayerAttackInfo() : null;
        const worldBounds = this.physics.world.bounds;

        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const proj = this.enemyProjectiles[i];
            if (proj.destroyed || !proj.sprite || !proj.sprite.active || this.time.now >= proj.expiresAt) {
                this.destroyProjectile(proj);
                this.enemyProjectiles.splice(i, 1);
                continue;
            }

            const s = proj.sprite;
            if (
                s.x < worldBounds.left || s.x > worldBounds.right ||
                s.y < worldBounds.top || s.y > worldBounds.bottom
            ) {
                this.destroyProjectile(proj);
                this.enemyProjectiles.splice(i, 1);
                continue;
            }

            const sRect = new Phaser.Geom.Rectangle(s.body.left, s.body.top, s.body.width, s.body.height);

            // Allow Nightcrawler's attacks to slice/destroy incoming projectiles
            if (attackInfo && this.intersectsAttackInfo(attackInfo, sRect)) {
                this.destroyProjectile(proj);
                this.enemyProjectiles.splice(i, 1);
                continue;
            }

            // Damage player on hit
            if (!this.isDead && Phaser.Geom.Intersects.RectangleToRectangle(sRect, playerRect)) {
                this.damagePlayer(proj.damage || 15, s.x);
                this.destroyProjectile(proj);
                this.enemyProjectiles.splice(i, 1);
            }
        }
    }

    drawEnemyHpBar(enemy) {
        enemy.hpBar.clear();
        if (enemy.state === 'dead' || enemy.state === 'rising') return;

        const body = enemy.sprite.body;
        if (!body) return;

        const barW = 48;
        const barH = 6;
        const barX = body.center.x - barW / 2;
        const barY = (enemy.type === 'arachne' && enemy.surface === 'ceiling')
            ? body.bottom + 14
            : body.top - 14;
        const ratio = Phaser.Math.Clamp(enemy.hp / enemy.maxHp, 0, 1);

        enemy.hpBar.fillStyle(0x0a0a2e, 0.85);
        enemy.hpBar.fillRect(barX, barY, barW, barH);
        enemy.hpBar.fillStyle(0xff2a6d, 1);
        enemy.hpBar.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * ratio), barH - 2);
        enemy.hpBar.lineStyle(1, 0xff88aa, 0.8);
        enemy.hpBar.strokeRect(barX, barY, barW, barH);
    }

    getPlayerAttackInfo() {
        const pBody = this.playerBody.body;
        const facingLeft = this.playerVisual.flipX;

        if (this.diagKickDir !== 0) {
            const x = this.diagKickDir < 0 ? pBody.left - 30 : pBody.left - 10;
            return {
                type: 'diagKick',
                damage: 50,
                rect: new Phaser.Geom.Rectangle(x, pBody.top, pBody.width + 40, pBody.height + 16)
            };
        }

        if (this.isKickDown) {
            return {
                type: 'kickDown',
                damage: 50,
                rect: new Phaser.Geom.Rectangle(pBody.left - 12, pBody.top + 10, pBody.width + 24, pBody.height + 24)
            };
        }

        const cAnim = (this.playerVisual.anims && this.playerVisual.anims.currentAnim)
            ? this.playerVisual.anims.currentAnim.key
            : null;
        if (!this.isAttacking || !cAnim) return null;

        if (cAnim === 'punchUP') {
            const x = facingLeft ? pBody.left - 30 : pBody.left - 10;
            return {
                type: cAnim,
                damage: 35,
                rect: new Phaser.Geom.Rectangle(x, pBody.top - 48, pBody.width + 40, pBody.height + 48)
            };
        }

        if (cAnim === 'runKick') {
            if (!this.playerVisual.texture || this.playerVisual.texture.key !== 'runKick6') return null;
            const reach = 68;
            const x = facingLeft ? pBody.left - reach : pBody.right - 10;
            return {
                type: cAnim,
                damage: 50,
                rect: new Phaser.Geom.Rectangle(x, pBody.top - 4, reach + 10, pBody.height + 8)
            };
        }

        if (cAnim === 'jumpBack') {
            const texKey = this.playerVisual.texture ? this.playerVisual.texture.key : null;
            if (texKey !== 'jumpBack3' && texKey !== 'jumpBack4') return null;

            const scale = this.playerVisual.scaleX || 1.2;
            const visW = this.playerVisual.width * scale;
            const visH = this.playerVisual.height * scale;
            const visLeft = facingLeft ? pBody.left : (pBody.right - visW);
            const visTop = pBody.bottom - visH;

            const toArcCircle = (u, v, radius) => {
                const ux = facingLeft ? (1 - u) : u;
                return new Phaser.Geom.Circle(visLeft + ux * visW, visTop + v * visH, radius);
            };

            const circles = texKey === 'jumpBack3'
                ? [
                    toArcCircle(0.76, 0.14, 15),
                    toArcCircle(0.92, 0.22, 16)
                ]
                : [
                    toArcCircle(0.90, 0.19, 15),
                    toArcCircle(0.70, 0.08, 17),
                    toArcCircle(0.49, 0.04, 18),
                    toArcCircle(0.28, 0.09, 17),
                    toArcCircle(0.08, 0.20, 16)
                ];

            return {
                type: 'jumpBack',
                damage: 40,
                circles
            };
        }

        if (cAnim === 'roofAttackSides') {
            const reach = 66;
            const x = facingLeft ? pBody.left - reach : pBody.right - 8;
            return {
                type: cAnim,
                damage: 35,
                rect: new Phaser.Geom.Rectangle(x, pBody.top, reach + 8, 48)
            };
        }

        if (cAnim === 'roofAttackDown') {
            return {
                type: cAnim,
                damage: 40,
                rect: new Phaser.Geom.Rectangle(pBody.left - 10, pBody.top + 30, pBody.width + 20, 82)
            };
        }

        if (cAnim === 'punch' || cAnim === 'loweredPunch' || cAnim === 'flykick' || cAnim === 'wallPunch') {
            const reach = 54;
            const x = facingLeft ? pBody.left - reach : pBody.right - 10;
            return {
                type: cAnim,
                damage: 35,
                rect: new Phaser.Geom.Rectangle(x, pBody.top - 4, reach + 10, pBody.height + 8)
            };
        }

        return null;
    }

    intersectsAttackInfo(attackInfo, targetRect) {
        if (!attackInfo) return false;
        if (attackInfo.circles && attackInfo.circles.length > 0) {
            for (let i = 0; i < attackInfo.circles.length; i++) {
                if (Phaser.Geom.Intersects.CircleToRectangle(attackInfo.circles[i], targetRect)) {
                    return true;
                }
            }
            return false;
        }
        return attackInfo.rect
            ? Phaser.Geom.Intersects.RectangleToRectangle(attackInfo.rect, targetRect)
            : false;
    }

    damageEnemy(enemy, damage, attackType) {
        enemy.hp = Math.max(0, enemy.hp - damage);

        if (attackType === 'kickDown') {
            this.isKickDown = false;
            this.canDoubleJump = true;
            this.bounceUntil = this.time.now + 240;
            this.playerBody.setVelocityY(-440);
            this.setTex('downKickBounce');
        }

        if (enemy.hp <= 0) {
            this.killEnemy(enemy);
            return;
        }

        const sprite = enemy.sprite;
        sprite.off('animationcomplete');
        enemy.state = 'hurt';
        enemy.hurtUntil = this.time.now + 200;
        enemy.attackHitDone = false;

        const knockDir = sprite.body.center.x >= this.playerBody.body.center.x ? 1 : -1;
        if (enemy.type === 'peepingEye') {
            const knockY = sprite.body.center.y >= this.playerBody.body.center.y ? 90 : -110;
            sprite.setVelocity(knockDir * 210, knockY);
            enemy.chargeUntil = 0;
            enemy.tailStrikePhase = 'none';
            enemy.tailSprites[enemy.tailSprites.length - 1].clearTint();
        } else if (enemy.type === 'arachne') {
            sprite.setVelocity(0, 0);
        } else {
            sprite.setVelocityX(knockDir * 170);
        }

        sprite.setTint(0xff5555);
        this.time.delayedCall(150, () => {
            if (enemy.state !== 'dead' && sprite.active) sprite.clearTint();
        });
    }

    killEnemy(enemy) {
        if (enemy.type === 'peepingEye') {
            this.killPeepingEye(enemy);
        } else if (enemy.type === 'arachne') {
            this.killArachne(enemy);
        } else {
            this.killMummy(enemy);
        }

        if (typeof this.onEnemyDied === 'function') {
            this.onEnemyDied(enemy);
        }
    }

    killMummy(enemy) {
        const sprite = enemy.sprite;
        enemy.state = 'dead';
        enemy.attackHitDone = false;
        sprite.off('animationcomplete');
        sprite.clearTint();
        sprite.setVelocity(0, 0);
        enemy.hpBar.clear();

        sprite.play('mummyDeath', false);
        sprite.once('animationcomplete', () => {
            if (enemy.state === 'dead' && sprite.active) {
                sprite.setTexture('mummyDeath5');
            }
        });
    }

    killPeepingEye(enemy) {
        const sprite = enemy.sprite;
        enemy.state = 'dead';
        enemy.chargeUntil = 0;
        enemy.tailStrikePhase = 'none';
        enemy.tailSprites[enemy.tailSprites.length - 1].clearTint();
        sprite.off('animationcomplete');
        sprite.clearTint();
        sprite.setVelocity(0, 0);
        enemy.hpBar.clear();

        const ex = sprite.x;
        const ey = sprite.y;

        const ring = this.add.circle(ex, ey, 16, 0x99ff33, 0.85).setDepth(9);
        this.tweens.add({
            targets: ring,
            scale: 2.8,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy()
        });

        const pieces = [
            { key: 'peepEyeOpen', x: ex, y: ey },
            { key: 'peepPupil', x: enemy.pupil.x, y: enemy.pupil.y },
            ...enemy.tailSprites.map((ts) => ({ key: ts.texture.key, x: ts.x, y: ts.y }))
        ];
        pieces.forEach((p, idx) => {
            const frag = this.add.sprite(p.x, p.y, p.key).setScale(enemy.baseScale).setDepth(8);
            const angle = (idx / pieces.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
            const dist = 55 + Math.random() * 55;
            this.tweens.add({
                targets: frag,
                x: p.x + Math.cos(angle) * dist,
                y: p.y + Math.sin(angle) * dist + 45,
                angle: (Math.random() - 0.5) * 280,
                alpha: 0,
                scale: 0.4,
                duration: 550 + idx * 35,
                ease: 'Quad.easeOut',
                onComplete: () => frag.destroy()
            });
        });

        sprite.setVisible(false);
        enemy.pupil.setVisible(false);
        enemy.tailSprites.forEach((ts) => ts.setVisible(false));
    }

    killArachne(enemy) {
        const sprite = enemy.sprite;
        enemy.state = 'dead';
        sprite.off('animationcomplete');
        if (sprite.anims && sprite.anims.isPlaying) sprite.anims.stop();
        sprite.clearTint();
        sprite.setVelocity(0, 0);
        enemy.hpBar.clear();

        const ex = sprite.x;
        const ey = sprite.y;

        // Play Arachne's death sprite clone tumbling/dissolving cleanly while hiding live enemy body
        const deathClone = this.add.sprite(ex, ey, 'arachneDeath1')
            .setScale(enemy.baseScale)
            .setAngle(sprite.angle)
            .setFlipX(sprite.flipX)
            .setDepth(8);

        const ring = this.add.circle(ex, ey, 18, 0xffaa33, 0.8).setDepth(9);
        this.tweens.add({
            targets: ring,
            scale: 2.6,
            alpha: 0,
            duration: 340,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy()
        });

        this.tweens.add({
            targets: deathClone,
            y: ey + 38,
            alpha: 0,
            duration: 580,
            ease: 'Quad.easeIn',
            onComplete: () => deathClone.destroy()
        });

        sprite.setVisible(false);
    }

    respawnEnemy(enemy) {
        if (!enemy || !enemy.sprite || !enemy.sprite.active) return;

        if (enemy.type === 'mummy') {
            const sprite = enemy.sprite;
            enemy.state = 'rising';
            sprite.setVisible(true);
            sprite.setAlpha(1);
            sprite.setVelocity(0, 0);
            sprite.play('mummyRise', false);
            sprite.once('animationcomplete', () => {
                if (!sprite.active) return;
                enemy.hp = enemy.maxHp;
                enemy.lastHitAttackId = -1;
                enemy.attackHitDone = false;
                enemy.attackCooldownUntil = this.time.now + 500;
                enemy.state = 'patrol';
                sprite.play('mummyWalk', true);
            });
            return;
        }

        if (enemy.type === 'peepingEye') {
            const sprite = enemy.sprite;
            enemy.hp = enemy.maxHp;
            enemy.lastHitAttackId = -1;
            enemy.state = 'rising';
            enemy.tailStrikePhase = 'none';
            enemy.chargeUntil = 0;

            sprite.setPosition(enemy.homeX, enemy.homeY);
            sprite.setTexture('peepEyeOpen');
            sprite.setVisible(true);
            sprite.setAlpha(0);
            sprite.setScale(0.3);
            sprite.body.updateFromGameObject();

            enemy.pupil.setPosition(enemy.homeX, enemy.homeY).setVisible(true).setAlpha(0);
            enemy.tailSprites.forEach((ts, idx) => {
                ts.setPosition(enemy.homeX, enemy.homeY + (idx + 1) * 14).setVisible(true).setAlpha(0);
            });

            this.tweens.add({
                targets: [sprite, enemy.pupil, ...enemy.tailSprites],
                alpha: 1,
                duration: 450,
                ease: 'Sine.easeOut'
            });
            this.tweens.add({
                targets: sprite,
                scale: enemy.baseScale,
                duration: 450,
                ease: 'Back.easeOut',
                onComplete: () => {
                    if (!sprite.active) return;
                    enemy.state = 'patrol';
                    enemy.nextShotAt = this.time.now + 1800;
                    enemy.nextBlinkAt = this.time.now + 1600;
                }
            });
            return;
        }

        if (enemy.type === 'arachne') {
            const sprite = enemy.sprite;
            enemy.hp = enemy.maxHp;
            enemy.lastHitAttackId = -1;
            enemy.state = 'rising';
            enemy.surface = enemy.homeSurface;
            enemy.crawlDir = enemy.homeDir;

            const startAngle = enemy.surface === 'ceiling' ? 180
                : enemy.surface === 'leftWall' ? 90
                : enemy.surface === 'rightWall' ? -90
                : 0;

            sprite.setPosition(enemy.homeX, enemy.homeY);
            sprite.setAngle(startAngle);
            sprite.setFlipX(enemy.crawlDir < 0);
            sprite.setVisible(true);
            sprite.setAlpha(0);
            sprite.setScale(0.35);
            sprite.play('arachneWalk', true);
            sprite.body.updateFromGameObject();

            this.tweens.add({
                targets: sprite,
                alpha: 1,
                scale: enemy.baseScale,
                duration: 450,
                ease: 'Back.easeOut',
                onComplete: () => {
                    if (!sprite.active) return;
                    enemy.state = 'patrol';
                    enemy.attackCooldownUntil = this.time.now + 1200;
                }
            });
        }
    }

    getPlayerRespawnPoint() {
        return { x: 100, y: 300 };
    }

    onPlayerRespawned() {
        // Optional hook for subclasses (e.g., CastleScene camera/room refresh)
    }

    damagePlayer(amount, fromX) {
        if (this.isTeleporting || this.isDead || this.time.now < this.playerInvulnUntil || this.playerHp <= 0) return;

        this.playerVisual.off('animationcomplete');
        this.diagKickDir = 0;
        this.runKickDir = 0;
        this.isRunning = false;
        this.runDir = 0;
        this.isKickDown = false;
        this.isAttacking = false;
        this.lastAirAttackTime = 0;
        this.bounceUntil = 0;

        this.playerHp = Math.max(0, this.playerHp - amount);
        this.drawPlayerHpBar();

        const knockDir = this.playerBody.body.center.x >= fromX ? 1 : -1;
        this.playerBody.body.setAllowGravity(true);

        if (this.playerHp <= 0) {
            this.isDead = true;
            this.isHurt = false;
            this.playerInvulnUntil = 0;
            this.playerBody.body.setSize(42, 72);
            this.playerBody.body.setOffset(0, 0);
            this.playerBody.setVelocity(knockDir * 220, -290);
            this.setFlip(knockDir > 0);
            this.playAnim('dead', false);

            const scheduleRespawn = () => {
                if (!this.isDead) return;
                this.setTex('dead4');
                if (this.playerRespawnTimer) this.playerRespawnTimer.remove(false);
                this.playerRespawnTimer = this.time.delayedCall(5000, () => {
                    this.playerRespawnTimer = null;
                    this.isDead = false;
                    this.isHurt = false;
                    this.playerHp = this.playerMaxHp;
                    this.drawPlayerHpBar();
                    this.playerInvulnUntil = this.time.now + 1500;
                    const pt = this.getPlayerRespawnPoint();
                    this.playerBody.body.setSize(42, 72);
                    this.playerBody.body.setOffset(0, 0);
                    this.playerBody.body.setAllowGravity(true);
                    this.playerBody.setPosition(pt.x, pt.y);
                    this.playerBody.setVelocity(0, 0);
                    this.playerBody.body.updateFromGameObject();
                    this.intendedFlipX = false;
                    this.setFlip(false);
                    this.playAnim('idle', true);
                    this.onPlayerRespawned();
                });
            };

            this.playerVisual.once('animationcomplete', scheduleRespawn);
            return;
        }

        this.isHurt = true;
        this.playerInvulnUntil = this.time.now + 1000;
        this.playerBody.setVelocity(knockDir * 240, -260);
        this.setFlip(knockDir < 0);
        this.playAnim('damage', false);

        this.time.delayedCall(280, () => {
            if (!this.isDead) this.isHurt = false;
        });
    }

    updateCombat() {
        const attackInfo = this.getPlayerAttackInfo();
        if (!attackInfo || !this.enemies) return;

        for (const enemy of this.enemies) {
            if (enemy.state === 'dead' || enemy.state === 'rising') continue;
            if (enemy.lastHitAttackId === this.attackId) continue;

            const eBody = enemy.sprite.body;
            if (!eBody) continue;

            const enemyRect = new Phaser.Geom.Rectangle(eBody.left, eBody.top, eBody.width, eBody.height);
            if (this.intersectsAttackInfo(attackInfo, enemyRect)) {
                enemy.lastHitAttackId = this.attackId;
                this.damageEnemy(enemy, attackInfo.damage, attackInfo.type);
            }
        }
    }

    updateEnemies() {
        if (!this.enemies || this.enemies.length === 0) return;

        const pBody = this.playerBody.body;
        const playerCenterX = pBody.center.x;
        const playerFeetY = pBody.bottom;
        const playerRect = new Phaser.Geom.Rectangle(pBody.left, pBody.top, pBody.width, pBody.height);

        for (const enemy of this.enemies) {
            const sprite = enemy.sprite;
            const body = sprite && sprite.body;
            if (!body) continue;

            this.drawEnemyHpBar(enemy);

            if (enemy.type === 'peepingEye') {
                this.updatePeepingEye(enemy, pBody, playerRect);
                continue;
            }

            if (enemy.type === 'arachne') {
                this.updateArachne(enemy, pBody, playerRect);
                continue;
            }

            if (enemy.state === 'dead' || enemy.state === 'rising') {
                sprite.setVelocityX(0);
                continue;
            }

            if (enemy.state === 'hurt') {
                if (this.time.now >= enemy.hurtUntil) {
                    enemy.state = 'patrol';
                }
                continue;
            }

            const dx = playerCenterX - body.center.x;
            const absDx = Math.abs(dx);
            const absDy = Math.abs(playerFeetY - body.bottom);

            if (enemy.state === 'attack') {
                sprite.setVelocityX(0);
                const curTex = sprite.texture ? sprite.texture.key : null;
                if (!enemy.attackHitDone && (curTex === 'mummyAttack4' || curTex === 'mummyAttack5')) {
                    const facingRight = sprite.flipX;
                    const reach = 52;
                    const hitX = facingRight ? body.right - 8 : body.left - reach;
                    const attackRect = new Phaser.Geom.Rectangle(hitX, body.top, reach + 8, body.height);
                    if (!this.isDead && Phaser.Geom.Intersects.RectangleToRectangle(attackRect, playerRect)) {
                        enemy.attackHitDone = true;
                        this.damagePlayer(20, body.center.x);
                    }
                }
                continue;
            }

            if (!this.isDead && absDx <= enemy.attackRange && absDy <= 90) {
                if (absDx > 4) sprite.setFlipX(dx > 0);
                sprite.setVelocityX(0);

                if (this.time.now >= enemy.attackCooldownUntil) {
                    enemy.state = 'attack';
                    enemy.attackHitDone = false;
                    sprite.off('animationcomplete');
                    sprite.play('mummyAttack', false);
                    sprite.once('animationcomplete', () => {
                        if (enemy.state === 'attack') {
                            enemy.state = 'patrol';
                            enemy.attackHitDone = false;
                            enemy.attackCooldownUntil = this.time.now + 350;
                        }
                    });
                } else {
                    if (sprite.anims && sprite.anims.isPlaying) sprite.anims.stop();
                    sprite.setTexture('mummyWalk1');
                }
                continue;
            }

            if (!this.isDead && absDx <= enemy.detectRange && absDy <= 180) {
                enemy.state = 'chase';
                if (absDx > 20) {
                    const dir = dx > 0 ? 1 : -1;
                    enemy.patrolDir = dir;
                    sprite.setVelocityX(dir * enemy.chaseSpeed);
                    sprite.setFlipX(dir > 0);
                    sprite.play('mummyWalk', true);
                } else {
                    sprite.setVelocityX(0);
                    if (sprite.anims && sprite.anims.isPlaying) sprite.anims.stop();
                    sprite.setTexture('mummyWalk1');
                }
                continue;
            }

            enemy.state = 'patrol';
            if (body.blocked.left || body.center.x <= enemy.patrolMinX) {
                enemy.patrolDir = 1;
            } else if (body.blocked.right || body.center.x >= enemy.patrolMaxX) {
                enemy.patrolDir = -1;
            }
            sprite.setVelocityX(enemy.patrolDir * enemy.patrolSpeed);
            sprite.setFlipX(enemy.patrolDir > 0);
            sprite.play('mummyWalk', true);
        }
    }

    getArachneMeleeRect(enemy) {
        const body = enemy.sprite.body;
        const ccw = enemy.sprite.flipX;
        let fwdX = 0, fwdY = 0, inX = 0, inY = 0;

        if (enemy.surface === 'ceiling') {
            fwdX = ccw ? -1 : 1;
            inY = 1;
        } else if (enemy.surface === 'floor') {
            fwdX = ccw ? 1 : -1;
            inY = -1;
        } else if (enemy.surface === 'leftWall') {
            fwdY = ccw ? 1 : -1;
            inX = 1;
        } else if (enemy.surface === 'rightWall') {
            fwdY = ccw ? -1 : 1;
            inX = -1;
        }

        const cx = body.center.x + fwdX * 42 + inX * 10;
        const cy = body.center.y + fwdY * 42 + inY * 10;
        const w = fwdX !== 0 ? 64 : 78;
        const h = fwdY !== 0 ? 64 : 78;
        return new Phaser.Geom.Rectangle(cx - w / 2, cy - h / 2, w, h);
    }

    updateArachne(enemy, pBody, playerRect) {
        const sprite = enemy.sprite;
        const body = sprite.body;

        if (enemy.state === 'dead' || enemy.state === 'rising') {
            sprite.setVelocity(0, 0);
            return;
        }

        const now = this.time.now;

        if (enemy.state === 'hurt') {
            sprite.setVelocity(0, 0);
            if (now >= enemy.hurtUntil) {
                enemy.state = 'patrol';
                sprite.play('arachneWalk', true);
            }
            return;
        }

        if (enemy.state === 'attack') {
            sprite.setVelocity(0, 0);
            const curTex = sprite.texture ? sprite.texture.key : null;
            if (!this.isDead && !enemy.attackHitDone && curTex === 'arachneAttack2') {
                const slashRect = this.getArachneMeleeRect(enemy);
                if (Phaser.Geom.Intersects.RectangleToRectangle(slashRect, playerRect)) {
                    enemy.attackHitDone = true;
                    this.damagePlayer(20, body.center.x);
                }
            }
            return;
        }

        const dx = pBody.center.x - body.center.x;
        const dy = pBody.center.y - body.center.y;
        const dist = Math.hypot(dx, dy);

        // Trigger melee claw slash when Nightcrawler enters close reach
        if (!this.isDead && dist <= enemy.attackRange && now >= enemy.attackCooldownUntil) {
            enemy.state = 'attack';
            enemy.attackHitDone = false;
            sprite.setVelocity(0, 0);

            if (enemy.surface === 'ceiling') sprite.setFlipX(dx < 0);
            else if (enemy.surface === 'floor') sprite.setFlipX(dx > 0);
            else if (enemy.surface === 'leftWall') sprite.setFlipX(dy > 0);
            else if (enemy.surface === 'rightWall') sprite.setFlipX(dy < 0);

            sprite.off('animationcomplete');
            sprite.play('arachneAttack', false);
            sprite.once('animationcomplete', () => {
                if (enemy.state === 'attack' && sprite.active) {
                    enemy.state = 'patrol';
                    enemy.attackHitDone = false;
                    enemy.attackCooldownUntil = this.time.now + 750;
                    sprite.setFlipX(enemy.crawlDir < 0);
                    sprite.play('arachneWalk', true);
                }
            });
            return;
        }

        // Wall / ceiling / floor perimeter crawling
        const b = enemy.crawlBounds;
        const pad = enemy.surfaceOffset;
        const leftX = b.minX + pad;
        const rightX = b.maxX - pad;
        const topY = b.minY + pad;
        const botY = b.maxY - pad;
        const spd = enemy.crawlSpeed;

        let targetDeg = 180;
        let vx = 0;
        let vy = 0;

        if (enemy.surface === 'ceiling') {
            targetDeg = 180;
            sprite.y = topY;
            vx = enemy.crawlDir * spd;
            if (enemy.crawlDir > 0 && sprite.x >= rightX) {
                sprite.x = rightX;
                if (b.walls.rightWall) enemy.surface = 'rightWall';
                else enemy.crawlDir = -1;
            } else if (enemy.crawlDir < 0 && sprite.x <= leftX) {
                sprite.x = leftX;
                if (b.walls.leftWall) enemy.surface = 'leftWall';
                else enemy.crawlDir = 1;
            }
        } else if (enemy.surface === 'rightWall') {
            targetDeg = -90;
            sprite.x = rightX;
            vy = enemy.crawlDir * spd;
            if (enemy.crawlDir > 0 && sprite.y >= botY) {
                sprite.y = botY;
                if (b.walls.floor) enemy.surface = 'floor';
                else enemy.crawlDir = -1;
            } else if (enemy.crawlDir < 0 && sprite.y <= topY) {
                sprite.y = topY;
                if (b.walls.ceiling) enemy.surface = 'ceiling';
                else enemy.crawlDir = 1;
            }
        } else if (enemy.surface === 'floor') {
            targetDeg = 0;
            sprite.y = botY;
            vx = -enemy.crawlDir * spd;
            if (enemy.crawlDir > 0 && sprite.x <= leftX) {
                sprite.x = leftX;
                if (b.walls.leftWall) enemy.surface = 'leftWall';
                else enemy.crawlDir = -1;
            } else if (enemy.crawlDir < 0 && sprite.x >= rightX) {
                sprite.x = rightX;
                if (b.walls.rightWall) enemy.surface = 'rightWall';
                else enemy.crawlDir = 1;
            }
        } else if (enemy.surface === 'leftWall') {
            targetDeg = 90;
            sprite.x = leftX;
            vy = -enemy.crawlDir * spd;
            if (enemy.crawlDir > 0 && sprite.y <= topY) {
                sprite.y = topY;
                if (b.walls.ceiling) enemy.surface = 'ceiling';
                else enemy.crawlDir = -1;
            } else if (enemy.crawlDir < 0 && sprite.y >= botY) {
                sprite.y = botY;
                if (b.walls.floor) enemy.surface = 'floor';
                else enemy.crawlDir = 1;
            }
        }

        sprite.setVelocity(vx, vy);
        const targetRad = Phaser.Math.DegToRad(targetDeg);
        sprite.rotation = Phaser.Math.Angle.RotateTo(sprite.rotation, targetRad, 0.24);
        sprite.setFlipX(enemy.crawlDir < 0);
        if (enemy.surface === 'ceiling') body.setOffset(24, 7);
        else if (enemy.surface === 'floor') body.setOffset(24, 23);
        else if (enemy.surface === 'leftWall') body.setOffset(16, 15);
        else if (enemy.surface === 'rightWall') body.setOffset(32, 15);
        sprite.play('arachneWalk', true);
    }

    updatePeepingEye(enemy, pBody, playerRect) {
        const sprite = enemy.sprite;
        const body = sprite.body;

        if (enemy.state === 'dead' || enemy.state === 'rising') {
            sprite.setVelocity(0, 0);
            return;
        }

        const now = this.time.now;
        const dt = Math.min((now - (enemy.lastUpdateAt || now)) / 1000, 0.05);
        enemy.lastUpdateAt = now;

        const dx = pBody.center.x - body.center.x;
        const dy = pBody.center.y - body.center.y;
        const dist = Math.hypot(dx, dy);

        // Update red pupil (track Nightcrawler while alive; look in patrol direction while player is dead)
        const curTex = sprite.texture ? sprite.texture.key : 'peepEyeOpen';
        const isEyeClosed = curTex === 'peepBlink1' || curTex === 'peepBlink7';
        enemy.pupil.setVisible(!isEyeClosed);
        const lookAngle = this.isDead
            ? (enemy.patrolDir > 0 ? 0 : Math.PI)
            : Math.atan2(dy, dx);
        const pupilRadius = 5.5;
        enemy.pupil.setPosition(
            sprite.x + Math.cos(lookAngle) * pupilRadius,
            sprite.y + Math.sin(lookAngle) * pupilRadius
        );

        // Smooth phase-integrated random serpentine parameters
        if (now >= enemy.nextSlitherShiftAt) {
            enemy.nextSlitherShiftAt = now + 1500 + Math.random() * 1800;
            enemy.slitherTargetSpeed = 2.6 + Math.random() * 2.2;
            enemy.slitherTargetAmp = 0.8 + Math.random() * 0.55;
            enemy.slitherTargetBias = (Math.random() - 0.5) * 38;
        }
        enemy.slitherSpeed = Phaser.Math.Linear(enemy.slitherSpeed, enemy.slitherTargetSpeed, 0.03);
        enemy.slitherAmp = Phaser.Math.Linear(enemy.slitherAmp, enemy.slitherTargetAmp, 0.03);
        enemy.slitherBias = Phaser.Math.Linear(enemy.slitherBias, enemy.slitherTargetBias, 0.03);
        enemy.slitherPhase += dt * enemy.slitherSpeed;
        enemy.slitherPhase2 += dt * (enemy.slitherSpeed * 1.47);

        // Periodic blinking
        if (now >= enemy.nextBlinkAt && enemy.chargeUntil === 0 && enemy.tailStrikePhase === 'none') {
            enemy.nextBlinkAt = now + 2600 + Math.random() * 1600;
            sprite.play('peepBlink', true);
        }

        const tipSprite = enemy.tailSprites[enemy.tailSprites.length - 1];
        const b = enemy.bounds;

        if (enemy.state === 'hurt') {
            sprite.setVelocity(body.velocity.x * 0.92, body.velocity.y * 0.92);
            if (now >= enemy.hurtUntil) {
                enemy.state = 'patrol';
            }
        } else if (enemy.tailStrikePhase !== 'none') {
            if (enemy.tailStrikePhase === 'windup') {
                sprite.setVelocity(body.velocity.x * 0.86, body.velocity.y * 0.86);
                enemy.strikeTargetX = pBody.center.x;
                enemy.strikeTargetY = pBody.center.y;
                enemy.strikeAngle = Math.atan2(enemy.strikeTargetY - sprite.y, enemy.strikeTargetX - sprite.x);
                tipSprite.setTint(Math.floor(now / 65) % 2 === 0 ? 0xff5533 : 0xffdd55);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'lunge';
                    enemy.tailStrikeStart = now;
                    enemy.tailStrikeDuration = 180;
                    enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
                }
            } else if (enemy.tailStrikePhase === 'lunge') {
                sprite.setVelocity(Math.cos(enemy.strikeAngle) * 235, Math.sin(enemy.strikeAngle) * 200);
                tipSprite.setTint(0xff2a55);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'retract';
                    enemy.tailStrikeStart = now;
                    enemy.tailStrikeDuration = 200;
                    enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
                    tipSprite.clearTint();
                }
            } else if (enemy.tailStrikePhase === 'retract') {
                sprite.setVelocity(body.velocity.x * 0.84, body.velocity.y * 0.84);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'recover';
                    enemy.tailStrikeStart = now;
                    enemy.tailStrikeDuration = 260;
                    enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
                }
            } else if (enemy.tailStrikePhase === 'recover') {
                sprite.setVelocity(body.velocity.x * 0.9, body.velocity.y * 0.9 - 6);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'none';
                    enemy.tailStrikeCooldownUntil = now + 1450;
                    enemy.state = 'chase';
                }
            }
        } else if (enemy.chargeUntil > 0) {
            if (this.isDead) {
                enemy.chargeUntil = 0;
                sprite.clearTint();
            } else {
                sprite.setVelocity(body.velocity.x * 0.85, body.velocity.y * 0.85);
                sprite.setTint(Math.floor(now / 60) % 2 === 0 ? 0xff99cc : 0xffffff);
                if (now >= enemy.chargeUntil) {
                    enemy.chargeUntil = 0;
                    sprite.clearTint();
                    this.firePeepingProjectile(enemy);
                    enemy.nextShotAt = now + 2800;
                }
            }
        } else if (!this.isDead && dist <= enemy.tailAttackRange && now >= enemy.tailStrikeCooldownUntil) {
            enemy.state = 'attack';
            enemy.tailStrikePhase = 'windup';
            enemy.tailStrikeStart = now;
            enemy.tailStrikeDuration = 280;
            enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
            enemy.strikeTargetX = pBody.center.x;
            enemy.strikeTargetY = pBody.center.y;
            enemy.strikeAngle = Math.atan2(enemy.strikeTargetY - sprite.y, enemy.strikeTargetX - sprite.x);
        } else if (!this.isDead && dist <= enemy.detectRange) {
            enemy.state = 'chase';
            const desiredY = Phaser.Math.Clamp(pBody.center.y - 75, b.minY + 10, b.maxY);
            const toX = dx;
            const toY = desiredY - body.center.y;
            const toLen = Math.hypot(toX, toY) || 1;
            const targetVx = (toX / toLen) * enemy.chaseSpeed;
            const targetVy = (toY / toLen) * (enemy.chaseSpeed * 0.85) + Math.sin(enemy.slitherPhase) * 26;
            sprite.setVelocity(
                Phaser.Math.Linear(body.velocity.x, targetVx, 0.08),
                Phaser.Math.Linear(body.velocity.y, targetVy, 0.08)
            );

            if (now >= enemy.nextShotAt && dist >= 130) {
                enemy.chargeUntil = now + 320;
            }
        } else {
            enemy.state = 'patrol';
            if (sprite.x <= enemy.patrolMinX) enemy.patrolDir = 1;
            else if (sprite.x >= enemy.patrolMaxX) enemy.patrolDir = -1;

            const targetY = enemy.homeY + Math.sin(enemy.slitherPhase * 0.75) * 32;
            const vy = (targetY - sprite.y) * 3.5;
            sprite.setVelocity(enemy.patrolDir * enemy.patrolSpeed, vy);
        }

        // Keep flying enemy cleanly inside its room/arena bounds
        if (sprite.x < b.minX) { sprite.x = b.minX; if (body.velocity.x < 0) sprite.setVelocityX(Math.abs(body.velocity.x)); }
        if (sprite.x > b.maxX) { sprite.x = b.maxX; if (body.velocity.x > 0) sprite.setVelocityX(-Math.abs(body.velocity.x)); }
        if (sprite.y < b.minY) { sprite.y = b.minY; if (body.velocity.y < 0) sprite.setVelocityY(Math.abs(body.velocity.y)); }
        if (sprite.y > b.maxY) { sprite.y = b.maxY; if (body.velocity.y > 0) sprite.setVelocityY(-Math.abs(body.velocity.y)); }

        // Update 6-segment tail positions
        const tailCount = enemy.tailSprites.length;
        const tailLagX = Phaser.Math.Clamp(-body.velocity.x * 0.035, -10, 10);
        const phaseProgress = enemy.tailStrikeDuration > 0
            ? Phaser.Math.Clamp((now - enemy.tailStrikeStart) / enemy.tailStrikeDuration, 0, 1)
            : 1;

        const getSlitherPos = (idx) => {
            const frac = (idx + 1) / tailCount;
            const primary = Math.sin(enemy.slitherPhase - idx * 0.8) * (7 + idx * 4.2) * enemy.slitherAmp;
            const secondary = Math.cos(enemy.slitherPhase2 - idx * 1.1) * (2.5 + idx * 1.8);
            const bias = enemy.slitherBias * frac;
            const curlY = Math.cos(enemy.slitherPhase * 0.85 - idx * 0.65) * (3 + idx * 1.4);
            return {
                x: sprite.x + primary + secondary + bias + tailLagX * (idx + 1) * 0.3,
                y: sprite.y + 22 + idx * 14 + curlY
            };
        };

        const getRetractedPos = (idx) => {
            const backAngle = enemy.strikeAngle + Math.PI;
            const coilR = 10 + idx * 4.2;
            const sideArc = Math.sin(((idx + 1) / tailCount) * Math.PI) * 10;
            return {
                x: sprite.x + Math.cos(backAngle) * coilR - Math.sin(backAngle) * sideArc,
                y: sprite.y + Math.sin(backAngle) * coilR + Math.cos(backAngle) * sideArc + 6
            };
        };

        const getExtendedPos = (idx) => {
            const reach = 20 + idx * 20;
            const subtleArc = Math.sin(((idx + 1) / tailCount) * Math.PI) * 8;
            return {
                x: sprite.x + Math.cos(enemy.strikeAngle) * reach - Math.sin(enemy.strikeAngle) * subtleArc,
                y: sprite.y + Math.sin(enemy.strikeAngle) * reach + Math.cos(enemy.strikeAngle) * subtleArc
            };
        };

        let prevX = sprite.x;
        let prevY = sprite.y;

        enemy.tailSprites.forEach((ts, idx) => {
            let target;
            let followRate = 0.28;

            if (enemy.tailStrikePhase === 'windup') {
                const s = getSlitherPos(idx);
                const r = getRetractedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 2);
                target = { x: Phaser.Math.Linear(s.x, r.x, ease), y: Phaser.Math.Linear(s.y, r.y, ease) };
                followRate = 0.4;
            } else if (enemy.tailStrikePhase === 'lunge') {
                const r = getRetractedPos(idx);
                const e = getExtendedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 3);
                target = { x: Phaser.Math.Linear(r.x, e.x, ease), y: Phaser.Math.Linear(r.y, e.y, ease) };
                followRate = 0.72;
            } else if (enemy.tailStrikePhase === 'retract') {
                const e = getExtendedPos(idx);
                const r = getRetractedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 2);
                target = { x: Phaser.Math.Linear(e.x, r.x, ease), y: Phaser.Math.Linear(e.y, r.y, ease) };
                followRate = 0.55;
            } else if (enemy.tailStrikePhase === 'recover') {
                const r = getRetractedPos(idx);
                const s = getSlitherPos(idx);
                const ease = phaseProgress * phaseProgress * (3 - 2 * phaseProgress);
                target = { x: Phaser.Math.Linear(r.x, s.x, ease), y: Phaser.Math.Linear(r.y, s.y, ease) };
                followRate = 0.35;
            } else {
                target = getSlitherPos(idx);
                followRate = 0.28;
            }

            const nx = Phaser.Math.Linear(ts.x, target.x, followRate);
            const ny = Phaser.Math.Linear(ts.y, target.y, followRate);
            ts.setPosition(nx, ny);

            if (idx === tailCount - 1) {
                const tipAngle = Math.atan2(ny - prevY, nx - prevX);
                ts.setRotation(tipAngle - Math.PI / 2);
            } else {
                ts.setRotation(0);
            }

            prevX = nx;
            prevY = ny;
        });

        // Damage Nightcrawler ONLY with the tail tip during the active strike lunge
        if (!this.isDead && enemy.state !== 'hurt' && enemy.tailStrikePhase === 'lunge') {
            const tipSize = 28;
            const tipRect = new Phaser.Geom.Rectangle(
                tipSprite.x - tipSize / 2,
                tipSprite.y - tipSize / 2,
                tipSize,
                tipSize
            );
            if (Phaser.Geom.Intersects.RectangleToRectangle(tipRect, playerRect)) {
                this.damagePlayer(15, tipSprite.x);
            }
        }
    }

    updateCombatLoop() {
        this.updateEnemies();
        this.updateProjectiles();
        if (!this.isTeleporting && !this.isHurt && !this.isDead) {
            this.updateCombat();
        }
    }
}
