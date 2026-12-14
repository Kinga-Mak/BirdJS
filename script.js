// Zmienne dla planszy
let board;
let boardWidth = 360;
let boardHeight = 640;
let context;

// Zmienne dla ptaszka
let birdWidth = 34; // ptak ma 408 \ 228 px
let birdHeight = 24;
let birdX = boardWidth / 8;
let birdY = boardHeight / 2;
let birdImag;

// Ptaszek
let bird = {
    x : birdX,
    y : birdY,
    width : birdWidth,
    height : birdHeight
}

// Rury - przeszkody
let pipeArray = [];
let pipeWidth = 64; // 384 px na 3072 px
let pipeHeight = 512;
let pipeX = boardWidth;
let pipeY = 0;
let pipeTimer = 0;

// Gra liczy 60 fps niezależnie od monitora
let stepTime = 1000 / 60;
let lastTime; // czas poprzedniej klatki
let waitingTime = 0; // czas oczekiwania na kolejną klatkę

let topPipeImg;
let bottomPipeImg;

// Ruch
let velocityX = -2; // ruch w lewo
let velocityY = 0; // Szybkość skakania ptaszka
let gravity = 0.4; // grawitacja
let baseSpeed = 2; // prędkość przesuwania rur
let speedStep = 0.3; // przyspieszenie przesuwania rur na kolejnych poziomach

// let gameOver = false;
let gameState = "menu"; // menu, playing, gameover, ready, exit, levelcomplete
let score = 0;

// Rekord
let record = loadRecord();
let newRecord = false; // Czy pobito rekord

// Poziomy
let level = 1;
let pipesPerLevel = 3; // + liczba rur do przejścia na każdy kolejny poziom
let maxLevel = 3; // Maksymalny poziom na ukończenie gry
let endTime = 0; // Czas zakończenia poziomu

// Przyciski / Menu
let startButton = { x : 100, y : 380, width : 160, height : 50 };
let nextButton = { x : 50, y : 380, width : 260, height : 50 };
let menuButton = { x : 100, y : 445, width : 160, height : 50 };
let restartButton = { x : 100, y : 445, width : 160, height : 50 };
let exitButton = { x : 100, y : 510, width : 160, height : 50 };

// Dźwięki
let wingSound = new Audio("./sfx_wing.wav");
let hitSound = new Audio("./sfx_hit.wav");
let bgm = new Audio("./bgm_mario.mp3");
bgm.loop = true; // pętla muzyki

window.onload = function() {
    board = document.getElementById("board");
    board.width = boardWidth;
    board.height = boardHeight;
    context = board.getContext("2d");

    // Wklejanie obrazka ptaszka
    birdImag = new Image();
    birdImag.src = "./flappybird.png";
    birdImag.onload = function() {
    context.drawImage(birdImag, bird.x, bird.y, bird.width, bird.height);
    }

    // Wklejanie obrazków rur
    topPipeImg = new Image();
    topPipeImg.src = "./toppipe.png";
    bottomPipeImg = new Image();
    bottomPipeImg.src = "./bottompipe.png";

    // Wymusza game loop
    requestAnimationFrame(update);
    setInterval(placePipes, 1500); // co 1,5 sekundy
    document.addEventListener("keydown", moveBird); // Przycisk wymusza funkcję moveBird
}

// Game loop
function gameLoop(time) {
    requestAnimationFrame(gameLoop);
    if (lastTime === undefined) {
        lastTime = time;
    }
    // limit 100 ms
    waitingTime += Math.min(time - lastTime, 100);
    lastTime = time;

    while (waitingTime >= stepTime) {
        update();
        waitingTime -= stepTime;
    }
}

