const BASE_CELL_SIZE = 18;
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 3;

let grid = new Map();
let generation = 0;
let intervalId = null;
let isRunning = false;

const camera = { x: -15, y: -15, zoom: 1 };

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const startButton = document.getElementById('start-button');
const clearButton = document.getElementById('clear-button');
const genCounter = document.getElementById('generation-counter');
const cellCounter = document.getElementById('cell-counter');
const zoomDisplay = document.getElementById('zoom-display');

let panning = false;
let painting = false;
let paintStart = { x: 0, y: 0 };
let dragStart = { x: 0, y: 0 };
let cameraStart = { x: 0, y: 0 };
let lastPainted = new Set();

function key(x, y) { return `${x},${y}`; }
function isAlive(x, y) { return grid.has(key(x, y)); }
function toggleCell(x, y) {
    const k = key(x, y);
    if (grid.has(k)) grid.delete(k);
    else grid.set(k, true);
}
function setCell(x, y, v) {
    const k = key(x, y);
    if (v) grid.set(k, true);
    else grid.delete(k);
}
function getCellSize() { return BASE_CELL_SIZE * camera.zoom; }

function getVisibleBounds() {
    const cs = getCellSize();
    return {
        sc: Math.floor(camera.x) - 1,
        sr: Math.floor(camera.y) - 1,
        ec: Math.ceil(camera.x + canvas.width / cs) + 1,
        er: Math.ceil(camera.y + canvas.height / cs) + 1
    };
}

function screenToGrid(sx, sy) {
    const cs = getCellSize();
    return { x: Math.floor(sx / cs + camera.x), y: Math.floor(sy / cs + camera.y) };
}

function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
}

function getNeighbors(x, y) {
    let c = 0;
    for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
            if ((dx || dy) && isAlive(x + dx, y + dy)) c++;
    return c;
}

function updateGame() {
    const ng = new Map();
    const tc = new Set();
    for (const k of grid.keys()) {
        const [x, y] = k.split(',').map(Number);
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++)
                tc.add(key(x + dx, y + dy));
    }
    for (const k of tc) {
        const [x, y] = k.split(',').map(Number);
        const n = getNeighbors(x, y);
        const a = grid.has(k);
        if (a && (n === 2 || n === 3)) ng.set(k, true);
        else if (!a && n === 3) ng.set(k, true);
    }
    grid = ng;
    generation++;
    render();
}

function render() {
    const cs = getCellSize();
    const w = canvas.width / (window.devicePixelRatio || 1);
    const h = canvas.height / (window.devicePixelRatio || 1);

    ctx.clearRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
    grad.addColorStop(0, '#1a1a2e');
    grad.addColorStop(1, '#0f0f1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const { sc, sr, ec, er } = getVisibleBounds();

    if (cs >= 4) {
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let c = sc; c <= ec; c++) {
            const x = (c - camera.x) * cs;
            if (x >= 0 && x <= w) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
        }
        for (let r = sr; r <= er; r++) {
            const y = (r - camera.y) * cs;
            if (y >= 0 && y <= h) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
        }
        ctx.stroke();
    }

    for (const k of grid.keys()) {
        const [x, y] = k.split(',').map(Number);
        if (x < sc || x > ec || y < sr || y > er) continue;
        const sx = (x - camera.x) * cs;
        const sy = (y - camera.y) * cs;
        const pad = Math.max(0.5, cs * 0.06);
        const sz = cs - pad * 2;
        ctx.shadowColor = 'rgba(0,210,255,0.5)';
        ctx.shadowBlur = cs * 0.6;
        ctx.fillStyle = '#00d2ff';
        const r2 = Math.min(3, sz * 0.25);
        const x2 = sx + pad, y2 = sy + pad;
        ctx.beginPath();
        ctx.moveTo(x2 + r2, y2);
        ctx.arcTo(x2 + sz, y2, x2 + sz, y2 + sz, r2);
        ctx.arcTo(x2 + sz, y2 + sz, x2, y2 + sz, r2);
        ctx.arcTo(x2, y2 + sz, x2, y2, r2);
        ctx.arcTo(x2, y2, x2 + sz, y2, r2);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    genCounter.textContent = generation;
    cellCounter.textContent = grid.size;
    zoomDisplay.textContent = Math.round(camera.zoom * 100) + '%';
}

startButton.addEventListener('click', () => {
    if (isRunning) {
        clearInterval(intervalId);
        intervalId = null;
        isRunning = false;
        startButton.textContent = '▶ Iniciar';
        startButton.classList.remove('paused');
    } else {
        if (intervalId) clearInterval(intervalId);
        intervalId = setInterval(updateGame, 100);
        isRunning = true;
        startButton.textContent = '⏸ Pausar';
        startButton.classList.add('paused');
    }
});

clearButton.addEventListener('click', () => {
    if (isRunning) {
        clearInterval(intervalId);
        intervalId = null;
        isRunning = false;
        startButton.textContent = '▶ Iniciar';
        startButton.classList.remove('paused');
    }
    grid.clear();
    generation = 0;
    render();
});

// --- Mouse events ---

canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1) {
        e.preventDefault();
        panning = true;
        dragStart = { x: e.clientX, y: e.clientY };
        cameraStart = { x: camera.x, y: camera.y };
        return;
    }
    if (e.button === 0) {
        painting = true;
        lastPainted.clear();
        const rect = canvas.getBoundingClientRect();
        const { x, y } = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
        const k = key(x, y);
        setCell(x, y, true);
        lastPainted.add(k);
        render();
    }
});

document.addEventListener('mousemove', (e) => {
    if (panning) {
        const cs = getCellSize();
        camera.x = cameraStart.x - (e.clientX - dragStart.x) / cs;
        camera.y = cameraStart.y - (e.clientY - dragStart.y) / cs;
        render();
        return;
    }
    if (painting) {
        const rect = canvas.getBoundingClientRect();
        const { x, y } = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
        const k = key(x, y);
        if (!lastPainted.has(k)) {
            setCell(x, y, true);
            lastPainted.add(k);
            render();
        }
    }
});

document.addEventListener('mouseup', (e) => {
    if (e.button === 1 && panning) {
        panning = false;
    }
    if (e.button === 0 && painting) {
        painting = false;
        lastPainted.clear();
    }
});

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const oldCs = getCellSize();
    const gx = mx / oldCs + camera.x;
    const gy = my / oldCs + camera.y;
    const factor = e.deltaY > 0 ? 1 / 1.1 : 1.1;
    camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
    const newCs = getCellSize();
    camera.x = gx - mx / newCs;
    camera.y = gy - my / newCs;
    render();
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', resizeCanvas);

resizeCanvas();
render();
