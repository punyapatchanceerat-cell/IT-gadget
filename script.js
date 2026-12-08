// =========================================================================
// ฟังก์ชันที่ 1: ระบบยินดีต้อนรับเข้าสู่เว็บไซต์ (Welcome & Personalization)
// =========================================================================
const welcomeModal = document.querySelector('#welcomeModal');
const userNameInput = document.querySelector('#userName');
const loginBtn = document.querySelector('#loginBtn');
const loginError = document.querySelector('#loginError');
const welcomeText = document.querySelector('#welcomeText');
const themeToggleBtn = document.querySelector('#themeToggleBtn');

loginBtn.addEventListener('click', () => {
    const name = userNameInput.value.trim();
    if (name === '') {
        loginError.textContent = '⚠️ กรุณากรอกชื่อของคุณก่อนเข้าสู่ระบบ!';
        userNameInput.style.borderColor = 'red';
        return;
    }
    userNameInput.style.borderColor = '';
    loginError.textContent = '';
    welcomeModal.style.display = 'none';
    welcomeText.textContent = `🎄 ยินดีต้อนรับ คุณ${name} เข้าสู่ระบบ`;
});

themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
});


// =========================================================================
// ฟังก์ชันที่ 2: ระบบหน้าร้านขายสินค้าไอที 6 ชิ้น (Interactive Shop & Cart)
// =========================================================================
function createProductSvg(bgStart, bgEnd, accent, emoji, label) {
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
            <defs>
                <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="${bgStart}"/>
                    <stop offset="100%" stop-color="${bgEnd}"/>
                </linearGradient>
            </defs>
            <rect width="320" height="180" fill="url(#g)"/>
            <circle cx="272" cy="34" r="46" fill="${accent}" fill-opacity="0.22"/>
            <circle cx="48" cy="154" r="56" fill="#fbbf24" fill-opacity="0.16"/>
            <circle cx="235" cy="138" r="4" fill="#ffffff" fill-opacity="0.75"/>
            <circle cx="85" cy="42" r="3" fill="#ffffff" fill-opacity="0.7"/>
            <text x="160" y="82" font-size="48" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
            <rect x="64" y="120" width="192" height="28" rx="14" fill="#0f172a" fill-opacity="0.72"/>
            <text x="160" y="135" fill="#fef08a" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${label}</text>
        </svg>
    `.trim();
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const products = [
    {
        id: 1,
        name: "เมาส์ไร้สาย RGB",
        price: 590,
        stock: 15,
        image: createProductSvg("#7f1d1d", "#991b1b", "#fbbf24", "🖱️", "SANTA RGB MOUSE")
    },
    {
        id: 2,
        name: "คีย์บอร์ดกลไก",
        price: 1290,
        stock: 3,
        image: createProductSvg("#14532d", "#166534", "#fde047", "⌨️", "PINE MECHANICAL KB")
    },
    {
        id: 3,
        name: "หูฟังตัดเสียงรบกวน",
        price: 890,
        stock: 8,
        image: createProductSvg("#881337", "#14532d", "#34d399", "🎧", "FESTIVE ANC HEADSET")
    },
    {
        id: 4,
        name: "แผ่นรองเมาส์ไซส์ใหญ่",
        price: 250,
        stock: 2,
        image: createProductSvg("#1e3a8a", "#14532d", "#f87171", "🖥️", "SNOW XL DESK MAT")
    },
    {
        id: 5,
        name: "เว็บแคม Full HD 60fps",
        price: 1150,
        stock: 7,
        image: createProductSvg("#991b1b", "#78350f", "#facc15", "📷", "HOLIDAY HD WEBCAM")
    },
    {
        id: 6,
        name: "ไฟตั้งโต๊ะ LED โทนอุ่น",
        price: 690,
        stock: 12,
        image: createProductSvg("#064e3b", "#7f1d1d", "#fde68a", "💡", "WARM XMAS LAMP")
    }
];

const productListEl = document.querySelector('#productList');
const cartListEl = document.querySelector('#cart');
const totalPriceEl = document.querySelector('#totalPrice');
let totalAmount = 0;

products.forEach(product => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.innerHTML = `
        <div>
            <div class="product-img-wrap">
                <img src="${product.image}" alt="${product.name}" class="product-img">
            </div>
            <h4>${product.name}</h4>
            <p class="product-stock">คงเหลือ ${product.stock} ชิ้น</p>
            <p class="product-price">${product.price.toLocaleString()} บาท</p>
        </div>
        <button type="button" class="btn-primary add-to-cart-btn" data-id="${product.id}">+ เพิ่มลงตะกร้า</button>
    `;
    productListEl.appendChild(card);
});

productListEl.addEventListener('click', (e) => {
    if (e.target.classList.contains('add-to-cart-btn')) {
        const productId = parseInt(e.target.getAttribute('data-id'), 10);
        const selectedProduct = products.find(p => p.id === productId);
        if (selectedProduct) {
            addToCart(selectedProduct);
        }
    }
});

function addToCart(product) {
    const emptyMsg = cartListEl.querySelector('.empty-cart-msg');
    if (emptyMsg) emptyMsg.remove();

    const li = document.createElement('li');
    li.className = 'cart-item';
    li.dataset.price = product.price;
    li.innerHTML = `
        <span>${product.name} (${product.price.toLocaleString()} บ.)</span>
        <button type="button" class="btn-remove" aria-label="ลบรายการ">✕</button>
    `;
    cartListEl.appendChild(li);

    totalAmount += product.price;
    totalPriceEl.textContent = totalAmount.toLocaleString();
}

cartListEl.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-remove')) {
        const itemEl = e.target.parentElement;
        const itemPrice = parseInt(itemEl.dataset.price, 10);

        itemEl.remove();
        totalAmount -= itemPrice;
        totalPriceEl.textContent = totalAmount.toLocaleString();

        if (cartListEl.children.length === 0) {
            cartListEl.innerHTML = '<li class="empty-cart-msg">ยังไม่มีสินค้าในตะกร้า</li>';
        }
    }
});


// =========================================================================
// ฟังก์ชันที่ 3: โซนมินิเกมทดสอบอุปกรณ์ 5 เกม (มีแพ้/ชนะทุกเกม)
// =========================================================================
const gameTabs = document.querySelectorAll('.tab-btn');
const startGameBtn = document.querySelector('#startGameBtn');
const targetBtn = document.querySelector('#targetBtn');
const goalTextEl = document.querySelector('#goalText');
const livesTextEl = document.querySelector('#livesText');
const clickScoreEl = document.querySelector('#clickScore');
const gameResultEl = document.querySelector('#gameResult');

const clickerGameBox = document.querySelector('#clickerGameBox');
const keyGameBox = document.querySelector('#keyGameBox');
const keyPressCountEl = document.querySelector('#keyPressCount');
const sleighBar = document.querySelector('#sleighBar');

const musicGameBox = document.querySelector('#musicGameBox');
const musicPromptEl = document.querySelector('#musicPrompt');
const musicSheetBar = document.querySelector('#musicSheetBar');
const noteBtns = document.querySelectorAll('.note-btn');

const glideGameBox = document.querySelector('#glideGameBox');
const glideDot = document.querySelector('#glideDot');
const hazardDot = document.querySelector('#hazardDot');

const memoryGameBox = document.querySelector('#memoryGameBox');
const memoryStatusText = document.querySelector('#memoryStatusText');
const memoryBtns = document.querySelectorAll('.memory-btn');

// ท่อนฮุกเพลง Jingle Bells เรียงเป็นโน้ตให้กดตาม (E5 E5 E5 | E5 E5 E5 | E5 G5 C5 D5 E5)
const JINGLE_BELLS_NOTES = ['E5', 'E5', 'E5', 'E5', 'E5', 'E5', 'E5', 'G5', 'C5', 'D5', 'E5'];
const NOTE_FREQS = {
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    G5: 783.99
};

const GAME_GOALS = {
    clicker: { target: 15, maxLives: 3, label: 'คลิกให้ครบ 15 ครั้ง', unit: 'ครั้ง' },
    keyboard: { target: 100, maxLives: 1, label: 'ดันแรงดันให้ถึง 100%', unit: '%' },
    music: { target: JINGLE_BELLS_NOTES.length, maxLives: 3, label: `กดโน้ตเพลงให้ครบ ${JINGLE_BELLS_NOTES.length} ตัว`, unit: 'โน้ต' },
    glide: { target: 12, maxLives: 3, label: 'เก็บดาวให้ครบ 12 ดวง', unit: 'ดวง' },
    memory: { target: 3, maxLives: 3, label: 'ผ่านให้ครบ 3 ด่าน (เริ่มที่ 4 ลำดับ)', unit: 'ด่าน' }
};

const PAD_FREQUENCIES = [523.25, 659.25, 783.99, 1046.5];

let currentGame = 'clicker';
let score = 0;
let lives = 3;
let isGameActive = false;

// ตัวแปรเกมที่ 2: แรงดันต้าน
let pressureValue = 25;
let pressureInterval = null;

// ตัวแปรเกมที่ 3: โน้ตเพลงคริสต์มาส
let songIndex = 0;

// ตัวแปรเกมที่ 5: จำลำดับเสียงและปุ่ม 4 ปุ่ม
let sequenceTimers = [];
let memoryLevel = 1;
let memorySequence = [];
let userStepIndex = 0;
let isShowingSequence = false;

function playTone(freq = 659.25, duration = 0.22, type = 'sine') {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
}

function clearSequenceTimers() {
    sequenceTimers.forEach(id => clearTimeout(id));
    sequenceTimers = [];
}

function setNoteBtnsDisabled(disabled) {
    noteBtns.forEach(btn => {
        btn.disabled = disabled;
    });
}

function highlightCurrentSongNote() {
    const targetNote = JINGLE_BELLS_NOTES[songIndex];
    noteBtns.forEach(btn => {
        btn.classList.toggle('cue-note', btn.dataset.note === targetNote);
    });
    musicSheetBar.textContent = `โน้ตที่ ${songIndex + 1} / ${JINGLE_BELLS_NOTES.length}: กดโน้ต ${targetNote}`;
}

function setMemoryPadsDisabled(disabled) {
    memoryBtns.forEach(btn => {
        btn.disabled = disabled;
    });
}

function resetAllMiniGames() {
    isGameActive = false;
    clearInterval(pressureInterval);
    clearSequenceTimers();
    score = 0;
    songIndex = 0;
    memoryLevel = 1;
    memorySequence = [];
    userStepIndex = 0;
    isShowingSequence = false;

    const goal = GAME_GOALS[currentGame];
    lives = goal.maxLives;
    goalTextEl.textContent = goal.label;
    livesTextEl.textContent = lives;
    clickScoreEl.textContent = `0 / ${goal.target} ${goal.unit}`;
    gameResultEl.textContent = '';
    gameResultEl.classList.remove('lose-text');

    pressureValue = 25;
    sleighBar.style.width = `${pressureValue}%`;
    keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;

    noteBtns.forEach(btn => btn.classList.remove('cue-note'));
    musicSheetBar.textContent = 'รอเริ่มเพลง...';
    setNoteBtnsDisabled(true);

    targetBtn.disabled = true;
    glideDot.classList.add('hidden');
    hazardDot.classList.add('hidden');
    setMemoryPadsDisabled(true);
    startGameBtn.disabled = false;
}

function finishGame(message, isWin) {
    isGameActive = false;
    clearInterval(pressureInterval);
    clearSequenceTimers();
    targetBtn.disabled = true;
    glideDot.classList.add('hidden');
    hazardDot.classList.add('hidden');
    setNoteBtnsDisabled(true);
    noteBtns.forEach(btn => btn.classList.remove('cue-note'));
    setMemoryPadsDisabled(true);
    startGameBtn.disabled = false;

    gameResultEl.textContent = message;
    gameResultEl.classList.toggle('lose-text', !isWin);
}

function loseLife(loseMessage) {
    lives--;
    livesTextEl.textContent = Math.max(0, lives);
    playTone(196, 0.28, 'sawtooth');
    if (lives <= 0) {
        finishGame(loseMessage, false);
        return true;
    }
    return false;
}

function switchGameView(gameName) {
    currentGame = gameName;
    resetAllMiniGames();

    gameTabs.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.game === gameName);
    });

    clickerGameBox.classList.toggle('hidden', gameName !== 'clicker');
    keyGameBox.classList.toggle('hidden', gameName !== 'keyboard');
    musicGameBox.classList.toggle('hidden', gameName !== 'music');
    glideGameBox.classList.toggle('hidden', gameName !== 'glide');
    memoryGameBox.classList.toggle('hidden', gameName !== 'memory');

    if (gameName === 'music') {
        musicPromptEl.textContent = 'กด "เริ่มทดสอบ" เพื่อเล่นโน้ตเพลง Jingle Bells ให้ครบตามลำดับ';
    } else if (gameName === 'memory') {
        memoryStatusText.textContent = 'กด "เริ่มทดสอบ" — ด่าน 1 จะสลับเสียงและไฟ 4 ครั้ง แล้วให้กดตาม (ผิด 3 ครั้ง = แพ้!)';
    }
}

gameTabs.forEach(btn => {
    btn.addEventListener('click', () => switchGameView(btn.dataset.game));
});

function moveGlideAndHazard() {
    glideDot.classList.remove('hidden');
    hazardDot.classList.remove('hidden');

    const maxTop = glideGameBox.clientHeight - glideDot.offsetHeight - 14;
    const maxLeft = glideGameBox.clientWidth - glideDot.offsetWidth - 14;

    const starTop = Math.max(14, Math.floor(Math.random() * Math.max(14, maxTop)));
    const starLeft = Math.max(14, Math.floor(Math.random() * Math.max(14, maxLeft)));
    glideDot.style.top = `${starTop}px`;
    glideDot.style.left = `${starLeft}px`;

    let bombTop = Math.max(14, Math.floor(Math.random() * Math.max(14, maxTop)));
    let bombLeft = Math.max(14, Math.floor(Math.random() * Math.max(14, maxLeft)));
    if (Math.abs(bombTop - starTop) < 55 && Math.abs(bombLeft - starLeft) < 55) {
        bombTop = starTop > 100 ? 20 : Math.max(20, maxTop - 20);
    }
    hazardDot.style.top = `${bombTop}px`;
    hazardDot.style.left = `${bombLeft}px`;
}

function flashMemoryPad(padIndex, durationMs = 420) {
    const btn = memoryBtns[padIndex];
    if (!btn) return;
    btn.classList.add('active-tone');
    playTone(PAD_FREQUENCIES[padIndex], durationMs / 1000, 'sine');
    const offTimer = setTimeout(() => {
        btn.classList.remove('active-tone');
    }, durationMs);
    sequenceTimers.push(offTimer);
}

function startMemoryRound() {
    clearSequenceTimers();
    isShowingSequence = true;
    userStepIndex = 0;
    setMemoryPadsDisabled(true);

    const seqLength = 3 + memoryLevel; // ด่าน 1 = 4 ครั้ง
    memorySequence = Array.from({ length: seqLength }, () => Math.floor(Math.random() * 4));
    memoryStatusText.textContent = `ด่านที่ ${memoryLevel}: ฟังเสียงและจำลำดับ ${seqLength} ปุ่ม...`;

    const stepInterval = 680;
    memorySequence.forEach((padIdx, idx) => {
        const playTimer = setTimeout(() => {
            if (!isGameActive || currentGame !== 'memory') return;
            flashMemoryPad(padIdx, 400);
        }, idx * stepInterval);
        sequenceTimers.push(playTimer);
    });

    const doneTimer = setTimeout(() => {
        if (!isGameActive || currentGame !== 'memory') return;
        isShowingSequence = false;
        setMemoryPadsDisabled(false);
        memoryStatusText.textContent = `ถึงตาคุณกดตาม! (กดไปแล้ว 0 / ${seqLength} ปุ่ม)`;
    }, memorySequence.length * stepInterval + 150);
    sequenceTimers.push(doneTimer);
}

startGameBtn.addEventListener('click', () => {
    resetAllMiniGames();
    isGameActive = true;
    startGameBtn.disabled = true;

    if (currentGame === 'clicker') {
        targetBtn.disabled = false;
        moveTargetRandomly();
    } else if (currentGame === 'keyboard') {
        pressureValue = 25;
        sleighBar.style.width = `${pressureValue}%`;
        keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;
        pressureInterval = setInterval(() => {
            if (!isGameActive || currentGame !== 'keyboard') return;
            pressureValue -= 6;
            if (pressureValue <= 0) {
                pressureValue = 0;
                sleighBar.style.width = '0%';
                keyPressCountEl.textContent = 'แรงดันปัจจุบัน: 0%';
                finishGame('💥 แพ้แล้ว! แรงดันลมหนาวดันกลับจนหมดแถบ', false);
                return;
            }
            sleighBar.style.width = `${pressureValue}%`;
            keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;
        }, 180);
    } else if (currentGame === 'music') {
        songIndex = 0;
        setNoteBtnsDisabled(false);
        highlightCurrentSongNote();
        musicPromptEl.textContent = 'กดโน้ตที่เรืองแสงตามลำดับเพื่อบรรเลงเพลง Jingle Bells';
    } else if (currentGame === 'glide') {
        moveGlideAndHazard();
    } else if (currentGame === 'memory') {
        startMemoryRound();
    }
});

// เกม 1: ยิงกล่องของขวัญ
targetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isGameActive || currentGame !== 'clicker') return;
    const goal = GAME_GOALS.clicker;
    score++;
    playTone(784, 0.12, 'triangle');
    clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;
    if (score >= goal.target) {
        finishGame(`🎉 ชนะแล้ว! คลิกกล่องของขวัญครบ ${goal.target} ครั้ง`, true);
    } else {
        moveTargetRandomly();
    }
});

clickerGameBox.addEventListener('click', () => {
    if (!isGameActive || currentGame !== 'clicker') return;
    const isDead = loseLife('❌ แพ้แล้ว! คลิกพลาดนอกปุ่มครบ 3 ครั้ง');
    if (!isDead) {
        moveTargetRandomly();
    }
});

function moveTargetRandomly() {
    const maxTop = clickerGameBox.clientHeight - targetBtn.offsetHeight - 12;
    const maxLeft = clickerGameBox.clientWidth - targetBtn.offsetWidth - 12;
    const randomTop = Math.max(12, Math.floor(Math.random() * Math.max(12, maxTop)));
    const randomLeft = Math.max(12, Math.floor(Math.random() * Math.max(12, maxLeft)));

    targetBtn.style.top = `${randomTop}px`;
    targetBtn.style.left = `${randomLeft}px`;
}

// เกม 2: รัวสเปซบาร์สู้แรงดัน
document.addEventListener('keydown', (e) => {
    if (currentGame === 'keyboard' && isGameActive && e.code === 'Space') {
        e.preventDefault();
        pressureValue = Math.min(100, pressureValue + 5);
        score = pressureValue;
        sleighBar.style.width = `${pressureValue}%`;
        keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;
        clickScoreEl.textContent = `${pressureValue} / 100 %`;

        if (pressureValue >= 100) {
            finishGame('🎉 ชนะแล้ว! กดสเปซบาร์สู้แรงดันจนพุ่งถึง 100%', true);
        }
    }
});

// เกม 3: โน้ตเพลงคริสต์มาส (Jingle Bells)
noteBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        if (!isGameActive || currentGame !== 'music') return;
        const pressedNote = btn.dataset.note;
        const expectedNote = JINGLE_BELLS_NOTES[songIndex];

        if (pressedNote === expectedNote) {
            playTone(NOTE_FREQS[pressedNote] || 659.25, 0.24, 'triangle');
            score++;
            songIndex++;
            clickScoreEl.textContent = `${score} / ${GAME_GOALS.music.target} โน้ต`;

            if (songIndex >= JINGLE_BELLS_NOTES.length) {
                finishGame('🎶 ชนะแล้ว! บรรเลงโน้ตเพลงคริสต์มาสครบทั้งท่อน', true);
            } else {
                highlightCurrentSongNote();
            }
        } else {
            const isDead = loseLife('❌ แพ้แล้ว! กดโน้ตผิดจังหวะเพลงครบ 3 ครั้ง');
            if (!isDead) {
                songIndex = 0;
                score = 0;
                clickScoreEl.textContent = `0 / ${GAME_GOALS.music.target} โน้ต`;
                highlightCurrentSongNote();
                musicPromptEl.textContent = 'กดผิดโน้ต! เริ่มเล่นเพลงใหม่ตั้งแต่โน้ตแรก';
            }
        }
    });
});

// เกม 4: กวาดหิมะเก็บดาว (เก็บดาว 12 ดวงชนะ / โดนทุ่นระเบิด 3 ครั้งแพ้)
glideDot.addEventListener('mouseenter', () => {
    if (!isGameActive || currentGame !== 'glide') return;
    const goal = GAME_GOALS.glide;
    score++;
    playTone(880, 0.14, 'sine');
    clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;
    if (score >= goal.target) {
        finishGame(`🎉 ชนะแล้ว! กวาดเมาส์เก็บดาวครบ ${goal.target} ดวง`, true);
    } else {
        moveGlideAndHazard();
    }
});

hazardDot.addEventListener('mouseenter', () => {
    if (!isGameActive || currentGame !== 'glide') return;
    const isDead = loseLife('💥 แพ้แล้ว! เมาส์โดนทุ่นหิมะครบ 3 ครั้ง');
    if (!isDead) {
        moveGlideAndHazard();
    }
});

// เกม 5: จำลำดับเสียงและปุ่ม (4 ปุ่ม ด่านแรก 4 ครั้ง กดผิด 3 ครั้งแพ้)
memoryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        if (!isGameActive || currentGame !== 'memory' || isShowingSequence) return;
        const pressedPad = parseInt(btn.dataset.pad, 10);
        flashMemoryPad(pressedPad, 220);

        if (pressedPad === memorySequence[userStepIndex]) {
            userStepIndex++;
            memoryStatusText.textContent = `ด่านที่ ${memoryLevel}: ถูกต้อง! (${userStepIndex} / ${memorySequence.length} ปุ่ม)`;

            if (userStepIndex === memorySequence.length) {
                score++;
                const goal = GAME_GOALS.memory;
                clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;

                if (score >= goal.target) {
                    finishGame(`🎉 ชนะแล้ว! ผ่านครบทั้ง ${goal.target} ด่าน`, true);
                } else {
                    memoryLevel++;
                    memoryStatusText.textContent = `ผ่านด่าน ${memoryLevel - 1}! กำลังเตรียมด่านที่ ${memoryLevel}...`;
                    const nextTimer = setTimeout(() => {
                        if (isGameActive && currentGame === 'memory') {
                            startMemoryRound();
                        }
                    }, 800);
                    sequenceTimers.push(nextTimer);
                }
            }
        } else {
            const isDead = loseLife('❌ แพ้แล้ว! จำลำดับปุ่มและเสียงผิดครบ 3 ครั้ง');
            if (!isDead) {
                userStepIndex = 0;
                memoryStatusText.textContent = `กดผิดลำดับ! ฟังลำดับด่านที่ ${memoryLevel} ใหม่อีกครั้ง...`;
                setMemoryPadsDisabled(true);
                const retryTimer = setTimeout(() => {
                    if (isGameActive && currentGame === 'memory') {
                        isShowingSequence = true;
                        memorySequence.forEach((padIdx, idx) => {
                            const t = setTimeout(() => {
                                if (isGameActive && currentGame === 'memory') {
                                    flashMemoryPad(padIdx, 400);
                                }
                            }, idx * 680);
                            sequenceTimers.push(t);
                        });
                        const endT = setTimeout(() => {
                            if (isGameActive && currentGame === 'memory') {
                                isShowingSequence = false;
                                setMemoryPadsDisabled(false);
                                memoryStatusText.textContent = `ลองกดตามใหม่อีกครั้ง (0 / ${memorySequence.length} ปุ่ม)`;
                            }
                        }, memorySequence.length * 680 + 150);
                        sequenceTimers.push(endT);
                    }
                }, 700);
                sequenceTimers.push(retryTimer);
            }
        }
    });
});

switchGameView('clicker');


// =========================================================================
// ฟังก์ชันที่ 4: แบบสอบถามความพึงพอใจและตรวจสอบข้อมูล (Form Validation)
// =========================================================================
const surveyForm = document.querySelector('#surveyForm');
const fullNameInput = document.querySelector('#fullName');
const emailInput = document.querySelector('#userEmail');
const ratingGroup = document.querySelector('#ratingGroup .radio-options');
const feedbackInput = document.querySelector('#feedback');
const formError = document.querySelector('#formError');
const surveySummary = document.querySelector('#surveySummary');

surveyForm.addEventListener('submit', function(e) {
    e.preventDefault();

    emailInput.style.borderColor = '';
    ratingGroup.style.borderColor = 'transparent';
    formError.textContent = '';

    const emailValue = emailInput.value.trim();
    const selectedRating = document.querySelector('input[name="satisfaction"]:checked');
    let isValid = true;

    if (emailValue === '' || !emailValue.includes('@')) {
        emailInput.style.borderColor = 'red';
        isValid = false;
    }

    if (!selectedRating) {
        ratingGroup.style.borderColor = 'red';
        isValid = false;
    }

    if (!isValid) {
        formError.textContent = '⚠️ กรุณากรอกอีเมลให้ถูกต้อง และเลือกระดับความพึงพอใจ';
        return;
    }

    const nameDisplay = fullNameInput.value.trim() || 'ไม่ระบุชื่อ';
    const feedbackDisplay = feedbackInput.value.trim() || '-';

    surveyForm.reset();
    surveyForm.classList.add('hidden');

    surveySummary.classList.remove('hidden');
    surveySummary.innerHTML = `
        <h3>✅ ขอบคุณสำหรับความคิดเห็น!</h3>
        <p><strong>ชื่อ-นามสกุล:</strong> ${nameDisplay}</p>
        <p><strong>อีเมล:</strong> ${emailValue}</p>
        <p><strong>ความพึงพอใจ:</strong> ${selectedRating.value}</p>
        <p><strong>ข้อเสนอแนะ:</strong> ${feedbackDisplay}</p>
    `;
});


// =========================================================================
// ฟังก์ชันที่ 5: แดชบอร์ดสรุปผลและสมุดบันทึกสด (Live Notes & Digital Clock)
// =========================================================================
const liveNote = document.querySelector('#liveNote');
const charCounter = document.querySelector('#charCounter');
const maxChars = 200;

liveNote.addEventListener('input', () => {
    const currentLength = liveNote.value.length;
    charCounter.textContent = `พิมพ์ไปแล้ว: ${currentLength} / ${maxChars} ตัวอักษร`;

    if (currentLength > maxChars) {
        charCounter.style.color = 'red';
        charCounter.style.fontWeight = 'bold';
    } else {
        charCounter.style.color = '';
        charCounter.style.fontWeight = 'normal';
    }
});

const digitalClock = document.querySelector('#digitalClock');

function updateClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    digitalClock.textContent = `${hours}:${minutes}:${seconds}`;
}

updateClock();
setInterval(updateClock, 1000);