// Jeden krok gry
function update() {
    if (gameState === "menu") {
        drawMenu();
        return;
    }
    if (gameState === "ready") {
        drawReady();
        return;
    }
    if (gameState === "gameover" || gameState === "levelcomplete" || gameState === "exit") {
        return;
    }
    // Czyścimy poprzednią klatkę
    context.clearRect(0, 0, board.width, board.height);

    // Wklejamy ptaszka
    velocityY += gravity;
    bird.y = Math.max(bird.y + velocityY, 0); // ptaszek spada z grawitacją z limitem ekranu
    context.drawImage(birdImag, bird.x, bird.y, bird.width, bird.height);

    let dead = bird.y > board.height; // ptaszek spadł poza ekran

    // Szybkość rur w zależności od poziomu
    pipeTimer++;
    if (pipeTimer >= 180 / -velocityX) {
        placePipes();
        pipeTimer = 0;
    }

    // Wklejamy rury
    for (let i = 0; i < pipeArray.length; i++) {
        let pipe = pipeArray[i];
        pipe.x += velocityX; // przesuwanie rur w lewo
        context.drawImage(pipe.img, pipe.x, pipe.y, pipe.width, pipe.height);

        if (!pipe.passed && bird.x > pipe.x + pipe.width) { //Kiedy ptaszek przeleci przez rurę
            score += 0.5; // dodawanie 1 punktu za każdą rurę
            pipe.passed = true;
            checkRecord(); // sprawdzanie rekordu
        }

        if (detectCollision(bird, pipe)) {
            hitSound.play(); // odtwarzanie dźwięku kolizji
            dead = true;
        }
    }

    // Czyszczenie niewidocznych rur
    while (pipeArray.length > 0 && pipeArray[0].x < -pipeWidth) {
        pipeArray.shift(); // usuwanie pierwszego elementu tablicy rur
    }

    // Wynik
    context.textAlign = "left";
    context.fillStyle = "white"; // kolor wyniku
    context.font = "45px sans-serif";
    context.fillText(score + " / " + levelGoal(), 5, 45); // wynik i cel poziomu
    context.font = "20px sans-serif";
    context.fillText("Poziom " + level, 5, 75);

    if (dead) {
        endGame();
    }
    else if (score >= levelGoal()) {
        completeLevel();
    }
}

// Menu
function drawMenu() {
    context.clearRect(0, 0, board.width, board.height);
    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 48px sans-serif";
    context.fillText("Flappy Bird", boardWidth / 2, 160);

    // Zasady gry
    context.font = "16px sans-serif";
    context.fillText("Przelatuj między rurami i ich nie dotykaj.", boardWidth / 2, 195);
    context.fillText("Wygraj wszystkie " + maxLevel + " poziomy, aby ukończyć grę!", boardWidth / 2, 218);

    let offset = Math.sin(Date.now() / 250) * 8; // animacja ptaszka
    context.drawImage(birdImag, boardWidth / 2 - birdWidth, 240 + offset, birdWidth * 2, birdHeight * 2);

    context.fillStyle = "white";
    context.font = "24px sans-serif";
    context.fillText("Poziom " + level + "  |  Rekord: " + record, boardWidth / 2, 350);

    // Przyciski
    drawButton(startButton, "Graj");
    drawButton(restartButton, "Restart");
    drawButton(exitButton, "Zakończ");

    context.fillStyle = "white";
    context.font = "16px sans-serif";
    context.fillText("Spacja / W / strzałka w górę - skok", boardWidth / 2, 600);
}

function placePipes() {
    if (gameOver) {
        return;
    }
    // Losowa wysokość
    let randomPipeY = pipeY - pipeHeight / 4 - Math.random() * (pipeHeight / 2);
    let openingSpace = boardHeight / 4; // przestrzeń między rurami

    let topPipe = {
        img : topPipeImg,
        x : pipeX,
        y : randomPipeY,
        width : pipeWidth,
        height : pipeHeight,
        passed : false, 
    }
    pipeArray.push(topPipe); // Dodanie do tablicy

    let bottomPipe = {
        img : bottomPipeImg,
        x : pipeX,
        y : randomPipeY + pipeHeight + openingSpace,
        width : pipeWidth,
        height : pipeHeight,
        passed : false,
    }
    pipeArray.push(bottomPipe); // Dodanie do tablicy
}

function moveBird(e) {
    // Skok
    if (e.code == "Space" || e.code == "ArrowUp" || e.code == "KeyW") { //Spacja lub strzałka w górę lub W
        if (bgm.paused) {
            bgm.play(); // odtwarzanie muzyki w tle
        }
        wingSound.play(); // odtwarzanie dźwięku latania
        velocityY = -6; // ptaszek skacze

        // Reset gry
        if (gameOver) {
            bird.y = birdY; // reset położenia ptaszka
            pipeArray = []; // reset tablicy
            score = 0; // reset wyniku
            gameOver = false; 
        }
    }
}

function detectCollision(a, b) {
    return a.x < b.x + b.width &&
           a.x + a.width > b.x &&
           a.y < b.y + b.height &&
           a.y + a.height > b.y;
}
