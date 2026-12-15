import Phaser from 'phaser';
import BaseCombatScene from './BaseCombatScene.js';
import {
    CASTLE_COLS,
    CASTLE_ROWS,
    ROOM_WIDTH,
    ROOM_HEIGHT,
    START_CELL,
    CASTLE_CELLS
} from './castleData.js';

const WALL_THICKNESS = 32;
const HATCH_OPENING = 256;
const ACTIVE_RADIUS = 2; // 5x5 cells streamed around player

export default class CastleScene extends BaseCombatScene {
    constructor() {
        super('CastleScene');
    }

    preload() {
        this.preloadPlayerAssets();
        this.preloadEnemyAssets();
        if (!this.textures.exists('stoneTileset')) {
            this.load.image('stoneTileset', 'assets/PixelPlatformerSet1v.1.1/main_lev_build.png');
        }
        if (!this.textures.exists('castleSkyBg')) {
            this.load.image('castleSkyBg', 'assets/PixelPlatformerSet1v.1.1/Background/01%20background.png');
        }
        if (!this.textures.exists('castleSkylineBg')) {
            this.load.image('castleSkylineBg', 'assets/PixelPlatformerSet1v.1.1/Background/03%20background%20B.png');
        }
    }

    getCellMask(col, row) {
        if (col < 0 || col >= CASTLE_COLS || row < 0 || row >= CASTLE_ROWS) return 0;
        return CASTLE_CELLS[row * CASTLE_COLS + col] || 0;
    }

    getRoomNumber(col, row) {
        if (!this.roomNumbers || col < 0 || col >= CASTLE_COLS || row < 0 || row >= CASTLE_ROWS) return 0;
        return this.roomNumbers[row * CASTLE_COLS + col] || 0;
    }

    buildRoomNumbers() {
        const nums = new Int16Array(CASTLE_ROWS * CASTLE_COLS);
        const startIdx = START_CELL.row * CASTLE_COLS + START_CELL.col;
        const queue = [startIdx];
        let nextNum = 1;
        nums[startIdx] = nextNum++;

        let head = 0;
        while (head < queue.length) {
            const idx = queue[head++];
            const r = Math.floor(idx / CASTLE_COLS);
            const c = idx % CASTLE_COLS;
            const m = this.getCellMask(c, r);

            const neighbors = [];
            if ((m & 2) !== 0) neighbors.push([c + 1, r]);
            if ((m & 8) !== 0) neighbors.push([c - 1, r]);
            if (((m & 1) !== 0) || ((m & 16) !== 0)) neighbors.push([c, r - 1]);
            if (((m & 4) !== 0) || ((m & 32) !== 0)) neighbors.push([c, r + 1]);

            for (const [nc, nr] of neighbors) {
                if (!this.getCellMask(nc, nr)) continue;
                const nIdx = nr * CASTLE_COLS + nc;
                if (nums[nIdx] === 0) {
                    nums[nIdx] = nextNum++;
                    queue.push(nIdx);
                }
            }
        }

        // Safety fallback for any remaining occupied cell
        for (let i = 0; i < CASTLE_CELLS.length; i++) {
            if (CASTLE_CELLS[i] && nums[i] === 0) {
                nums[i] = nextNum++;
            }
        }
        return nums;
    }

