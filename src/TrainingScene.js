import Phaser from 'phaser';
import BasePlayerScene from './BasePlayerScene.js';

export default class TrainingScene extends BasePlayerScene {
    constructor() {
        super('TrainingScene');
    }

    preload() {
        if (!this.textures.exists('bg')) {
            this.load.image('bg', 'assets/bg.png');
        }
        this.preloadPlayerAssets();

        if (!this.textures.exists('mummyWalkSheet')) {
            this.load.image('mummyWalkSheet', 'assets/Enemies/Mummy/E1_Walking.png');
        }
        if (!this.textures.exists('mummyAttackSheet')) {
            this.load.image('mummyAttackSheet', 'assets/Enemies/Mummy/E1_Attack.png');
        }
        if (!this.textures.exists('mummyDeathSheet')) {
            this.load.image('mummyDeathSheet', 'assets/Enemies/Mummy/E1_death.png');
        }
        if (!this.textures.exists('peepingEyeSheet')) {
            this.load.image('peepingEyeSheet', 'assets/Sprites_Sheets/Peeping%20Eye.png');
        }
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

        // Vertical Walls
        this.createNeonPlatform(20, 384, 40, 768);
        this.createNeonPlatform(1004, 384, 40, 768);

        // Pillars and Small Platforms
        this.createNeonPlatform(300, 550, 150, 16);
        this.createNeonPlatform(724, 480, 150, 16);
        this.createNeonPlatform(512, 250, 60, 200);

        this.add.text(this.scale.width - 16, 16, 'SALA DE TREINAMENTO', {
            fontSize: '18px', fill: '#00ffff', fontStyle: 'bold'
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(20);

        this.playerHpBar = this.add.graphics().setScrollFactor(0).setDepth(20);
        this.playerHpText = this.add.text(this.scale.width - 16, 40, 'HP 100/100', {
            fontSize: '13px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(21);

        // === ANIMATIONS ===
        this.createPlayerAnimations();

        // === MUMMY SPRITE EXTRACTION ===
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

        // === PEEPING EYE SPRITE EXTRACTION ===
        this.extractPeepingEyeTextures();

        // === PLAYER ===
        this.setupPlayer(100, 300, this.platforms);
        this.drawPlayerHpBar();

        // === ENEMIES & PROJECTILES ===
        this.enemies = [];
        this.enemyProjectiles = [];
        this.spawnMummy(760, this.floorTop, 120, 900);
        this.spawnPeepingEye(640, 230, 170, 860);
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

        if (bgA > 10) {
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

    drawPlayerHpBar() {
        if (!this.playerHpBar) return;
        const barW = 160;
        const barH = 12;
        const barX = this.scale.width - barW - 16;
        const barY = 58;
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

    spawnMummy(x, y, patrolMinX, patrolMaxX) {
        const sprite = this.physics.add.sprite(x, y, 'mummyWalk1');
        sprite.setScale(1.6);
        sprite.setOrigin(0.5, 1);
        sprite.setDepth(5);
        sprite.setBounce(0);
        sprite.setCollideWorldBounds(true);
        sprite.body.setSize(24, 46);
        sprite.body.setOffset(20, 18);
        this.physics.add.collider(sprite, this.platforms);

        sprite.play('mummyWalk');

        const hpBar = this.add.graphics().setDepth(9);

        const enemy = {
            type: 'mummy',
            sprite,
            hpBar,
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
            attackCooldownUntil: 0
        };
        this.enemies.push(enemy);
        return enemy;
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

        // Crimson energy orb projectile texture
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

    spawnPeepingEye(x, y, patrolMinX, patrolMaxX) {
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

        const enemy = {
            type: 'peepingEye',
            sprite,
            pupil,
            tailSprites,
            hpBar,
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
            phase: Math.random() * Math.PI * 2
        };

        this.enemies.push(enemy);
        return enemy;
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
            expiresAt: this.time.now + 3500
        };

        // Destroy projectile when hitting any platform/wall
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
            const burst = this.add.circle(x, y, 9, 0xff2a6d, 0.85).setDepth(9);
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
        const attackInfo = (!this.isTeleporting && !this.isHurt) ? this.getPlayerAttackInfo() : null;

        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const proj = this.enemyProjectiles[i];
            if (proj.destroyed || !proj.sprite || !proj.sprite.active || this.time.now >= proj.expiresAt) {
                this.destroyProjectile(proj);
                this.enemyProjectiles.splice(i, 1);
                continue;
            }

            const s = proj.sprite;
            if (s.x < 0 || s.x > this.scale.width || s.y < 0 || s.y > this.scale.height) {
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
            if (Phaser.Geom.Intersects.RectangleToRectangle(sRect, playerRect)) {
                this.damagePlayer(15, s.x);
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
        const barY = body.top - 14;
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
        } else {
            sprite.setVelocityX(knockDir * 170);
        }
        sprite.setTint(0xff5555);
        this.time.delayedCall(150, () => {
            if (enemy.state !== 'dead') sprite.clearTint();
        });
    }

    killEnemy(enemy) {
        if (enemy.type === 'peepingEye') {
            this.killPeepingEye(enemy);
            return;
        }

        const sprite = enemy.sprite;
        enemy.state = 'dead';
        enemy.attackHitDone = false;
        sprite.off('animationcomplete');
        sprite.clearTint();
        sprite.setVelocity(0, 0);
        enemy.hpBar.clear();

        sprite.play('mummyDeath', false);
        sprite.once('animationcomplete', () => {
            if (enemy.state === 'dead') {
                sprite.setTexture('mummyDeath5');
            }
        });

        if (enemy.respawnTimer) enemy.respawnTimer.remove(false);
        enemy.respawnTimer = this.time.delayedCall(10000, () => {
            enemy.respawnTimer = null;
            enemy.state = 'rising';
            sprite.setVelocity(0, 0);
            sprite.play('mummyRise', false);
            sprite.once('animationcomplete', () => {
                enemy.hp = enemy.maxHp;
                enemy.lastHitAttackId = -1;
                enemy.attackHitDone = false;
                enemy.attackCooldownUntil = this.time.now + 500;
                enemy.state = 'patrol';
                sprite.play('mummyWalk', true);
            });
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

        // Visual death burst: flash ring + scatter detached tail orbs + particles
        const ring = this.add.circle(ex, ey, 16, 0x99ff33, 0.85).setDepth(9);
        this.tweens.add({
            targets: ring,
            scale: 2.8,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy()
        });

        // Scatter temporary clones of each orb/eye fragment outward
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

        // Hide live Peeping Eye parts while dead
        sprite.setVisible(false);
        enemy.pupil.setVisible(false);
        enemy.tailSprites.forEach((ts) => ts.setVisible(false));

        // Respawn after 10 seconds with smooth fade-in
        if (enemy.respawnTimer) enemy.respawnTimer.remove(false);
        enemy.respawnTimer = this.time.delayedCall(10000, () => {
            enemy.respawnTimer = null;
            enemy.hp = enemy.maxHp;
            enemy.lastHitAttackId = -1;
            enemy.state = 'rising';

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
                    enemy.state = 'patrol';
                    enemy.nextShotAt = this.time.now + 1800;
                    enemy.nextBlinkAt = this.time.now + 1600;
                }
            });
        });
    }

    damagePlayer(amount, fromX) {
        if (this.isTeleporting || this.time.now < this.playerInvulnUntil || this.playerHp <= 0) return;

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

        this.isHurt = true;
        this.playerInvulnUntil = this.time.now + 1000;

        const knockDir = this.playerBody.body.center.x >= fromX ? 1 : -1;
        this.playerBody.body.setAllowGravity(true);
        this.playerBody.setVelocity(knockDir * 240, -260);
        this.setFlip(knockDir < 0);
        this.playAnim('damage', false);

        this.time.delayedCall(280, () => {
            this.isHurt = false;
        });

        if (this.playerHp <= 0) {
            this.time.delayedCall(900, () => {
                this.playerHp = this.playerMaxHp;
                this.drawPlayerHpBar();
                this.isHurt = false;
                this.playerInvulnUntil = this.time.now + 1000;
                this.playerBody.setPosition(100, 300);
                this.playerBody.setVelocity(0, 0);
                this.playerBody.body.updateFromGameObject();
            });
        }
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
            const body = sprite.body;
            if (!body) continue;

            this.drawEnemyHpBar(enemy);

            if (enemy.type === 'peepingEye') {
                this.updatePeepingEye(enemy, pBody, playerRect);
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
                    if (Phaser.Geom.Intersects.RectangleToRectangle(attackRect, playerRect)) {
                        enemy.attackHitDone = true;
                        this.damagePlayer(20, body.center.x);
                    }
                }
                continue;
            }

            if (absDx <= enemy.attackRange && absDy <= 90) {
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

            if (absDx <= enemy.detectRange && absDy <= 180) {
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

        // Update red pupil to track Nightcrawler in real time
        const curTex = sprite.texture ? sprite.texture.key : 'peepEyeOpen';
        const isEyeClosed = curTex === 'peepBlink1' || curTex === 'peepBlink7';
        enemy.pupil.setVisible(!isEyeClosed);
        const lookAngle = Math.atan2(dy, dx);
        const pupilRadius = 5.5;
        enemy.pupil.setPosition(
            sprite.x + Math.cos(lookAngle) * pupilRadius,
            sprite.y + Math.sin(lookAngle) * pupilRadius
        );

        // Smooth phase-integrated random serpentine parameters (zero frequency-jump thrashing!)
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

        // Movement AI (hurt -> retract -> quick strike -> quick retract -> recover -> projectile -> chase -> patrol)
        if (enemy.state === 'hurt') {
            sprite.setVelocity(body.velocity.x * 0.92, body.velocity.y * 0.92);
            if (now >= enemy.hurtUntil) {
                enemy.state = 'patrol';
            }
        } else if (enemy.tailStrikePhase !== 'none') {
            if (enemy.tailStrikePhase === 'windup') {
                // Retract tail tightly while slowing & aiming toward hero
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
                // Quick forward strike toward the hero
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
                // Rapidly pull tail back after strike while braking smoothly
                sprite.setVelocity(body.velocity.x * 0.84, body.velocity.y * 0.84);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'recover';
                    enemy.tailStrikeStart = now;
                    enemy.tailStrikeDuration = 260;
                    enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
                }
            } else if (enemy.tailStrikePhase === 'recover') {
                // Smoothly relax back into serpentine floating
                sprite.setVelocity(body.velocity.x * 0.9, body.velocity.y * 0.9 - 6);
                if (now >= enemy.tailStrikeUntil) {
                    enemy.tailStrikePhase = 'none';
                    enemy.tailStrikeCooldownUntil = now + 1450;
                    enemy.state = 'chase';
                }
            }
        } else if (enemy.chargeUntil > 0) {
            // Charging to fire a projectile
            sprite.setVelocity(body.velocity.x * 0.85, body.velocity.y * 0.85);
            sprite.setTint(Math.floor(now / 60) % 2 === 0 ? 0xff99cc : 0xffffff);
            if (now >= enemy.chargeUntil) {
                enemy.chargeUntil = 0;
                sprite.clearTint();
                this.firePeepingProjectile(enemy);
                enemy.nextShotAt = now + 2800;
            }
        } else if (dist <= enemy.tailAttackRange && now >= enemy.tailStrikeCooldownUntil) {
            // Hero entered reachable area: retract tail -> quick strike -> quick retract -> resume slither
            enemy.state = 'attack';
            enemy.tailStrikePhase = 'windup';
            enemy.tailStrikeStart = now;
            enemy.tailStrikeDuration = 280;
            enemy.tailStrikeUntil = now + enemy.tailStrikeDuration;
            enemy.strikeTargetX = pBody.center.x;
            enemy.strikeTargetY = pBody.center.y;
            enemy.strikeAngle = Math.atan2(enemy.strikeTargetY - sprite.y, enemy.strikeTargetX - sprite.x);
        } else if (dist <= enemy.detectRange) {
            // Chase / hover toward Nightcrawler & fire projectiles
            enemy.state = 'chase';
            const desiredY = Phaser.Math.Clamp(pBody.center.y - 75, 95, 580);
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
            // Aerial wave patrol
            enemy.state = 'patrol';
            if (sprite.x <= enemy.patrolMinX) enemy.patrolDir = 1;
            else if (sprite.x >= enemy.patrolMaxX) enemy.patrolDir = -1;

            const targetY = enemy.homeY + Math.sin(enemy.slitherPhase * 0.75) * 32;
            const vy = (targetY - sprite.y) * 3.5;
            sprite.setVelocity(enemy.patrolDir * enemy.patrolSpeed, vy);
        }

        // Keep flying enemy cleanly inside arena bounds
        if (sprite.x < 70) { sprite.x = 70; if (body.velocity.x < 0) sprite.setVelocityX(Math.abs(body.velocity.x)); }
        if (sprite.x > this.scale.width - 70) { sprite.x = this.scale.width - 70; if (body.velocity.x > 0) sprite.setVelocityX(-Math.abs(body.velocity.x)); }
        if (sprite.y < 85) { sprite.y = 85; if (body.velocity.y < 0) sprite.setVelocityY(Math.abs(body.velocity.y)); }
        if (sprite.y > this.floorTop - 110) { sprite.y = this.floorTop - 110; if (body.velocity.y > 0) sprite.setVelocityY(-Math.abs(body.velocity.y)); }

        // Update 6-segment tail positions with smooth phase-integrated slither & crisp retract/strike/retract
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
            // Compactly coiled/retracted right behind the opposite side of the strike angle
            const backAngle = enemy.strikeAngle + Math.PI;
            const coilR = 10 + idx * 4.2;
            const sideArc = Math.sin(((idx + 1) / tailCount) * Math.PI) * 10;
            return {
                x: sprite.x + Math.cos(backAngle) * coilR - Math.sin(backAngle) * sideArc,
                y: sprite.y + Math.sin(backAngle) * coilR + Math.cos(backAngle) * sideArc + 6
            };
        };

        const getExtendedPos = (idx) => {
            // Rapid straight-out stinger thrust toward the hero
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
                // Smoothly retract from serpentine pose into compact coil
                const s = getSlitherPos(idx);
                const r = getRetractedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 2);
                target = { x: Phaser.Math.Linear(s.x, r.x, ease), y: Phaser.Math.Linear(s.y, r.y, ease) };
                followRate = 0.4;
            } else if (enemy.tailStrikePhase === 'lunge') {
                // Fast strike outward from retracted coil to full extension
                const r = getRetractedPos(idx);
                const e = getExtendedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 3);
                target = { x: Phaser.Math.Linear(r.x, e.x, ease), y: Phaser.Math.Linear(r.y, e.y, ease) };
                followRate = 0.72;
            } else if (enemy.tailStrikePhase === 'retract') {
                // Rapidly retract back from full extension to retracted coil
                const e = getExtendedPos(idx);
                const r = getRetractedPos(idx);
                const ease = 1 - Math.pow(1 - phaseProgress, 2);
                target = { x: Phaser.Math.Linear(e.x, r.x, ease), y: Phaser.Math.Linear(e.y, r.y, ease) };
                followRate = 0.55;
            } else if (enemy.tailStrikePhase === 'recover') {
                // Smoothly unfurl back into calm serpentine wave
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

            // Orient the stinger tail tip along the tail's tangent direction
            if (idx === tailCount - 1) {
                const tipAngle = Math.atan2(ny - prevY, nx - prevX);
                ts.setRotation(tipAngle - Math.PI / 2);
            } else {
                ts.setRotation(0);
            }

            prevX = nx;
            prevY = ny;
        });

        // Damage Nightcrawler ONLY with the tail tip during the active strike lunge (not idle/windup/retract or eyeball)
        if (enemy.state !== 'hurt' && enemy.tailStrikePhase === 'lunge') {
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

    update() {
        this.updateEnemies();
        this.updateProjectiles();
        if (!this.isTeleporting && !this.isHurt) {
            this.updateCombat();
        }
        this.updatePlayer();
    }
}
