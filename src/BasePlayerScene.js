import Phaser from 'phaser';

export default class BasePlayerScene extends Phaser.Scene {
    constructor(key) {
        super(key);
        this.resetPlayerState();
    }

    resetPlayerState() {
        this.isAttacking = false;
        this.isTeleporting = false;
        this.tpInputX = 0;
        this.tpInputY = 0;
        this.canDoubleJump = true;
        this.teleportDist = 200;
        this.isKickDown = false;
        this.diagKickDir = 0;
        this.diagKickSpeed = 550;
        this.isRunning = false;
        this.runDir = 0;
        this.runKickDir = 0;
        this.lastLeftTapTime = 0;
        this.lastRightTapTime = 0;
        this.prevDirLeft = false;
        this.prevDirRight = false;
        this.lastAirAttackTime = 0;
        this.intendedFlipX = false;
        this.attackId = 0;
        this.playerMaxHp = 100;
        this.playerHp = 100;
        this.isHurt = false;
        this.isDead = false;
        this.isLedgeClimbing = false;
        this.playerInvulnUntil = 0;
        this.bounceUntil = 0;
        this.roofSnapUntil = 0;
        this.tpMoveTimer = null;
        this.tpFailsafeTimer = null;
        this.padPrev = { jump: false, attack: false, bamf: false, map: false };
    }

    preloadPlayerAssets() {
        const loadImg = (key, url) => {
            if (!this.textures.exists(key)) {
                this.load.image(key, url);
            }
        };

        const loadSet = (key, path, frames, prefix) => {
            for (let i = 1; i <= frames; i++) {
                loadImg(`${key}${i}`, `assets/${path}/${prefix}${i}.png`);
            }
        };

        loadSet('idle', 'idle', 8, 'idle');
        loadSet('walk', 'walk', 6, 'walk');
        loadSet('lowered', 'lowered', 6, 'lowered');

        for (let i = 1; i <= 13; i++) {
            if (i === 7) continue;
            loadImg(`waiting${i}`, `assets/waiting/waiting${i}.png`);
        }

        loadImg('jumpUP', 'assets/jump/junpUP.png');
        loadImg('jumpStay', 'assets/jump/junpStay.png');
        loadImg('jumpDown', 'assets/jump/junpDown.png');

        loadSet('punch', 'punch', 3, 'punch');
        loadSet('flykick', 'flykick', 2, 'FlyKick');
        loadSet('punchUP', 'PunchUP', 6, 'PunchUP');
        loadSet('jumpBack', 'JumpBack', 4, 'JumpBack');
        loadSet('loweredPunch', 'loweredPunch', 2, 'loweredPunch');
        loadSet('wallPunch', 'WallPunch', 6, 'WallPunch');

        loadImg('doubleJump1', 'assets/DoubleJump/1doubleJumpUP.png');
        loadImg('doubleJump2', 'assets/DoubleJump/2rolling.png');
        loadImg('doubleJump3', 'assets/DoubleJump/3doubleJumpDown.png');

        loadImg('diagKickL', 'assets/DiagKicks/DiagKick_L.png');
        loadImg('diagKickR', 'assets/DiagKicks/DiagKick_R.png');
        loadImg('kickDown', 'assets/DownKick/KickDown.png');
        loadImg('downKickBounce', 'assets/DownKick/DownKick_Bounce.png');
        loadSet('tp', 'teleport', 9, 'a');
        loadSet('tpOut', 'teleport/bamfOUT', 9, 'a');
        loadSet('wallgrab', 'wallgreb', 2, 'WallGrab');
        loadSet('climbing', 'climbing', 6, 'climbing');
        loadSet('climbDown', 'ClimbDown', 6, 'ClimbDown');
        loadSet('roofwalk', 'RoofWalk', 6, 'RoofWalk');
        loadSet('roofstay', 'RoofStay', 6, 'RoofStay');
        loadImg('roofAttackSides1Raw', 'assets/RoofAttacks/RoofAttackSides1.png');
        loadImg('roofAttackSides2Raw', 'assets/RoofAttacks/RoofAttackSides2.png');
        loadImg('roofAttackDown1', 'assets/RoofAttacks/RoofAttackDown1.png');
        loadImg('roofAttackDown2', 'assets/RoofAttacks/RoofAttackDown2.png');
        loadSet('crawling', 'crawling', 6, 'climbing');
        loadSet('damage', 'damage', 1, 'damage');
        loadImg('dead1', 'assets/Dead/dead1.png');
        loadImg('dead2', 'assets/Dead/dead2.png');
        loadImg('dead3', 'assets/Dead/dead3.png');
        loadImg('dead4', 'assets/Dead/dead.png');
        loadImg('subir2', 'assets/subir/subir2.png');
        loadImg('subir3', 'assets/subir/subir3.png');
        loadImg('runKick1Raw', 'assets/RunKick/Run_Kick1.png');
        loadImg('runKick2', 'assets/RunKick/Run_Kick2.png');
        loadImg('runKick3', 'assets/RunKick/Run_Kick3.png');
        loadImg('runKick4', 'assets/RunKick/Run_Kick4.png');
        loadImg('runKick6Raw', 'assets/RunKick/Run_Kick6.png');
    }

    createSafeAnim(key, framesKey, count, rate = 12, repeat = -1) {
        if (this.anims.exists(key)) return;
        this.anims.create({
            key,
            frames: Array.from({ length: count }, (_, i) => ({ key: `${framesKey}${i + 1}` })),
            frameRate: rate,
            repeat
        });
    }