    extractStoneTextures() {
        const srcImg = this.textures.get('stoneTileset').getSourceImage();
        const slices = [
            { key: 'stoneFloor', x: 224, y: 320, w: 128, h: 32 },
            { key: 'stoneCeil', x: 224, y: 48, w: 128, h: 32 },
            { key: 'stoneWallL', x: 144, y: 160, w: 32, h: 128 },
            { key: 'stoneWallR', x: 496, y: 160, w: 32, h: 128 },
            { key: 'stoneBlock', x: 32, y: 128, w: 32, h: 32 },
            { key: 'stoneBg', x: 1152, y: 64, w: 128, h: 128 },
            { key: 'stoneArch', x: 1088, y: 224, w: 160, h: 160 }
        ];

        for (const s of slices) {
            if (this.textures.exists(s.key)) continue;
            const canvasTex = this.textures.createCanvas(s.key, s.w, s.h);
            const ctx = canvasTex.getContext();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(srcImg, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
            canvasTex.refresh();
        }
    }

    create() {
        this.cameras.main.setBackgroundColor('#06040c');

        this.extractStoneTextures();
        this.createPlayerAnimations();
        this.initCombatSystem();

        const worldW = CASTLE_COLS * ROOM_WIDTH;
        const worldH = CASTLE_ROWS * ROOM_HEIGHT;
        this.physics.world.setBounds(0, 0, worldW, worldH);
        this.cameras.main.setBounds(0, 0, worldW, worldH);

        this.platforms = this.physics.add.staticGroup();
        this.loadedRooms = new Map();
        this.visitedCells = new Set();
        this.defeatedRoomEnemies = new Set();
        this.roomNumbers = this.buildRoomNumbers();
        this.totalCells = CASTLE_CELLS.reduce((acc, v) => acc + (v ? 1 : 0), 0);
        this.currentCell = { col: -1, row: -1 };
        this.showFullMap = false;
        this.hoveredFullMapRoom = null;

        // Spawn at Castle Entrance
        const spawnX = START_CELL.col * ROOM_WIDTH + ROOM_WIDTH * 0.5;
        const spawnY = START_CELL.row * ROOM_HEIGHT + ROOM_HEIGHT - WALL_THICKNESS - 90;

        this.streamRoomsAround(START_CELL.col, START_CELL.row);
        this.setupPlayer(spawnX, spawnY, this.platforms);
        this.setupPlayerHpHud(this.scale.width / 2 - 80, 62, this.scale.width / 2, 46, 0.5);

        // Smooth SotN-style room-clamped camera (keeps floors at bottom & avoids black void)
        this.roomCamBounds = {
            minX: START_CELL.col * ROOM_WIDTH,
            maxX: START_CELL.col * ROOM_WIDTH,
            minY: START_CELL.row * ROOM_HEIGHT,
            maxY: START_CELL.row * ROOM_HEIGHT
        };

        // Toggle Full Map with M key or Gamepad Select (SNES)
        this.onToggleMap = () => {
            this.showFullMap = !this.showFullMap;
            this.drawFullMapOverlay();
        };
        this.keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
        this.keyM.on('down', () => this.onToggleMap());

        // HUD & Minimap (2x HiDPI canvas textures for crisp room numbers)
        this.hudText = this.add.text(this.scale.width / 2, 14, '', {
            fontSize: '14px',
            fill: '#00ffff',
            fontStyle: 'bold',
            backgroundColor: 'rgba(10, 6, 24, 0.78)',
            padding: { x: 10, y: 6 }
        }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(30);

        this.minimapSpec = { viewCols: 9, viewRows: 7, cellW: 26, cellH: 20, pad: 8, scale: 2 };
        const mmW = this.minimapSpec.viewCols * this.minimapSpec.cellW + this.minimapSpec.pad * 2;
        const mmH = this.minimapSpec.viewRows * this.minimapSpec.cellH + this.minimapSpec.pad * 2;
        this.minimapTex = this.textures.exists('castleMinimapTex')
            ? this.textures.get('castleMinimapTex')
            : this.textures.createCanvas('castleMinimapTex', mmW * this.minimapSpec.scale, mmH * this.minimapSpec.scale);
        this.minimapImg = this.add.image(this.scale.width - mmW - 12, 12, 'castleMinimapTex')
            .setOrigin(0, 0)
            .setDisplaySize(mmW, mmH)
            .setScrollFactor(0)
            .setDepth(30);

        this.fullMapSpec = { cellW: 16, cellH: 15, startX: 24, startY: 50, scale: 2 };
        const fmW = CASTLE_COLS * this.fullMapSpec.cellW;
        const fmH = CASTLE_ROWS * this.fullMapSpec.cellH;
        this.fullMapBackdrop = this.add.graphics().setScrollFactor(0).setDepth(40).setVisible(false);
        this.fullMapTex = this.textures.exists('castleFullMapTex')
            ? this.textures.get('castleFullMapTex')
            : this.textures.createCanvas('castleFullMapTex', fmW * this.fullMapSpec.scale, fmH * this.fullMapSpec.scale);
        this.fullMapImg = this.add.image(this.fullMapSpec.startX, this.fullMapSpec.startY, 'castleFullMapTex')
            .setOrigin(0, 0)
            .setDisplaySize(fmW, fmH)
            .setScrollFactor(0)
            .setDepth(41)
            .setVisible(false);
        this.fullMapLabel = this.add.text(this.scale.width / 2, 26, '', {
            fontSize: '15px',
            fill: '#00ffff',
            fontStyle: 'bold',
            align: 'center'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(42).setVisible(false);

        this.input.on('pointermove', (pointer) => {
            if (!this.showFullMap) return;
            const c = Math.floor((pointer.x - this.fullMapSpec.startX) / this.fullMapSpec.cellW);
            const r = Math.floor((pointer.y - this.fullMapSpec.startY) / this.fullMapSpec.cellH);
            const num = this.getRoomNumber(c, r);
            const nextHover = num ? { num, c, r } : null;
            const prev = this.hoveredFullMapRoom;
            if ((prev?.num || 0) !== (nextHover?.num || 0)) {
                this.hoveredFullMapRoom = nextHover;
                this.updateFullMapHeader();
            }
        });

        this.markCellVisited(START_CELL.col, START_CELL.row);
        this.updateRoomTracking(true);
    }

    addStoneSolid(roomItems, cx, cy, w, h, texKey) {
        const visual = this.add.tileSprite(cx, cy, w, h, texKey).setDepth(2);
        const collider = this.add.rectangle(cx, cy, w, h, 0x000000, 0);
        this.platforms.add(collider);
        roomItems.visuals.push(visual);
        roomItems.colliders.push(collider);
    }

    buildRoom(col, row) {
        const key = `${col},${row}`;
        if (this.loadedRooms.has(key)) return;

        const mask = this.getCellMask(col, row);
        if (!mask) return;

        const x0 = col * ROOM_WIDTH;
        const y0 = row * ROOM_HEIGHT;
        const t = WALL_THICKNESS;
        const roomItems = { visuals: [], colliders: [], enemies: [] };

        // Brighter misty castle dusk background (01 background + 03 background B skyline)
        const skyBg = this.add.tileSprite(
            x0 + ROOM_WIDTH / 2,
            y0 + ROOM_HEIGHT / 2,
            ROOM_WIDTH,
            ROOM_HEIGHT,
            'castleSkyBg'
        ).setTileScale(2, 2).setDepth(0);
        roomItems.visuals.push(skyBg);

        const skylineBg = this.add.tileSprite(
            x0 + ROOM_WIDTH / 2,
            y0 + ROOM_HEIGHT / 2,
            ROOM_WIDTH,
            ROOM_HEIGHT,
            'castleSkylineBg'
        ).setTileScale(2, 2).setAlpha(0.75).setDepth(0.5);
        roomItems.visuals.push(skylineBg);

        // Subtle gothic arch window on alternating cells for visual landmarks
        if ((col + row) % 2 === 0) {
            const arch = this.add.image(
                x0 + ROOM_WIDTH / 2,
                y0 + ROOM_HEIGHT / 2 + 20,
                'stoneArch'
            ).setScale(1.7).setAlpha(0.32).setDepth(1);
            roomItems.visuals.push(arch);
        }

        const openN = (mask & 1) !== 0;
        const openE = (mask & 2) !== 0;
        const openS = (mask & 4) !== 0;
        const openW = (mask & 8) !== 0;
        const hatchN = (mask & 16) !== 0;
        const hatchS = (mask & 32) !== 0;

        // Graphics layer for crisp inner drop shadows & clear architectural contours
        const contourGfx = this.add.graphics().setDepth(3);
        roomItems.visuals.push(contourGfx);

        const segW = (ROOM_WIDTH - HATCH_OPENING) / 2;

        // Top ceiling
        if (!openN) {
            if (hatchN) {
                this.addStoneSolid(roomItems, x0 + segW / 2, y0 + t / 2, segW, t, 'stoneCeil');
                this.addStoneSolid(roomItems, x0 + ROOM_WIDTH - segW / 2, y0 + t / 2, segW, t, 'stoneCeil');
                // Depth shadow + ceiling contour + hatch edge caps
                contourGfx.fillStyle(0x000000, 0.42);
                contourGfx.fillRect(x0, y0 + t, segW, 10);
                contourGfx.fillRect(x0 + ROOM_WIDTH - segW, y0 + t, segW, 10);
                contourGfx.lineStyle(2, 0x8ad0dc, 0.9);
                contourGfx.lineBetween(x0, y0 + t, x0 + segW, y0 + t);
                contourGfx.lineBetween(x0 + segW, y0, x0 + segW, y0 + t);
                contourGfx.lineBetween(x0 + ROOM_WIDTH - segW, y0, x0 + ROOM_WIDTH - segW, y0 + t);
                contourGfx.lineBetween(x0 + ROOM_WIDTH - segW, y0 + t, x0 + ROOM_WIDTH, y0 + t);
            } else {
                this.addStoneSolid(roomItems, x0 + ROOM_WIDTH / 2, y0 + t / 2, ROOM_WIDTH, t, 'stoneCeil');
                contourGfx.fillStyle(0x000000, 0.42);
                contourGfx.fillRect(x0, y0 + t, ROOM_WIDTH, 10);
                contourGfx.lineStyle(2, 0x8ad0dc, 0.9);
                contourGfx.lineBetween(x0, y0 + t, x0 + ROOM_WIDTH, y0 + t);
            }
        }

        // Bottom floor
        if (!openS) {
            const floorTopY = y0 + ROOM_HEIGHT - t;
            if (hatchS) {
                this.addStoneSolid(roomItems, x0 + segW / 2, y0 + ROOM_HEIGHT - t / 2, segW, t, 'stoneFloor');
                this.addStoneSolid(roomItems, x0 + ROOM_WIDTH - segW / 2, y0 + ROOM_HEIGHT - t / 2, segW, t, 'stoneFloor');
                // Subtle shadow above floor + golden top rim + hatch edge caps
                contourGfx.fillStyle(0x000000, 0.35);
                contourGfx.fillRect(x0, floorTopY - 6, segW, 6);
                contourGfx.fillRect(x0 + ROOM_WIDTH - segW, floorTopY - 6, segW, 6);
                contourGfx.lineStyle(2, 0xf2dc8a, 0.95);
                contourGfx.lineBetween(x0, floorTopY, x0 + segW, floorTopY);
                contourGfx.lineBetween(x0 + segW, floorTopY, x0 + segW, y0 + ROOM_HEIGHT);
                contourGfx.lineBetween(x0 + ROOM_WIDTH - segW, floorTopY, x0 + ROOM_WIDTH - segW, y0 + ROOM_HEIGHT);
                contourGfx.lineBetween(x0 + ROOM_WIDTH - segW, floorTopY, x0 + ROOM_WIDTH, floorTopY);
            } else {
                this.addStoneSolid(roomItems, x0 + ROOM_WIDTH / 2, y0 + ROOM_HEIGHT - t / 2, ROOM_WIDTH, t, 'stoneFloor');
                contourGfx.fillStyle(0x000000, 0.35);
                contourGfx.fillRect(x0, floorTopY - 6, ROOM_WIDTH, 6);
                contourGfx.lineStyle(2, 0xf2dc8a, 0.95);
                contourGfx.lineBetween(x0, floorTopY, x0 + ROOM_WIDTH, floorTopY);
            }
        }

        // Left wall (strong, unmistakable inner & outer contour)
        if (!openW) {
            this.addStoneSolid(roomItems, x0 + t / 2, y0 + ROOM_HEIGHT / 2, t, ROOM_HEIGHT, 'stoneWallL');
            // Ambient cast shadow onto background bricks
            contourGfx.fillStyle(0x000000, 0.48);
            contourGfx.fillRect(x0 + t, y0, 12, ROOM_HEIGHT);
            // Outer dark framing edge + crisp luminous inner stone contour
            contourGfx.lineStyle(2, 0x05040a, 1);
            contourGfx.lineBetween(x0 + 1, y0, x0 + 1, y0 + ROOM_HEIGHT);
            contourGfx.lineStyle(2, 0xa2ece2, 0.98);
            contourGfx.lineBetween(x0 + t, y0, x0 + t, y0 + ROOM_HEIGHT);
            // Subtle inner dark seam right next to highlight for extra contrast
            contourGfx.lineStyle(1, 0x0b1619, 0.9);
            contourGfx.lineBetween(x0 + t + 2, y0, x0 + t + 2, y0 + ROOM_HEIGHT);
            // Cap top/bottom ends of wall only where no corner cap continues it
            if ((openN || hatchN) && (this.getCellMask(col, row - 1) & 8) !== 0 && this.getCellMask(col - 1, row)) {
                contourGfx.lineStyle(2, 0xa2ece2, 0.95);
                contourGfx.lineBetween(x0, y0 + 1, x0 + t, y0 + 1);
            }
            if ((openS || hatchS) && (this.getCellMask(col, row + 1) & 8) !== 0 && this.getCellMask(col - 1, row)) {
                contourGfx.lineStyle(2, 0xa2ece2, 0.95);
                contourGfx.lineBetween(x0, y0 + ROOM_HEIGHT - 1, x0 + t, y0 + ROOM_HEIGHT - 1);
            }
        }

        // Right wall (strong, unmistakable inner & outer contour)
        if (!openE) {
            const wallInnerX = x0 + ROOM_WIDTH - t;
            this.addStoneSolid(roomItems, x0 + ROOM_WIDTH - t / 2, y0 + ROOM_HEIGHT / 2, t, ROOM_HEIGHT, 'stoneWallR');
            // Ambient cast shadow onto background bricks
            contourGfx.fillStyle(0x000000, 0.48);
            contourGfx.fillRect(wallInnerX - 12, y0, 12, ROOM_HEIGHT);
            // Outer dark framing edge + crisp luminous inner stone contour
            contourGfx.lineStyle(2, 0x05040a, 1);
            contourGfx.lineBetween(x0 + ROOM_WIDTH - 1, y0, x0 + ROOM_WIDTH - 1, y0 + ROOM_HEIGHT);
            contourGfx.lineStyle(2, 0xa2ece2, 0.98);
            contourGfx.lineBetween(wallInnerX, y0, wallInnerX, y0 + ROOM_HEIGHT);
            // Subtle inner dark seam right next to highlight for extra contrast
            contourGfx.lineStyle(1, 0x0b1619, 0.9);
            contourGfx.lineBetween(wallInnerX - 2, y0, wallInnerX - 2, y0 + ROOM_HEIGHT);
            // Cap top/bottom ends of wall only where no corner cap continues it
            if ((openN || hatchN) && (this.getCellMask(col, row - 1) & 2) !== 0 && this.getCellMask(col + 1, row)) {
                contourGfx.lineStyle(2, 0xa2ece2, 0.95);
                contourGfx.lineBetween(wallInnerX, y0 + 1, x0 + ROOM_WIDTH, y0 + 1);
            }
            if ((openS || hatchS) && (this.getCellMask(col, row + 1) & 2) !== 0 && this.getCellMask(col + 1, row)) {
                contourGfx.lineStyle(2, 0xa2ece2, 0.95);
                contourGfx.lineBetween(wallInnerX, y0 + ROOM_HEIGHT - 1, x0 + ROOM_WIDTH, y0 + ROOM_HEIGHT - 1);
            }
        }

        // Inner corner caps where two open directions meet an outer void corner
        const hasN = openN || hatchN;
        const hasS = openS || hatchS;
        if (hasN && openW && !this.getCellMask(col - 1, row - 1)) {
            this.addStoneSolid(roomItems, x0 + t / 2, y0 + t / 2, t, t, 'stoneBlock');
            contourGfx.lineStyle(2, 0xa2ece2, 0.95);
            contourGfx.lineBetween(x0 + t, y0, x0 + t, y0 + t);
            contourGfx.lineBetween(x0, y0 + t, x0 + t, y0 + t);
        }
        if (hasN && openE && !this.getCellMask(col + 1, row - 1)) {
            this.addStoneSolid(roomItems, x0 + ROOM_WIDTH - t / 2, y0 + t / 2, t, t, 'stoneBlock');
            contourGfx.lineStyle(2, 0xa2ece2, 0.95);
            contourGfx.lineBetween(x0 + ROOM_WIDTH - t, y0, x0 + ROOM_WIDTH - t, y0 + t);
            contourGfx.lineBetween(x0 + ROOM_WIDTH - t, y0 + t, x0 + ROOM_WIDTH, y0 + t);
        }
        if (hasS && openW && !this.getCellMask(col - 1, row + 1)) {
            this.addStoneSolid(roomItems, x0 + t / 2, y0 + ROOM_HEIGHT - t / 2, t, t, 'stoneFloor');
            contourGfx.lineStyle(2, 0xf2dc8a, 0.95);
            contourGfx.lineBetween(x0, y0 + ROOM_HEIGHT - t, x0 + t, y0 + ROOM_HEIGHT - t);
            contourGfx.lineStyle(2, 0xa2ece2, 0.95);
            contourGfx.lineBetween(x0 + t, y0 + ROOM_HEIGHT - t, x0 + t, y0 + ROOM_HEIGHT);
        }
        if (hasS && openE && !this.getCellMask(col + 1, row + 1)) {
            this.addStoneSolid(roomItems, x0 + ROOM_WIDTH - t / 2, y0 + ROOM_HEIGHT - t / 2, t, t, 'stoneFloor');
            contourGfx.lineStyle(2, 0xf2dc8a, 0.95);
            contourGfx.lineBetween(x0 + ROOM_WIDTH - t, y0 + ROOM_HEIGHT - t, x0 + ROOM_WIDTH, y0 + ROOM_HEIGHT - t);
            contourGfx.lineStyle(2, 0xa2ece2, 0.95);
            contourGfx.lineBetween(x0 + ROOM_WIDTH - t, y0 + ROOM_HEIGHT - t, x0 + ROOM_WIDTH - t, y0 + ROOM_HEIGHT);
        }

        // Spawn designated castle room enemies when the room loads
        const roomNum = this.getRoomNumber(col, row);
        this.spawnRoomEnemies(roomItems, roomNum, x0, y0, { openN, openE, openS, openW });

        this.loadedRooms.set(key, roomItems);
    }

    spawnRoomEnemies(roomItems, roomNum, x0, y0, openings) {
        const t = WALL_THICKNESS;

        if (roomNum === 3) {
            const id = 'castle_room3_arachne';
            if (!this.defeatedRoomEnemies.has(id)) {
                const enemy = this.spawnArachne(
                    x0 + ROOM_WIDTH * 0.48,
                    y0 + t,
                    {
                        minX: x0 + t,
                        maxX: x0 + ROOM_WIDTH - 48,
                        minY: y0 + t,
                        maxY: y0 + ROOM_HEIGHT - t,
                        walls: {
                            ceiling: !openings.openN,
                            leftWall: !openings.openW,
                            rightWall: !openings.openE,
                            floor: !openings.openS
                        }
                    },
                    { surface: 'ceiling', crawlDir: 1, roomEnemyId: id }
                );
                roomItems.enemies.push(enemy);
            }
        } else if (roomNum === 4) {
            const id = 'castle_room4_mummy';
            if (!this.defeatedRoomEnemies.has(id)) {
                const enemy = this.spawnMummy(
                    x0 + ROOM_WIDTH * 0.5,
                    y0 + ROOM_HEIGHT - t,
                    x0 + 100,
                    x0 + ROOM_WIDTH - 100,
                    { roomEnemyId: id }
                );
                roomItems.enemies.push(enemy);
            }
        } else if (roomNum === 6) {
            const id = 'castle_room6_peepingEye';
            if (!this.defeatedRoomEnemies.has(id)) {
                const enemy = this.spawnPeepingEye(
                    x0 + ROOM_WIDTH * 0.5,
                    y0 + ROOM_HEIGHT * 0.36,
                    x0 + 160,
                    x0 + ROOM_WIDTH - 160,
                    {
                        roomEnemyId: id,
                        bounds: {
                            minX: x0 + 70,
                            maxX: x0 + ROOM_WIDTH - 70,
                            minY: y0 + 80,
                            maxY: y0 + ROOM_HEIGHT - 120
                        }
                    }
                );
                roomItems.enemies.push(enemy);
            }
        }
    }

    onEnemyDied(enemy) {
        if (enemy && enemy.roomEnemyId) {
            this.defeatedRoomEnemies.add(enemy.roomEnemyId);
        }
    }

    getPlayerRespawnPoint() {
        return {
            x: START_CELL.col * ROOM_WIDTH + ROOM_WIDTH * 0.5,
            y: START_CELL.row * ROOM_HEIGHT + ROOM_HEIGHT - WALL_THICKNESS - 90
        };
    }

    onPlayerRespawned() {
        this.updateRoomTracking(true);
    }

    unloadRoom(key) {
        const roomItems = this.loadedRooms.get(key);
        if (!roomItems) return;

        if (roomItems.enemies) {
            for (const e of roomItems.enemies) this.destroyEnemyObject(e);
        }
        for (const v of roomItems.visuals) v.destroy();
        for (const c of roomItems.colliders) this.platforms.remove(c, true, true);
        this.loadedRooms.delete(key);
    }

    streamRoomsAround(centerCol, centerRow) {
        const needed = new Set();
        for (let dr = -ACTIVE_RADIUS; dr <= ACTIVE_RADIUS; dr++) {
            for (let dc = -ACTIVE_RADIUS; dc <= ACTIVE_RADIUS; dc++) {
                const c = centerCol + dc;
                const r = centerRow + dr;
                if (this.getCellMask(c, r)) {
                    const key = `${c},${r}`;
                    needed.add(key);
                    this.buildRoom(c, r);
                }
            }
        }

        for (const key of Array.from(this.loadedRooms.keys())) {
            if (!needed.has(key)) {
                this.unloadRoom(key);
            }
        }
    }

    markCellVisited(col, row) {
        if (!this.getCellMask(col, row)) return;
        this.visitedCells.add(`${col},${row}`);
    }

    computeRoomCameraBounds(col, row) {
        let leftCol = col;
        while (leftCol > 0 && (this.getCellMask(leftCol, row) & 8) !== 0 && this.getCellMask(leftCol - 1, row)) {
            leftCol--;
        }

        let rightCol = col;
        while (rightCol < CASTLE_COLS - 1 && (this.getCellMask(rightCol, row) & 2) !== 0 && this.getCellMask(rightCol + 1, row)) {
            rightCol++;
        }

        let topRow = row;
        while (
            topRow > 0 &&
            ((this.getCellMask(col, topRow) & (1 | 16)) !== 0) &&
            this.getCellMask(col, topRow - 1)
        ) {
            topRow--;
        }

        let bottomRow = row;
        while (
            bottomRow < CASTLE_ROWS - 1 &&
            ((this.getCellMask(col, bottomRow) & (4 | 32)) !== 0) &&
            this.getCellMask(col, bottomRow + 1)
        ) {
            bottomRow++;
        }

        return {
            minX: leftCol * ROOM_WIDTH,
            maxX: rightCol * ROOM_WIDTH,
            minY: topRow * ROOM_HEIGHT,
            maxY: bottomRow * ROOM_HEIGHT
        };
    }

    updateCastleCamera(instant = false) {
        const cam = this.cameras.main;
        const pBody = this.playerBody.body;
        const b = this.roomCamBounds;

        const desiredX = pBody.center.x - this.scale.width / 2;
        const desiredY = pBody.center.y - this.scale.height * 0.65;

        const targetX = Phaser.Math.Clamp(desiredX, b.minX, b.maxX);
        const targetY = Phaser.Math.Clamp(desiredY, b.minY, b.maxY);

        if (instant) {
            cam.setScroll(targetX, targetY);
        } else {
            cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetX, 0.14);
            cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetY, 0.14);
        }
    }

    updateRoomTracking(force = false) {
        const pBody = this.playerBody.body;
        const col = Phaser.Math.Clamp(Math.floor(pBody.center.x / ROOM_WIDTH), 0, CASTLE_COLS - 1);
        const row = Phaser.Math.Clamp(Math.floor(pBody.center.y / ROOM_HEIGHT), 0, CASTLE_ROWS - 1);

        if (force || col !== this.currentCell.col || row !== this.currentCell.row) {
            this.currentCell.col = col;
            this.currentCell.row = row;
            this.roomCamBounds = this.computeRoomCameraBounds(col, row);
            this.markCellVisited(col, row);
            this.streamRoomsAround(col, row);

            const roomNum = this.getRoomNumber(col, row);
            const pct = ((this.visitedCells.size / this.totalCells) * 100).toFixed(1);
            this.hudText.setText(
                `CASTELO  |  Sala #${roomNum}  |  ${this.visitedCells.size}/${this.totalCells} (${pct}%)  |  [M] Mapa`
            );
            this.drawMinimap();
            if (this.showFullMap) this.drawFullMapOverlay();
            if (force) this.updateCastleCamera(true);
        }
    }

    drawMinimap() {
        const { viewCols, viewRows, cellW, cellH, pad, scale } = this.minimapSpec;
        const ctx = this.minimapTex.getContext();
        const canvasW = this.minimapTex.width;
        const canvasH = this.minimapTex.height;

        ctx.save();
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.scale(scale, scale);

        const boxW = viewCols * cellW + pad * 2;
        const boxH = viewRows * cellH + pad * 2;

        ctx.fillStyle = 'rgba(7, 4, 20, 0.88)';
        ctx.fillRect(0, 0, boxW, boxH);
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, boxW - 2, boxH - 2);

        const halfC = Math.floor(viewCols / 2);
        const halfR = Math.floor(viewRows / 2);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let dy = -halfR; dy <= halfR; dy++) {
            for (let dx = -halfC; dx <= halfC; dx++) {
                const c = this.currentCell.col + dx;
                const r = this.currentCell.row + dy;
                const mask = this.getCellMask(c, r);
                if (!mask) continue;

                const px = pad + (dx + halfC) * cellW;
                const py = pad + (dy + halfR) * cellH;
                const key = `${c},${r}`;
                const isCur = dx === 0 && dy === 0;
                const isVisited = this.visitedCells.has(key);
                const num = this.getRoomNumber(c, r);

                if (isCur) {
                    ctx.fillStyle = '#00ffff';
                } else if (isVisited) {
                    ctx.fillStyle = '#2864dc';
                } else {
                    ctx.fillStyle = '#1f253d';
                }
                ctx.fillRect(px + 1, py + 1, cellW - 2, cellH - 2);

                ctx.strokeStyle = isCur ? '#ffffff' : (isVisited ? 'rgba(130, 215, 255, 0.7)' : 'rgba(110, 130, 175, 0.45)');
                ctx.lineWidth = 1;
                ctx.strokeRect(px + 1.5, py + 1.5, cellW - 3, cellH - 3);

                const numStr = String(num);
                ctx.font = numStr.length >= 4 ? 'bold 8px monospace' : 'bold 9px monospace';
                ctx.fillStyle = isCur ? '#06040c' : (isVisited ? '#ffffff' : '#9eb3d6');
                ctx.fillText(numStr, px + cellW / 2, py + cellH / 2 + 0.5);
            }
        }

        ctx.restore();
        this.minimapTex.refresh();
    }

