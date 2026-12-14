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

// Ptaszek czeka przed startem
function drawReady() {
    context.clearRect(0, 0, board.width, board.height);
    context.drawImage(birdImag, bird.x, bird.y, bird.width, bird.height);

    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 36px sans-serif";
    context.fillText("Przygotuj się!", boardWidth / 2, 200);
    context.font = "24px sans-serif";
    context.fillText("Poziom " + level + " - rury: " + levelGoal(), boardWidth / 2, 245);
    context.font = "16px sans-serif";
    context.fillText("Naciśnij spację, aby rozpocząć.", boardWidth / 2, 400);
}

function drawButton(button, text) {
    context.fillStyle = "#e86101";
    context.fillRect(button.x, button.y, button.width, button.height);
    context.strokeStyle = "white";
    context.lineWidth = 3;
    context.strokeRect(button.x, button.y, button.width, button.height);

    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 28px sans-serif";
    context.fillText(text, button.x + button.width / 2, button.y + 35);
}

// Przygotowuje grę
function startGame() {
    bird.y = birdY; // reset położenia ptaszka
    velocityY = 0; 
    pipeArray = []; // reset tablicy rur
    score = 0; // reset wyniku
    newRecord = false; 
    velocityX = -(baseSpeed + (level - 1) * speedStep); // prędkość rur w zależności od poziomu
    pipeTimer = 0; 
    gameState = "ready"; // zmiana stanu gry 
}

// Pierwszy skok rozpoczynający grę
function jump() {
    if (gameState === "ready") {
        gameState = "playing"; // zmiana stanu gry
        bgm.play(); // odtwarzanie muzyki w tle
    }
    wingSound.play(); // odtwarzanie dźwięku latania
    velocityY = -6; // ptaszek leci
}

// Wyjście z gry
function exitGame() {
    gameState = "exit"; // zmiana stanu gry
    level = 1; 

    context.clearRect(0, 0, board.width, board.height);
    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "36px sans-serif";
    context.fillText("Dzięki za grę!", boardWidth / 2, 280);
    context.font = "16px sans-serif";
    context.fillText("Możesz zamknąć kartę.", boardWidth / 2, 320);
    context.fillText("Kliknij, aby wrócić do menu.", boardWidth / 2, 345);
}

// Zaczyna grę od 1 poziomu
function restartGame() {
    level = 1;
    startGame();
}

// Ilość rur na ukończenie poziomu
function levelGoal() {
    return level * pipesPerLevel;
}

// Zatrzymanie rundy
function stopRound() {
    endTime = Date.now();
    bgm.pause(); // zatrzymanie muzyki w tle
    bgm.currentTime = 0; // reset muzyki
}

function completeLevel() {
    gameState = "levelcomplete"; // zmiana stanu gry
    stopRound(); // zatrzymanie rundy

    context.textAlign = "center";
    context.fillStyle = "white";
    let won = level == maxLevel; // sprawdzenie czy to ostatni poziom

    context.font = "bold 40px sans-serif";
    context.fillText(won ? "Wygrana!" : "Gratulacje!", boardWidth / 2, 210);
    context.font = "24px sans-serif";
    context.fillText(won ? "Wszystkie poziomy za Tobą" : "Poziom " + level + " ukończony", boardWidth / 2, 255);
    context.font = "18px sans-serif";
    context.fillText(won ? "Spacja - od nowa, Esc - menu" : "Spacja - następny poziom, Esc - menu", boardWidth / 2, 300);
    drawRecord();
    drawButton(nextButton, won ? "Od nowa" : "Następny poziom");
    drawButton(menuButton, "Menu");

    level = won ? 1 : level + 1; // po wygranej wraca na poziom 1
}

// Koniec gry
function endGame() {
    gameState = "gameover"; // zmiana stanu gry
    stopRound(); 

    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "45px sans-serif";
    context.fillText("Koniec gry!", boardWidth / 2, 250);
    context.font = "18px sans-serif";
    context.fillText("Spacja - jeszcze raz, Esc - menu", boardWidth / 2, 300);
    drawRecord();
    drawButton(nextButton, "Powtórz");
    drawButton(menuButton, "Menu");
}

// Odczytanie rekordu
function loadRecord() {
    try {
        return Number(localStorage.getItem("flappyRecord")) || 0;
    } catch (e) {
        return o;
    }
}

// Zapisuje nowy rekord
function checkRecord() {
    let pipes = Math.floor(score); // liczba rur
    if (pipes > record) {
        record = pipes;
        newRecord = true;
        try {
            localStorage.setItem("flappyRecord", record);
        } catch (e) {
            // Nie można zapisać rekordu
        }
    }
}

// Wypisanie rekordu
function drawRecord() {
    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 22px sans-serif";
    context.fillText((newRecord ? "Nowy rekord: " : "Rekord: ") + record, boardWidth / 2, 345);
}

function placePipes() {
    if (gameState !== "playing") {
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

function handleKey(e) {
    if (gameState == "exit") {
        return; // po zakończeniu gry klawisze nie działają
    }
    let roundOver = gameState == "gameover" || gameState == "levelcomplete";
    if (e.repeat) {
        return; // trzymanie klawisza liczy się tylko raz
    }
    if (e.code == "Escape" && (roundOver || gameState == "ready")) {
        gameState = "menu";
        return;
    }
    // Skok: spacja, strzałka w górę lub W
    if (e.code == "Space" || e.code == "ArrowUp" || e.code == "KeyW") {
        if (gameState == "ready" || gameState == "playing") {
            jump();
        } else if (!roundOver || Date.now() - endTime > 800) {
            startGame();
        }
    }
}

function handleClick(e) {
    let rect = board.getBoundingClientRect();
    let point = { x : e.clientX - rect.left, y : e.clientY - rect.top, width : 1, height : 1 };

     if (gameState == "ready" || gameState == "playing") {
        jump(); // kliknięcie też skacze
    } else if (gameState == "exit") {
        gameState = "menu";
    } else if (gameState == "menu" && detectCollision(point, exitButton)) {
        exitGame();
    } else if (gameState == "menu" && detectCollision(point, startButton)) {
        startGame();
    } else if (gameState == "menu" && detectCollision(point, restartButton)) {
        restartGame();
    } else if (gameState == "gameover" || gameState == "levelcomplete") {
        if (detectCollision(point, nextButton)) {
            startGame();
        } else if (detectCollision(point, menuButton)) {
            gameState = "menu";
        }
    }
}

function detectCollision(a, b) {
    return a.x < b.x + b.width &&
           a.x + a.width > b.x &&
           a.y < b.y + b.height &&
           a.y + a.height > b.y;
}
