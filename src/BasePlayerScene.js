import Phaser from 'phaser';

export default class BasePlayerScene extends Phaser.Scene {
    constructor(key) {
        super(key);
        this.resetPlayerState();
    }

    resetPlayerState() {
        this.isAttacking = false;
        this.isTeleporting = false;
        this.canDoubleJump = true;
        this.teleportDist = 200;
        this.isKickDown = false;
        this.diagKickDir = 0;
        this.diagKickSpeed = 550;
        this.lastAirAttackTime = 0;
        this.intendedFlipX = false;
        this.attackId = 0;
        this.playerMaxHp = 100;
        this.playerHp = 100;
        this.isHurt = false;
        this.playerInvulnUntil = 0;
        this.bounceUntil = 0;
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
        loadSet('wallgrab', 'wallgreb', 2, 'WallGrab');
        loadSet('climbing', 'climbing', 6, 'climbing');
        loadSet('climbDown', 'ClimbDown', 6, 'ClimbDown');
        loadSet('roofwalk', 'RoofWalk', 6, 'RoofWalk');
        loadSet('roofstay', 'RoofStay', 6, 'RoofStay');
        loadSet('crawling', 'crawling', 6, 'climbing');
        loadSet('damage', 'damage', 3, 'damage');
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
        this.createSafeAnim('punch', 'punch', 3, 15, 0);
        this.createSafeAnim('flykick', 'flykick', 2, 10, 0);
        this.createSafeAnim('punchUP', 'punchUP', 6, 15, 0);
        this.createSafeAnim('jumpBack', 'jumpBack', 4, 10, 0);
        this.createSafeAnim('doubleJump', 'doubleJump', 3, 12, 0);
        this.createSafeAnim('loweredPunch', 'loweredPunch', 2, 10, 0);
        this.createSafeAnim('wallPunch', 'wallPunch', 6, 15, 0);
        this.createSafeAnim('lowered', 'lowered', 6);
        this.createSafeAnim('tp', 'tp', 9, 24, 0);
        this.createSafeAnim('wallgrab', 'wallgrab', 2, 8);
        this.createSafeAnim('climbing', 'climbing', 6, 12);
        this.createSafeAnim('climbDown', 'climbDown', 6, 12);
        this.createSafeAnim('roofwalk', 'roofwalk', 6, 12);
        this.createSafeAnim('roofstay', 'roofstay', 6, 10);
        this.createSafeAnim('crawling', 'crawling', 6, 12);
        this.createSafeAnim('damage', 'damage', 3, 10, 0);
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
        this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

        this.keyD.on('down', () => this.handleJump());
        this.keyS.on('down', () => this.handleAttack());
        this.keyA.on('down', () => this.handleTeleport());
        this.keySpace.on('down', () => this.handleAttack());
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

    updatePlayer() {
        if (this.time.now < this.playerInvulnUntil) {
            this.playerVisual.setAlpha(Math.floor(this.time.now / 70) % 2 === 0 ? 0.4 : 1);
        } else {
            this.playerVisual.setAlpha(1);
        }

        if (this.isTeleporting) return;

        if (this.isHurt) {
            const pBody = this.playerBody.body;
            this.playerVisual.setOrigin(0.5, 1);
            this.playerVisual.x = pBody.x + pBody.halfWidth;
            this.playerVisual.y = pBody.y + pBody.height;
            return;
        }

        this.playerVisual.setAngle(0);

        const isL = this.cursors.left.isDown;
        const isR = this.cursors.right.isDown;
        const isD = this.cursors.down.isDown;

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

        if ((onWall && !this.isAttacking) || isWallPunching) {
            const isPushing = (pBody.blocked.left && this.cursors.left.isDown) ||
                              (pBody.blocked.right && this.cursors.right.isDown);

            if (isPushing || isWallPunching) {
                isGrabbing = true;
                pBody.setAllowGravity(false);
                this.playerBody.setVelocityY(0);
                this.setFlip(pBody.blocked.left);
                this.playerBody.setVelocityX(pBody.blocked.left ? -20 : 20);

                if (!isWallPunching) {
                    if (this.cursors.up.isDown) {
                        this.playerBody.setVelocityY(-160);
                        this.playAnim('climbing');
                    } else if (this.cursors.down.isDown) {
                        this.playerBody.setVelocityY(160);
                        this.playAnim('climbDown');
                    } else {
                        this.playerBody.setVelocityY(0);
                        this.playAnim('wallgrab');
                    }
                }
            }
        }

        // 2. ROOF LOGIC
        if (pBody.blocked.up && !this.isAttacking) {
            if (this.cursors.up.isDown) {
                isRoofGrabbing = true;
                pBody.setAllowGravity(false);
                this.playerBody.setVelocityY(-50);

                if (this.cursors.left.isDown) {
                    this.playerBody.setVelocityX(-160);
                    this.setFlip(true);
                    this.playAnim('roofwalk');
                } else if (this.cursors.right.isDown) {
                    this.playerBody.setVelocityX(160);
                    this.setFlip(false);
                    this.playAnim('roofwalk');
                } else {
                    this.playerBody.setVelocityX(0);
                    this.playAnim('roofstay');
                    this.setFlip(this.intendedFlipX);
                }
            }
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
                if (isLateral) this.playAnim('walk');
                else this.playAnim('idle');
            } else if (this.isAttacking) {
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

        if (this.diagKickDir !== 0) {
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
            const newVy = Math.min(this.playerBody.body.velocity.y + 40, 1600);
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
                this.playerBody.setVelocityX(-280);
                this.setFlip(true);
                if (onGround) this.playAnim('walk');
            } else if (isRight) {
                this.playerBody.setVelocityX(280);
                this.setFlip(false);
                if (onGround) this.playAnim('walk');
            } else {
                this.playerBody.setVelocityX(0);
                if (onGround) {
                    if (this.cursors.up.isDown) {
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

        if (cAnim === 'loweredPunch' || cAnim === 'punch' || cAnim === 'idle' ||
            cTex === 'diagKickL' || cTex === 'diagKickR' || cTex === 'kickDown' || cTex === 'downKickBounce') {
            tOriginX = 0.5;
        }

        this.playerVisual.setOrigin(tOriginX, 1);

        if (tOriginX === 0.5) {
            this.playerVisual.x = pBody.x + pBody.halfWidth;
        } else {
            this.playerVisual.x = fLeft ? pBody.x : (pBody.x + pBody.width);
            if (cAnim === 'waiting') {
                const shift = 10;
                this.playerVisual.x += fLeft ? -shift : shift;
            }
        }

        if (isRoofGrabbing) {
            this.playerVisual.y = pBody.y;
            this.playerVisual.setOrigin(tOriginX, 0);
        } else {
            this.playerVisual.y = pBody.y + pBody.height;
            this.playerVisual.setOrigin(tOriginX, 1);
        }
    }

    handleJump() {
        if (this.isHurt || this.playerHp <= 0) return;
        this.bounceUntil = 0;
        const onGround = this.isOnGround();
        const pBody = this.playerBody.body;
        const facingLeft = this.playerVisual.flipX;
        const onWall = (pBody.blocked.left || pBody.blocked.right) && !onGround;

        const isMovingBack = (facingLeft && this.cursors.right.isDown) ||
            (!facingLeft && this.cursors.left.isDown);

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

    handleAttack() {
        if (this.isHurt || this.playerHp <= 0) return;
        const currentAnim = this.playerVisual.anims && this.playerVisual.anims.currentAnim
            ? this.playerVisual.anims.currentAnim.key
            : null;
        const isJumpAnim = this.isAttacking && this.playerVisual.anims && this.playerVisual.anims.isPlaying &&
            (currentAnim === 'doubleJump' || currentAnim === 'jumpBack');
        if ((this.isAttacking && !isJumpAnim) || this.isKickDown || this.diagKickDir !== 0) return;

        const physicallyOnGround = this.playerBody.body.blocked.down || this.playerBody.body.touching.down;

        const isLeft = this.cursors.left.isDown;
        const isRight = this.cursors.right.isDown;
        const isDown = this.cursors.down.isDown;
        const isUp = this.cursors.up.isDown;
        const onWall = (this.playerBody.body.blocked.left || this.playerBody.body.blocked.right) && !physicallyOnGround;

        if (!physicallyOnGround) {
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
                return;
            }

            if (onWall) {
                this.playAttack('wallPunch');
                return;
            }

            this.setFlip(isLeft);
            this.playAttack('flykick');
        } else {
            if (isUp) this.playAttack('punchUP');
            else if (isDown) this.playAttack('loweredPunch');
            else this.playAttack('punch');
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
        const maxY = (this.floorTop !== undefined ? this.floorTop : bounds.bottom) - bottomOffset;
        const minY = Math.max(bounds.top - topOffset, bounds.top + this.playerBody.displayOriginY);

        return {
            x: Phaser.Math.Clamp(fromX + dx, bounds.left + 32, bounds.right - 32),
            y: Phaser.Math.Clamp(fromY + dy, minY, maxY)
        };
    }

    handleTeleport() {
        if (this.isTeleporting || this.isHurt || this.playerHp <= 0) return;
        this.playerVisual.off('animationcomplete');
        this.diagKickDir = 0;
        this.isKickDown = false;
        this.lastAirAttackTime = 0;
        this.bounceUntil = 0;
        this.isAttacking = false;
        this.setFlip(this.intendedFlipX);
        this.isTeleporting = true;
        this.playerBody.body.setAllowGravity(false);
        this.playerBody.setVelocity(0, 0);

        let dx = 0, dy = 0;
        const isL = this.cursors.left.isDown;
        const isR = this.cursors.right.isDown;
        const isU = this.cursors.up.isDown;
        const isD = this.cursors.down.isDown;

        if (isL) dx = -this.teleportDist;
        else if (isR) dx = this.teleportDist;
        if (isU) dy = -this.teleportDist;
        else if (isD) dy = this.teleportDist;
        if (dx === 0 && dy === 0) dx = this.playerVisual.flipX ? -this.teleportDist : this.teleportDist;

        this.playAnim('tp', false);

        this.time.delayedCall(150, () => {
            if (!this.playerBody || !this.playerBody.body) return;
            const target = this.resolveTeleportTarget(this.playerBody.x, this.playerBody.y, dx, dy);
            this.playerBody.x = target.x;
            this.playerBody.y = target.y;
            this.playerBody.body.updateFromGameObject();
        });

        this.playerVisual.once('animationcomplete', () => {
            if (this.playerBody && this.playerBody.body) {
                this.playerBody.body.setAllowGravity(true);
            }
            this.isTeleporting = false;
        });
    }
}