    createPlayerAnimations() {
        if (!this.anims.exists('waiting')) {
            const waitingFrames = [];
            for (let i = 1; i <= 13; i++) {
                if (i !== 7) waitingFrames.push({ key: `waiting${i}` });
            }
            this.anims.create({ key: 'waiting', frames: waitingFrames, frameRate: 10, repeat: -1 });
        }

        this.createSafeAnim('idle', 'idle', 8);
        this.createSafeAnim('walk', 'walk', 6);
        this.createSafeAnim('run', 'walk', 6, 20, -1);
        this.createSafeAnim('punch', 'punch', 3, 15, 0);
        this.createSafeAnim('flykick', 'flykick', 2, 10, 0);
        this.createSafeAnim('punchUP', 'punchUP', 6, 15, 0);
        this.createSafeAnim('jumpBack', 'jumpBack', 4, 10, 0);
        this.createSafeAnim('doubleJump', 'doubleJump', 3, 12, 0);
        this.createSafeAnim('loweredPunch', 'loweredPunch', 2, 10, 0);
        this.createSafeAnim('wallPunch', 'wallPunch', 6, 15, 0);
        this.createSafeAnim('lowered', 'lowered', 6);
        this.createSafeAnim('tp', 'tp', 9, 24, 0);
        this.createSafeAnim('tpOut', 'tpOut', 9, 28, 0);
        if (!this.anims.exists('tpLeave')) {
            this.anims.create({
                key: 'tpLeave',
                frames: [
                    { key: 'tp5' },
                    { key: 'tp6' },
                    { key: 'tp7' },
                    { key: 'tp8' },
                    { key: 'tp9' }
                ],
                frameRate: 24,
                repeat: 0
            });
        }
        this.createSafeAnim('wallgrab', 'wallgrab', 2, 8);
        this.createSafeAnim('climbing', 'climbing', 6, 12);
        this.createSafeAnim('climbDown', 'climbDown', 6, 12);
        this.createSafeAnim('roofwalk', 'roofwalk', 6, 12);
        this.createSafeAnim('roofstay', 'roofstay', 6, 10);
        this.createSafeAnim('crawling', 'crawling', 6, 12);
        this.createSafeAnim('damage', 'damage', 1, 10, 0);
        this.createSafeAnim('dead', 'dead', 4, 7, 0);

        // Pre-rotate Run_Kick1.png (+45°) and Run_Kick6.png (-45°) onto tightly cropped transparent canvases
        this.createRotatedTexture('runKick1Raw', 'runKick1', 45);
        this.createRotatedTexture('runKick6Raw', 'runKick6', -45);
        // Pre-flip RoofAttackSides frames vertically so hands grip the ceiling at y=0
        this.createFlippedYTexture('roofAttackSides1Raw', 'roofAttackSides1');
        this.createFlippedYTexture('roofAttackSides2Raw', 'roofAttackSides2');

        this.createSafeAnim('roofAttackSides', 'roofAttackSides', 2, 10, 0);
        this.createSafeAnim('roofAttackDown', 'roofAttackDown', 2, 10, 0);
        if (!this.anims.exists('runKick')) {
            this.anims.create({
                key: 'runKick',
                frames: [
                    { key: 'runKick1' },
                    { key: 'runKick2' },
                    { key: 'runKick3' },
                    { key: 'runKick4' },
                    { key: 'runKick6' },
                    { key: 'runKick6' },
                    { key: 'runKick6' },
                    { key: 'runKick6' }
                ],
                frameRate: 14,
                repeat: 0
            });
        }
    }

    createRotatedTexture(srcKey, destKey, angleDeg) {
        if (this.textures.exists(destKey) || !this.textures.exists(srcKey)) return;
        const srcImg = this.textures.get(srcKey).getSourceImage();
        const size = Math.ceil(Math.hypot(srcImg.width, srcImg.height)) + 4;

        const tmp = document.createElement('canvas');
        tmp.width = size;
        tmp.height = size;
        const tCtx = tmp.getContext('2d', { willReadFrequently: true });
        tCtx.imageSmoothingEnabled = false;
        tCtx.translate(size / 2, size / 2);
        tCtx.rotate(Phaser.Math.DegToRad(angleDeg));
        tCtx.drawImage(srcImg, -srcImg.width / 2, -srcImg.height / 2);

        const data = tCtx.getImageData(0, 0, size, size).data;
        let minX = size, minY = size, maxX = -1, maxY = -1;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (data[(y * size + x) * 4 + 3] > 10) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY) return;