    updateFullMapHeader() {
        const curNum = this.getRoomNumber(this.currentCell.col, this.currentCell.row);
        const pct = ((this.visitedCells.size / this.totalCells) * 100).toFixed(1);
        const hoverText = this.hoveredFullMapRoom
            ? `  |  Mouse: Sala #${this.hoveredFullMapRoom.num} (${this.hoveredFullMapRoom.c}, ${this.hoveredFullMapRoom.r})`
            : '';
        this.fullMapLabel.setText(
            `MAPA DO CASTELO — Atual: #${curNum}  |  ${this.visitedCells.size}/${this.totalCells} (${pct}%)${hoverText}  |  [M] Fechar`
        );
    }

    drawFullMapOverlay() {
        this.fullMapBackdrop.clear();

        if (!this.showFullMap) {
            this.fullMapBackdrop.setVisible(false);
            this.fullMapImg.setVisible(false);
            this.fullMapLabel.setVisible(false);
            this.hoveredFullMapRoom = null;
            return;
        }

        const { cellW, cellH, startX, startY, scale } = this.fullMapSpec;
        const mapW = CASTLE_COLS * cellW;
        const mapH = CASTLE_ROWS * cellH;

        this.fullMapBackdrop.fillStyle(0x050210, 0.94);
        this.fullMapBackdrop.fillRect(0, 0, this.scale.width, this.scale.height);
        this.fullMapBackdrop.lineStyle(2, 0x00ffff, 0.85);
        this.fullMapBackdrop.strokeRect(startX - 4, startY - 4, mapW + 8, mapH + 8);
        this.fullMapBackdrop.setVisible(true);

        const ctx = this.fullMapTex.getContext();
        ctx.save();
        ctx.clearRect(0, 0, this.fullMapTex.width, this.fullMapTex.height);
        ctx.scale(scale, scale);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let r = 0; r < CASTLE_ROWS; r++) {
            for (let c = 0; c < CASTLE_COLS; c++) {
                const mask = this.getCellMask(c, r);
                if (!mask) continue;

                const px = c * cellW;
                const py = r * cellH;
                const key = `${c},${r}`;
                const isCur = c === this.currentCell.col && r === this.currentCell.row;
                const isVisited = this.visitedCells.has(key);
                const num = this.getRoomNumber(c, r);

                if (isCur) ctx.fillStyle = '#00ffff';
                else if (isVisited) ctx.fillStyle = '#2e7bff';
                else ctx.fillStyle = '#232a45';

                ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);

                const numStr = String(num);
                if (numStr.length >= 4) ctx.font = 'bold 5.5px monospace';
                else if (numStr.length === 3) ctx.font = 'bold 6.5px monospace';
                else ctx.font = 'bold 7.5px monospace';

                ctx.fillStyle = isCur ? '#050210' : (isVisited ? '#ffffff' : '#a8bce0');
                ctx.fillText(numStr, px + cellW / 2, py + cellH / 2 + 0.5);
            }
        }

        ctx.restore();
        this.fullMapTex.refresh();

        this.fullMapImg.setVisible(true);
        this.fullMapLabel.setVisible(true);
        this.updateFullMapHeader();
    }

    // Safe raycast teleport so BAMF never leaves occupied castle rooms or clips inside stone walls
    resolveTeleportTarget(fromX, fromY, dx, dy) {
        const pBody = this.playerBody.body;
        const offX = pBody.offset.x - this.playerBody.displayOriginX;
        const offY = pBody.offset.y - this.playerBody.displayOriginY;
        const bw = pBody.width;
        const bh = pBody.height;

        const isValidPos = (tx, ty) => {
            const left = tx + offX;
            const top = ty + offY;
            const minC = Math.floor((left + 2) / ROOM_WIDTH);
            const maxC = Math.floor((left + bw - 2) / ROOM_WIDTH);
            const minR = Math.floor((top + 2) / ROOM_HEIGHT);
            const maxR = Math.floor((top + bh - 2) / ROOM_HEIGHT);
            for (let r = minR; r <= maxR; r++) {
                for (let c = minC; c <= maxC; c++) {
                    if (!this.getCellMask(c, r)) return false;
                }
            }

            const testRect = new Phaser.Geom.Rectangle(left + 1, top + 1, bw - 2, bh - 2);
            const children = this.platforms.getChildren();
            for (let i = 0; i < children.length; i++) {
                const cBody = children[i].body;
                if (!cBody) continue;
                const solidRect = new Phaser.Geom.Rectangle(cBody.left, cBody.top, cBody.width, cBody.height);
                if (Phaser.Geom.Intersects.RectangleToRectangle(testRect, solidRect)) {
                    return false;
                }
            }
            return true;
        };

        let bestX = fromX;
        let bestY = fromY;
        const steps = 40;
        const stepX = dx / steps;
        const stepY = dy / steps;
        let hitX = stepX === 0;
        let hitY = stepY === 0;

        for (let i = 0; i < steps; i++) {
            const nx = hitX ? bestX : bestX + stepX;
            const ny = hitY ? bestY : bestY + stepY;

            if (isValidPos(nx, ny)) {
                bestX = nx;
                bestY = ny;
            } else {
                let moved = false;
                if (!hitX && isValidPos(nx, bestY)) {
                    bestX = nx;
                    moved = true;
                } else {
                    hitX = true;
                }
                if (!hitY && isValidPos(bestX, ny)) {
                    bestY = ny;
                    moved = true;
                } else {
                    hitY = true;
                }
                if (!moved) break;
            }
        }
        return { x: bestX, y: bestY };
    }

    update() {
        this.updateCombatLoop();
        this.updatePlayer();
        this.updateRoomTracking(false);
        this.updateCastleCamera(false);
    }
}