        const w = maxX - minX + 1;
        const h = maxY - minY + 1;
        const canvasTex = this.textures.createCanvas(destKey, w, h);
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, minX, minY, w, h, 0, 0, w, h);
        canvasTex.refresh();
    }

    createFlippedYTexture(srcKey, destKey) {
        if (this.textures.exists(destKey) || !this.textures.exists(srcKey)) return;
        const srcImg = this.textures.get(srcKey).getSourceImage();
        const canvasTex = this.textures.createCanvas(destKey, srcImg.width, srcImg.height);
        const ctx = canvasTex.getContext();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(0, srcImg.height);
        ctx.scale(1, -1);
        ctx.drawImage(srcImg, 0, 0);
        canvasTex.refresh();
    }

    setupPlayer(spawnX, spawnY, platforms) {
        this.resetPlayerState();

        // 1) Physics body: invisible rectangle, stable hitbox
        this.playerBody = this.physics.add.sprite(spawnX, spawnY, '__DEFAULT');
        this.playerBody.setVisible(false);
        this.playerBody.setBounce(0);
        this.playerBody.setCollideWorldBounds(true);
        this.playerBody.body.setSize(42, 72);
        this.playerBody.body.setOffset(0, 0);

        // 2) Visual sprite: follows physics body
        this.playerVisual = this.add.sprite(spawnX, spawnY, 'idle1');
        this.playerVisual.setScale(1.2);
        this.playerVisual.setOrigin(1, 1);
        this.playerVisual.setDepth(10);

        if (platforms) {
            this.physics.add.collider(this.playerBody, platforms);
        }

        this.player = this.playerBody;

        // === INPUT ===
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyQ = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
        this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.keyX = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);

        this.keyD.on('down', () => this.handleJump());
        this.keyS.on('down', () => this.handleAttack());
        this.keyX.on('down', () => this.handleAttack());
        this.keyA.on('down', () => this.handleTeleport());
        this.keyQ.on('down', () => this.handleTeleport());
    }

    isOnGround() {
        return this.playerBody.body.blocked.down || this.playerBody.body.touching.down;
    }

    playAnim(key, ignoreIfPlaying = true) {
        this.playerVisual.play(key, ignoreIfPlaying);
    }

    setTex(key) {
        if (this.playerVisual.anims && this.playerVisual.anims.isPlaying) {
            this.playerVisual.anims.stop();
        }
        this.playerVisual.setTexture(key);
    }

    setFlip(flip) {
        this.playerVisual.setFlipX(flip);
    }

    getActiveGamepad() {
        if (!this.input || !this.input.gamepad) return null;
        return this.input.gamepad.pad1 || this.input.gamepad.getPad(0) || null;
    }

    getDirInput() {
        let left = this.cursors.left.isDown;
        let right = this.cursors.right.isDown;
        let up = this.cursors.up.isDown;
        let down = this.cursors.down.isDown;

        const pad = this.getActiveGamepad();
        if (pad && pad.connected) {
            const ax = pad.axes.length > 0 ? pad.axes[0].getValue() : 0;
            const ay = pad.axes.length > 1 ? pad.axes[1].getValue() : 0;
            if (pad.left || ax < -0.35) left = true;
            if (pad.right || ax > 0.35) right = true;
            if (pad.up || ay < -0.35) up = true;
            if (pad.down || ay > 0.35) down = true;
        }

        return { left, right, up, down };
    }

    pollGamepadActions() {
        const pad = this.getActiveGamepad();
        if (!pad || !pad.connected) {
            this.padPrev = { jump: false, attack: false, bamf: false, map: false };
            return;
        }

        // SNES standard gamepad layout (W3C standard mapping: 0=B, 1=A, 2=Y, 8=Select)
        const isPressed = (idx) => !!(pad.buttons[idx] && pad.buttons[idx].pressed);
        const cur = {
            jump: isPressed(0),    // Botão B (SNES)
            attack: isPressed(2),  // Botão Y (SNES)
            bamf: isPressed(1),    // Botão A (SNES)
            map: isPressed(8)      // Select (SNES)
        };

        const prev = this.padPrev || { jump: false, attack: false, bamf: false, map: false };

        if (cur.jump && !prev.jump) this.handleJump();
        if (cur.attack && !prev.attack) this.handleAttack();
        if (cur.bamf && !prev.bamf) this.handleTeleport();
        if (cur.map && !prev.map && typeof this.onToggleMap === 'function') this.onToggleMap();

        this.padPrev = cur;
    }

    findSolidAt(x, y) {
        if (!this.platforms) return null;
        const children = this.platforms.getChildren();
        for (let i = 0; i < children.length; i++) {
            const b = children[i].body;
            if (!b) continue;
            if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) {
                return b;
            }
        }
        return null;
    }

    findCeilingSolidAbove(maxGap = 6) {
        const pBody = this.playerBody && this.playerBody.body;
        if (!pBody) return null;
        const probeY = pBody.top - maxGap;
        const centerSolid = this.findSolidAt(pBody.center.x, probeY);
        if (centerSolid) return centerSolid;
        const leftSolid = this.findSolidAt(pBody.left + 8, probeY);
        const rightSolid = this.findSolidAt(pBody.right - 8, probeY);
        return (leftSolid && rightSolid) ? leftSolid : null;
    }

    hasRealCeiling() {
        const pBody = this.playerBody && this.playerBody.body;
        if (!pBody) return false;
        if (!pBody.blocked.up && this.time.now >= this.roofSnapUntil) return false;
        return this.findCeilingSolidAbove(6) !== null;
    }

    startLedgeClimb(wallSide, wallSolid) {
        if (this.isLedgeClimbing) return;
        const pBody = this.playerBody.body;

        this.playerVisual.off('animationcomplete');
        this.isLedgeClimbing = true;
        this.isAttacking = false;
        this.isKickDown = false;
        this.diagKickDir = 0;
        this.isRunning = false;
        this.runDir = 0;
        this.runKickDir = 0;
        this.lastAirAttackTime = 0;
        this.bounceUntil = 0;
        this.canDoubleJump = true;

        pBody.setSize(42, 72);
        pBody.setOffset(0, 0);
        pBody.setAllowGravity(false);
        this.playerBody.setVelocity(0, 0);

        this.intendedFlipX = wallSide < 0;
        this.setFlip(wallSide < 0);
        this.setTex('subir2');

        const offX = pBody.offset.x - this.playerBody.displayOriginX;
        const offY = pBody.offset.y - this.playerBody.displayOriginY;
        const targetBodyCenterX = wallSide < 0 ? wallSolid.right - 22 : wallSolid.left + 22;
        const targetX = targetBodyCenterX - (offX + pBody.halfWidth);
        const targetY = wallSolid.top - (offY + pBody.height);

        const startX = this.playerBody.x;
        const startY = this.playerBody.y;

        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 160,
            ease: 'Quad.easeOut',
            onUpdate: (tween) => {
                if (!this.playerBody || !this.playerBody.body) return;
                const t = tween.getValue();
                if (t < 0.5) {
                    const p = t / 0.5;
                    this.playerBody.x = Phaser.Math.Linear(startX, startX + wallSide * 8, p);
                    this.playerBody.y = Phaser.Math.Linear(startY, targetY, p);
                    this.setTex('subir2');
                } else {
                    const p = (t - 0.5) / 0.5;
                    this.playerBody.x = Phaser.Math.Linear(startX + wallSide * 8, targetX, p);
                    this.playerBody.y = targetY;
                    this.setTex('subir3');
                }
                this.playerBody.body.updateFromGameObject();
            },
            onComplete: () => {
                if (!this.playerBody || !this.playerBody.body) return;
                this.playerBody.x = targetX;
                this.playerBody.y = targetY;
                this.playerBody.body.updateFromGameObject();
                this.playerBody.body.setAllowGravity(true);
                this.isLedgeClimbing = false;
            }
        });
    }

    updatePlayer() {
        this.pollGamepadActions();

        if (this.isDead) {
            const pBody = this.playerBody.body;
            pBody.setAllowGravity(true);
            if (this.isOnGround()) {
                const vx = pBody.velocity.x;
                this.playerBody.setVelocityX(Math.abs(vx) < 10 ? 0 : vx * 0.8);
            }
            const visualBottomY = this.playerBody.y + (pBody.offset.y - this.playerBody.displayOriginY) + pBody.height;
            const deadYOffset = (this.playerVisual.texture && this.playerVisual.texture.key === 'dead4') ? 4 : 0;
            this.playerVisual.setAlpha(1);
            this.playerVisual.setAngle(0);
            this.playerVisual.setOrigin(0.5, 1);
            this.playerVisual.x = pBody.x + pBody.halfWidth;
            this.playerVisual.y = visualBottomY + deadYOffset;
            return;
        }

        if (this.time.now < this.playerInvulnUntil) {
            this.playerVisual.setAlpha(Math.floor(this.time.now / 70) % 2 === 0 ? 0.4 : 1);
        } else {
            this.playerVisual.setAlpha(1);
        }

        const dir = this.getDirInput();

        if (this.isTeleporting) {
            // Keep capturing directional input during the 150ms BAMF windup (prevents 3-key ghosting drops)
            if (dir.left) this.tpInputX = -1;
            else if (dir.right) this.tpInputX = 1;
            if (dir.up) this.tpInputY = -1;
            else if (dir.down) this.tpInputY = 1;
            return;
        }

        if (this.isLedgeClimbing) {
            const pBody = this.playerBody.body;
            this.playerVisual.setOrigin(0.5, 1);
            this.playerVisual.x = pBody.x + pBody.halfWidth;
            this.playerVisual.y = pBody.y + pBody.height;
            return;
        }

        if (this.isHurt) {
            const pBody = this.playerBody.body;
            this.playerVisual.setOrigin(0.5, 1);
            this.playerVisual.x = pBody.x + pBody.halfWidth;
            this.playerVisual.y = pBody.y + pBody.height;
            return;
        }

        this.playerVisual.setAngle(0);

        const isL = dir.left;
        const isR = dir.right;
        const isU = dir.up;
        const isD = dir.down;

        // Double-tap forward detection for running (keyboard + gamepad)
        const justPressedL = isL && !this.prevDirLeft;
        const justPressedR = isR && !this.prevDirRight;
        this.prevDirLeft = isL;
        this.prevDirRight = isR;

        if (justPressedL) {
            if (this.time.now - this.lastLeftTapTime <= 300) {
                this.isRunning = true;
                this.runDir = -1;
            }
            this.lastLeftTapTime = this.time.now;
        }
        if (justPressedR) {
            if (this.time.now - this.lastRightTapTime <= 300) {
                this.isRunning = true;
                this.runDir = 1;
            }
            this.lastRightTapTime = this.time.now;
        }

        // Keep running as long as the run direction stays held (and opposite/down aren't pressed)
        if (this.isRunning) {
            const holdingRunDir = (this.runDir < 0 && isL && !isR) || (this.runDir > 0 && isR && !isL);
            if (!holdingRunDir || (this.isOnGround() && isD)) {
                this.isRunning = false;
                this.runDir = 0;
            }
        }

        if (isL) this.intendedFlipX = true;
        else if (isR) this.intendedFlipX = false;

        const isLateral = isL || isR;
        const pBody = this.playerBody.body;

        const onGround = this.isOnGround();
        const onWall = (pBody.blocked.left || pBody.blocked.right) && !onGround;
        let isGrabbing = false;
        let isRoofGrabbing = false;

        pBody.setAllowGravity(true);

        // 1. WALL LOGIC
        const isWallPunching = this.isAttacking && (pBody.blocked.left || pBody.blocked.right) &&
            (this.playerVisual.anims && this.playerVisual.anims.currentAnim && this.playerVisual.anims.currentAnim.key === 'wallPunch');

        if ((onWall && !this.isAttacking && !this.isKickDown && this.diagKickDir === 0) || isWallPunching) {
            const isPushing = (pBody.blocked.left && isL) ||
                (pBody.blocked.right && isR);

            if (isPushing || isWallPunching) {
                isGrabbing = true;
                const wallSide = pBody.blocked.left ? -1 : 1;
                pBody.setAllowGravity(false);
                this.playerBody.setVelocityY(0);
                this.setFlip(pBody.blocked.left);
                this.playerBody.setVelocityX(wallSide * 20);

                if (!isWallPunching) {
                    if (isU) {
                        // Check if climbing over a corner ledge onto a horizontal floor (never through a ceiling or out of world top)
                        const probeX = wallSide < 0 ? pBody.left - 8 : pBody.right + 8;
                        const wallSolid =
                            this.findSolidAt(probeX, pBody.top + 8) ||
                            this.findSolidAt(probeX, pBody.top + 22) ||
                            this.findSolidAt(probeX, pBody.center.y);
                        if (
                            wallSolid &&
                            !pBody.blocked.up &&
                            wallSolid.top >= this.physics.world.bounds.top + 48 &&
                            pBody.top <= wallSolid.top + 16
                        ) {
                            const clearAboveLedge =
                                !this.findSolidAt(pBody.center.x, wallSolid.top - 12) &&
                                !this.findSolidAt(probeX, wallSolid.top - 12) &&
                                !this.findSolidAt(probeX, wallSolid.top - 48) &&
                                !this.findSolidAt(probeX + wallSide * 24, wallSolid.top - 36);
                            if (clearAboveLedge) {
                                this.startLedgeClimb(wallSide, wallSolid);
                                return;
                            }
                        }

                        // Avoid snagging on vertical wall seams when there is no real ceiling above center
                        if (pBody.blocked.up && !this.findSolidAt(pBody.center.x, pBody.top - 6)) {
                            this.playerBody.x -= wallSide * 1.5;
                            pBody.updateFromGameObject();
                        }

                        this.playerBody.setVelocityY(-160);
                        this.playAnim('climbing');
                    } else if (isD) {
                        this.playerBody.setVelocityY(160);
                        this.playAnim('climbDown');
                    } else {
                        this.playerBody.setVelocityY(0);
                        this.playAnim('wallgrab');
                    }
                }
            }
        }

        // 2. ROOF LOGIC (only when a REAL solid ceiling exists directly above the player's body)
        const activeAnimKey = (this.playerVisual.anims && this.playerVisual.anims.currentAnim)
            ? this.playerVisual.anims.currentAnim.key
            : null;
        const isRoofAttacking = this.isAttacking &&
            (activeAnimKey === 'roofAttackSides' || activeAnimKey === 'roofAttackDown');
        const isJumpFlipAnim = this.isAttacking &&
            (activeAnimKey === 'doubleJump' || activeAnimKey === 'jumpBack');
        const hasRealCeiling = this.hasRealCeiling();

        if (hasRealCeiling && isU && ((!this.isAttacking && !this.isKickDown && this.diagKickDir === 0) || isRoofAttacking || isJumpFlipAnim)) {
            if (isJumpFlipAnim) {
                this.playerVisual.off('animationcomplete');
                this.isAttacking = false;
            }
            isRoofGrabbing = true;
            pBody.setAllowGravity(false);
            this.playerBody.setVelocityY(-50);

            if (isRoofAttacking) {
                this.playerBody.setVelocityX(0);
            } else if (isL) {
                this.playerBody.setVelocityX(-160);
                this.setFlip(true);
                this.playAnim('roofwalk');
            } else if (isR) {
                this.playerBody.setVelocityX(160);
                this.setFlip(false);
                this.playAnim('roofwalk');
            } else {
                this.playerBody.setVelocityX(0);
                this.playAnim('roofstay');
                this.setFlip(this.intendedFlipX);
            }
        } else if (isRoofAttacking) {
            this.playerVisual.off('animationcomplete');
            this.isAttacking = false;
        }

        if (onGround) {
            this.canDoubleJump = true;
            this.isKickDown = false;
            this.lastAirAttackTime = 0;

            if (this.diagKickDir !== 0) {
                this.diagKickDir = 0;
                this.isAttacking = false;
                this.playerBody.setVelocityX(0);
                this.setFlip(this.intendedFlipX);
                if (isLateral) this.playAnim(this.isRunning ? 'run' : 'walk');
                else this.playAnim('idle');
            } else if (this.isAttacking && this.runKickDir === 0) {
                this.playerBody.setVelocityX(0);
            }
        } else if (
            this.diagKickDir === 0 &&
            this.lastAirAttackTime > 0 &&
            (this.time.now - this.lastAirAttackTime) <= 200 &&
            isD && (isL !== isR)
        ) {
            this.startDiagKick(isL ? -1 : 1);
        }

        if (this.runKickDir !== 0) {
            const hitWall = (this.runKickDir < 0 && pBody.blocked.left) ||
                (this.runKickDir > 0 && pBody.blocked.right);
            if (hitWall) {
                this.playerBody.setVelocityX(0);
            } else {
                this.playerBody.setVelocityX(this.runKickDir * 520);
            }
            this.setFlip(this.runKickDir < 0);
        } else if (this.diagKickDir !== 0) {
            const hitWall = (this.diagKickDir < 0 && pBody.blocked.left) ||
                (this.diagKickDir > 0 && pBody.blocked.right);
            if (hitWall) {
                this.diagKickDir = 0;
                this.isAttacking = false;
                this.setFlip(this.intendedFlipX);
            } else {
                pBody.setAllowGravity(false);
                this.diagKickSpeed = Math.min(this.diagKickSpeed + 40, 1600);
                this.playerBody.setVelocity(this.diagKickDir * this.diagKickSpeed, this.diagKickSpeed);
                this.setFlip(false);
                this.setTex(this.diagKickDir < 0 ? 'diagKickL' : 'diagKickR');
            }
        } else if (this.isKickDown) {
            pBody.setAllowGravity(true);
            const newVy = Math.min(Math.max(this.playerBody.body.velocity.y, 0) + 40, 1600);
            this.playerBody.setVelocityY(newVy);
            this.setTex('kickDown');
        } else if (!this.isAttacking && !isGrabbing && !isRoofGrabbing) {
            const isDown = isD;
            const isLeft = isL;
            const isRight = isR;

            if (onGround && isDown && (isLeft || isRight)) {
                const speed = 150;
                if (isLeft) {
                    this.playerBody.setVelocityX(-speed);
                    this.setFlip(true);
                } else {
                    this.playerBody.setVelocityX(speed);
                    this.setFlip(false);
                }
                this.playAnim('crawling');
                this.playerBody.body.setSize(42, 36);
                this.playerBody.body.setOffset(0, 36);
            } else if (isLeft) {
                const moveSpeed = (this.isRunning && this.runDir < 0) ? 460 : 280;
                this.playerBody.setVelocityX(-moveSpeed);
                this.setFlip(true);
                this.playerBody.body.setSize(42, 72);
                this.playerBody.body.setOffset(0, 0);
                if (onGround) this.playAnim(this.isRunning && this.runDir < 0 ? 'run' : 'walk');
            } else if (isRight) {
                const moveSpeed = (this.isRunning && this.runDir > 0) ? 460 : 280;
                this.playerBody.setVelocityX(moveSpeed);
                this.setFlip(false);
                this.playerBody.body.setSize(42, 72);
                this.playerBody.body.setOffset(0, 0);
                if (onGround) this.playAnim(this.isRunning && this.runDir > 0 ? 'run' : 'walk');
            } else {
                this.playerBody.setVelocityX(0);
                if (onGround) {
                    if (isU) {
                        this.playerBody.body.setSize(42, 72);
                        this.playerBody.body.setOffset(0, 0);
                        this.playAnim('waiting');
                    } else if (isDown) {
                        this.playAnim('lowered');
                        this.playerBody.body.setSize(42, 36);
                        this.playerBody.body.setOffset(0, 36);
                    } else {
                        this.playAnim('idle');
                        this.playerBody.body.setSize(42, 72);
                        this.playerBody.body.setOffset(0, 0);
                    }
                }
            }
        }

        if (!onGround && !this.isAttacking && !this.isKickDown && this.diagKickDir === 0 && !isGrabbing && !isRoofGrabbing) {
            if (this.time.now < this.bounceUntil) {
                this.setTex('downKickBounce');
            } else {
                const vy = this.playerBody.body.velocity.y;
                if (vy < -150) this.setTex('jumpUP');
                else if (vy > 150) this.setTex('jumpDown');
                else this.setTex('jumpStay');
            }
        }

        // === FINAL VISUAL SYNC ===
        const fLeft = this.playerVisual.flipX;
        let tOriginX = fLeft ? 0 : 1;
        const cAnim = (this.playerVisual.anims && this.playerVisual.anims.currentAnim) ? this.playerVisual.anims.currentAnim.key : null;
        const cTex = this.playerVisual.texture.key;

        if (cAnim === 'loweredPunch' || cAnim === 'punch' || cAnim === 'runKick' || cAnim === 'roofAttackDown' ||
            cTex === 'diagKickL' || cTex === 'diagKickR' || cTex === 'kickDown' || cTex === 'downKickBounce') {
            tOriginX = 0.5;
        } else if (cAnim === 'roofAttackSides') {
            tOriginX = fLeft ? 1 : 0;
        }

        this.playerVisual.setOrigin(tOriginX, 1);

        if (tOriginX === 0.5) {
            this.playerVisual.x = pBody.x + pBody.halfWidth;
        } else if (cAnim === 'roofAttackSides') {
            this.playerVisual.x = fLeft ? (pBody.x + pBody.width) : pBody.x;
        } else {
            this.playerVisual.x = fLeft ? pBody.x : (pBody.x + pBody.width);
            if (cAnim === 'waiting') {
                const shift = 10;
                this.playerVisual.x += fLeft ? -shift : shift;
            }
        }

        // Compute exact top/bottom from playerBody.y + current offset so resizing hitbox never flashes 1 frame off
        const visualTopY = this.playerBody.y + (pBody.offset.y - this.playerBody.displayOriginY);
        const visualBottomY = visualTopY + pBody.height;

        if (isRoofGrabbing) {
            this.playerVisual.y = visualTopY;
            this.playerVisual.setOrigin(tOriginX, 0);
        } else {
            this.playerVisual.y = visualBottomY;
            this.playerVisual.setOrigin(tOriginX, 1);
        }
    }

    handleJump() {
        if (this.isTeleporting || this.isHurt || this.isDead || this.isLedgeClimbing || this.playerHp <= 0) return;
        this.bounceUntil = 0;
        const onGround = this.isOnGround();
        const pBody = this.playerBody.body;
        const facingLeft = this.playerVisual.flipX;
        const onWall = (pBody.blocked.left || pBody.blocked.right) && !onGround;

        const dir = this.getDirInput();
        const isMovingBack = (facingLeft && dir.right) ||
            (!facingLeft && dir.left);

        if (onGround && dir.up && !dir.left && !dir.right) {
            this.playerBody.setVelocityY(-550);
            this.playerBody.setVelocityX(0);
            this.playAttack('jumpBack');
            return;
        }

        if ((onGround || onWall) && isMovingBack) {
            this.playerBody.setVelocityY(-550);
            this.playerBody.setVelocityX(facingLeft ? 400 : -400);
            this.playAttack('jumpBack');
            if (onWall) this.canDoubleJump = true;
            return;
        }

        if (onGround) {
            this.playerBody.setVelocityY(-650);
        } else if (this.canDoubleJump) {
            this.diagKickDir = 0;
            this.isKickDown = false;
            this.lastAirAttackTime = 0;
            this.setFlip(this.intendedFlipX);
            this.playerBody.setVelocityY(-550);
            this.canDoubleJump = false;
            this.playAttack('doubleJump');
        }
    }

    startDiagKick(dir) {
        this.playerVisual.off('animationcomplete');
        this.attackId++;
        this.bounceUntil = 0;
        this.isKickDown = false;
        this.isAttacking = true;
        this.lastAirAttackTime = 0;
        this.diagKickDir = dir;
        this.diagKickSpeed = 550;
        this.intendedFlipX = dir < 0;
        this.setFlip(false);
        this.setTex(dir < 0 ? 'diagKickL' : 'diagKickR');
        this.playerBody.setVelocity(dir * this.diagKickSpeed, this.diagKickSpeed);
    }

    startRunKick() {
        this.playerVisual.off('animationcomplete');
        this.attackId++;
        this.bounceUntil = 0;
        this.isKickDown = false;
        this.diagKickDir = 0;
        this.isAttacking = true;
        this.runKickDir = this.runDir || (this.intendedFlipX ? -1 : 1);
        this.setFlip(this.runKickDir < 0);
        this.playerBody.body.setSize(42, 72);
        this.playerBody.body.setOffset(0, 0);
        this.playerBody.setVelocityX(this.runKickDir * 520);
        this.playAnim('runKick', false);
        this.playerVisual.once('animationcomplete', () => {
            this.runKickDir = 0;
            this.isAttacking = false;
        });
    }

    handleAttack() {
        if (this.isTeleporting || this.isHurt || this.isDead || this.isLedgeClimbing || this.playerHp <= 0) return;
        const currentAnim = this.playerVisual.anims && this.playerVisual.anims.currentAnim
            ? this.playerVisual.anims.currentAnim.key
            : null;
        const isJumpAnim = this.isAttacking && this.playerVisual.anims && this.playerVisual.anims.isPlaying &&
            (currentAnim === 'doubleJump' || currentAnim === 'jumpBack');
        if ((this.isAttacking && !isJumpAnim) || this.isKickDown || this.diagKickDir !== 0 || this.runKickDir !== 0) return;

        const physicallyOnGround = this.playerBody.body.blocked.down || this.playerBody.body.touching.down;

        const dir = this.getDirInput();
        const isLeft = dir.left;
        const isRight = dir.right;
        const isDown = dir.down;
        const isUp = dir.up;
        const onWall = (this.playerBody.body.blocked.left || this.playerBody.body.blocked.right) && !physicallyOnGround;

        if (!physicallyOnGround) {
            if (this.hasRealCeiling() && isUp && !isDown) {
                this.lastAirAttackTime = 0;
                this.playerBody.setVelocityX(0);
                if (isLeft !== isRight) {
                    const faceLeft = isLeft;
                    this.intendedFlipX = faceLeft;
                    this.setFlip(faceLeft);
                    this.playAttack('roofAttackSides');
                } else {
                    this.playAttack('roofAttackDown');
                }
                return;
            }

            this.lastAirAttackTime = this.time.now;

            if (isDown && (isLeft !== isRight)) {
                this.startDiagKick(isLeft ? -1 : 1);
                return;
            }

            if (isDown) {
                this.playerVisual.off('animationcomplete');
                this.attackId++;
                this.bounceUntil = 0;
                this.isAttacking = false;
                this.isKickDown = true;
                this.playerBody.body.setAllowGravity(true);
                this.playerBody.setVelocityX(0);
                if (this.playerBody.body.velocity.y < 180) {
                    this.playerBody.setVelocityY(180);
                }
                return;
            }

            if (onWall) {
                this.playAttack('wallPunch');
                return;
            }

            if (isLeft) {
                this.intendedFlipX = true;
                this.setFlip(true);
            } else if (isRight) {
                this.intendedFlipX = false;
                this.setFlip(false);
            }
            this.playAttack('flykick');
        } else {
            if (this.isRunning && !isUp && !isDown) {
                this.startRunKick();
            } else if (isUp) {
                this.playAttack('punchUP');
            } else if (isDown) {
                this.playAttack('loweredPunch');
            } else {
                this.playAttack('punch');
            }
        }
    }

    playAttack(animKey) {
        this.playerVisual.off('animationcomplete');
        this.attackId++;
        this.bounceUntil = 0;
        this.isAttacking = true;
        this.playAnim(animKey, false);
        this.playerVisual.once('animationcomplete', () => {
            this.isAttacking = false;
        });
    }

    // Override in subclasses for world-aware teleport clamping
    resolveTeleportTarget(fromX, fromY, dx, dy) {
        const pBody = this.playerBody.body;
        const bottomOffset = (pBody.offset.y - this.playerBody.displayOriginY) + pBody.height;
        const topOffset = pBody.offset.y - this.playerBody.displayOriginY;
        const bounds = this.physics.world.bounds;
        const minTopY = this.ceilingBottom !== undefined ? this.ceilingBottom : bounds.top;
        const maxY = (this.floorTop !== undefined ? this.floorTop : bounds.bottom) - bottomOffset;
        const minY = Math.max(minTopY - topOffset, minTopY + this.playerBody.displayOriginY);

        return {
            x: Phaser.Math.Clamp(fromX + dx, bounds.left + 32, bounds.right - 32),
            y: Phaser.Math.Clamp(fromY + dy, minY, maxY)
        };
    }

    handleTeleport() {
        if (this.isTeleporting || this.isHurt || this.isDead || this.isLedgeClimbing || this.playerHp <= 0) return;
        this.playerVisual.off('animationcomplete');
        this.diagKickDir = 0;
        this.runKickDir = 0;
        this.isRunning = false;
        this.runDir = 0;
        this.isKickDown = false;
        this.lastAirAttackTime = 0;
        this.bounceUntil = 0;
        this.isAttacking = false;
        this.setFlip(this.intendedFlipX);
        this.isTeleporting = true;
        this.playerBody.body.setAllowGravity(false);
        this.playerBody.setVelocity(0, 0);

        const dir = this.getDirInput();
        this.tpInputX = dir.left ? -1 : (dir.right ? 1 : 0);
        this.tpInputY = dir.up ? -1 : (dir.down ? 1 : 0);

        const startX = this.playerBody.x;
        const startY = this.playerBody.y;
        const pBody = this.playerBody.body;
        const startCenterX = pBody.center.x;
        const startBottomY = startY + (pBody.offset.y - this.playerBody.displayOriginY) + pBody.height;
        const flipLeft = this.playerVisual.flipX;

        this.playerVisual.setOrigin(0.5, 1);
        this.playerVisual.x = startCenterX;
        this.playerVisual.y = startBottomY;
        this.playAnim('tp', false);

        const finishTeleport = () => {
            if (!this.isTeleporting) return;
            if (this.tpMoveTimer) {
                this.tpMoveTimer.remove(false);
                this.tpMoveTimer = null;
            }
            if (this.tpFailsafeTimer) {
                this.tpFailsafeTimer.remove(false);
                this.tpFailsafeTimer = null;
            }
            if (this.playerBody && this.playerBody.body) {
                const body = this.playerBody.body;
                const dirNow = this.getDirInput();
                const ceilSolid = dirNow.up ? this.findCeilingSolidAbove(8) : null;
                if (ceilSolid && body.top >= ceilSolid.bottom - 2 && body.top <= ceilSolid.bottom + 8) {
                    const topOffset = body.offset.y - this.playerBody.displayOriginY;
                    this.playerBody.y = ceilSolid.bottom - topOffset;
                    body.updateFromGameObject();
                    body.blocked.up = true;
                    body.setAllowGravity(false);
                    this.playerBody.setVelocityY(-50);
                    this.roofSnapUntil = this.time.now + 120;
                } else {
                    body.setAllowGravity(true);
                }
            }
            this.isTeleporting = false;
        };

        if (this.tpMoveTimer) this.tpMoveTimer.remove(false);
        this.tpMoveTimer = this.time.delayedCall(150, () => {
            this.tpMoveTimer = null;
            if (!this.isTeleporting || !this.playerBody || !this.playerBody.body) return;

            // Leave dissipating smoke puff at departure point
            const leaveSmoke = this.add.sprite(startCenterX, startBottomY, 'tp5')
                .setScale(this.playerVisual.scaleX || 1.2)
                .setOrigin(0.5, 1)
                .setFlipX(flipLeft)
                .setDepth(this.playerVisual.depth);
            leaveSmoke.play('tpLeave');
            leaveSmoke.once('animationcomplete', () => leaveSmoke.destroy());

            let dx = this.tpInputX * this.teleportDist;
            let dy = this.tpInputY * this.teleportDist;
            if (dx === 0 && dy === 0) {
                dx = flipLeft ? -this.teleportDist : this.teleportDist;
            }
            const target = this.resolveTeleportTarget(startX, startY, dx, dy);
            this.playerBody.x = target.x;
            this.playerBody.y = target.y;
            this.playerBody.body.updateFromGameObject();

            // Play bamfOUT materialization animation centered at the arrival destination
            this.playerVisual.setOrigin(0.5, 0.5);
            this.playerVisual.x = pBody.center.x;
            this.playerVisual.y = pBody.center.y;
            this.playerVisual.off('animationcomplete');
            this.playAnim('tpOut', false);
            this.playerVisual.once('animationcomplete', finishTeleport);
        });

        if (this.tpFailsafeTimer) this.tpFailsafeTimer.remove(false);
        this.tpFailsafeTimer = this.time.delayedCall(650, finishTeleport);
    }
}
