// ------------------------------------------------------------------------
// Bubble Shooter Game Tutorial With HTML5 And JavaScript
// Copyright (c) 2015 Rembound.com
// 
// This program is free software: you can redistribute it and/or modify  
// it under the terms of the GNU General Public License as published by  
// the Free Software Foundation, either version 3 of the License, or  
// (at your option) any later version.
// 
// This program is distributed in the hope that it will be useful,  
// but WITHOUT ANY WARRANTY; without even the implied warranty of  
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the  
// GNU General Public License for more details.  
// 
// You should have received a copy of the GNU General Public License  
// along with this program.  If not, see http://www.gnu.org/licenses/.
//
// http://rembound.com/articles/bubble-shooter-game-tutorial-with-html5-and-javascript
// ------------------------------------------------------------------------

// The function gets called when the window is fully loaded
window.onload = function() {
    // Get the canvas and context
    var canvas = document.getElementById("viewport");
    var context = canvas.getContext("2d");
    
    // Timing and frames per second
    var lastframe = 0;
    var fpstime = 0;
    var framecount = 0;
    var fps = 0;
    
    var initialized = false;
    
    // Game board (level layout)
    var level = {
        x: 4,           // X position
        y: 83,          // Y position
        width: 0,       // Width, gets calculated
        height: 0,      // Height, gets calculated
        columns: 15,    // Number of tile columns
        rows: 14,       // Number of tile rows
        tilewidth: 40,  // Visual width of a tile
        tileheight: 40, // Visual height of a tile
        rowheight: 34,  // Height of a row
        radius: 20,     // Bubble collision radius
        tiles: []       // The two-dimensional tile array
    };

    // Define a tile class
    var Tile = function(x, y, type, shift) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.removed = false;
        this.shift = shift;
        this.velocity = 0;
        this.alpha = 1;
        this.processed = false;
    };
    
    // Player
    var player = {
        x: 0,
        y: 0,
        angle: 0,
        tiletype: 0,
        bubble: {
                    x: 0,
                    y: 0,
                    angle: 0,
                    speed: 1000,
                    dropspeed: 900,
                    tiletype: 0,
                    visible: false
                },
        nextbubble: {
                        x: 0,
                        y: 0,
                        tiletype: 0
                    }
    };
    
    // Neighbor offset table
    var neighborsoffsets = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], // Even row tiles
                            [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];  // Odd row tiles
    
    // Number of different colors
    var bubblecolors = 7;
    
    // Game states
    var gamestates = { init: 0, ready: 1, shootbubble: 2, removecluster: 3, gameover: 4, paused: 5 };
    var gamestate = gamestates.init;
    
    // Score and stats
    var score = 0;
    var highScore = 0;
    var currentLevel = 1;
    var bubblesShot = 0;
    var combos = 0;
    var maxCombo = 0;
    var currentCombo = 0;
    var comboMultiplier = 1;
    var comboTimeLeft = 0;
    var comboTimeout = 2.0; // seconds to maintain combo
    
    var turncounter = 0;
    var rowoffset = 0;
    
    // Animation variables
    var animationstate = 0;
    var animationtime = 0;
    
    // Clusters
    var showcluster = false;
    var cluster = [];
    var floatingclusters = [];
    
    // Trajectory prediction
    var trajectoryPath = [];
    var showTrajectory = true;
    var lastTrajectoryAngle = -1;
    var trajectoryCache = null;
    
    // Particle effects
    var particles = [];
    
    // Particle class
    var Particle = function(x, y, vx, vy, color, life) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        this.size = Math.random() * 4 + 2;
    };
    
    // Images
    var images = [];
    var bubbleimage;
    
    // Image loading global variables
    var loadcount = 0;
    var loadtotal = 0;
    var preloaded = false;
    
    // Load images
    function loadImages(imagefiles) {
        // Initialize variables
        loadcount = 0;
        loadtotal = imagefiles.length;
        preloaded = false;
        
        // Load the images
        var loadedimages = [];
        for (var i=0; i<imagefiles.length; i++) {
            // Create the image object
            var image = new Image();
            
            // Add onload event handler
            image.onload = function () {
                loadcount++;
                if (loadcount == loadtotal) {
                    // Done loading
                    preloaded = true;
                }
            };
            
            // Set the source url of the image
            image.src = imagefiles[i];
            
            // Save to the image array
            loadedimages[i] = image;
        }
        
        // Return an array of images
        return loadedimages;
    }
    
    // Initialize the game
    function init() {
        // Load images
        images = loadImages(["bubble-sprites.png"]);
        bubbleimage = images[0];
    
        // Add mouse events
        canvas.addEventListener("mousemove", onMouseMove);
        canvas.addEventListener("mousedown", onMouseDown);
        
        // Add keyboard events
        window.addEventListener("keydown", onKeyDown);
        
        // Load high score from localStorage
        try {
            var savedHighScore = localStorage.getItem('bubbleShooterHighScore');
            if (savedHighScore) {
                highScore = parseInt(savedHighScore, 10);
            }
        } catch(e) {
            // localStorage not available
        }
        
        // Initialize the two-dimensional tile array
        for (var i=0; i<level.columns; i++) {
            level.tiles[i] = [];
            for (var j=0; j<level.rows; j++) {
                // Define a tile type and a shift parameter for animation
                level.tiles[i][j] = new Tile(i, j, 0, 0);
            }
        }
        
        level.width = level.columns * level.tilewidth + level.tilewidth/2;
        level.height = (level.rows-1) * level.rowheight + level.tileheight;
        
        // Init the player
        player.x = level.x + level.width/2 - level.tilewidth/2;
        player.y = level.y + level.height;
        player.angle = 90;
        player.tiletype = 0;
        
        player.nextbubble.x = player.x - 2 * level.tilewidth;
        player.nextbubble.y = player.y;
        
        // New game
        newGame();
        
        // Enter main loop
        main(0);
    }
    
    // Main loop
    function main(tframe) {
        // Request animation frames
        window.requestAnimationFrame(main);

        if (!initialized) {
            // Preloader
            
            // Clear the canvas
            context.clearRect(0, 0, canvas.width, canvas.height);
            
            // Draw the frame
            drawFrame();
            
            // Draw a progress bar
            var loadpercentage = loadcount/loadtotal;
            context.strokeStyle = "#ff8080";
            context.lineWidth=3;
            context.strokeRect(18.5, 0.5 + canvas.height - 51, canvas.width-37, 32);
            context.fillStyle = "#ff8080";
            context.fillRect(18.5, 0.5 + canvas.height - 51, loadpercentage*(canvas.width-37), 32);
            
            // Draw the progress text
            var loadtext = "Loaded " + loadcount + "/" + loadtotal + " images";
            context.fillStyle = "#000000";
            context.font = "16px Verdana";
            context.fillText(loadtext, 18, 0.5 + canvas.height - 63);
            
            if (preloaded) {
                // Add a delay for demonstration purposes
                setTimeout(function(){initialized = true;}, 1000);
            }
        } else {
            // Update and render the game
            update(tframe);
            render();
        }
    }
    
    // Update the game state
    function update(tframe) {
        var dt = (tframe - lastframe) / 1000;
        lastframe = tframe;
        
        // Clamp delta time to prevent large jumps (max 1/30 second = ~33ms)
        if (dt > 0.033) {
            dt = 0.033;
        }
        
        // Update the fps counter
        updateFps(dt);
        
        // Update particles
        updateParticles(dt);
        
        // Update combo timer
        if (comboTimeLeft > 0) {
            comboTimeLeft -= dt;
            if (comboTimeLeft <= 0) {
                // Combo ended
                if (currentCombo > maxCombo) {
                    maxCombo = currentCombo;
                }
                currentCombo = 0;
                comboMultiplier = 1;
            }
        }
        
        if (gamestate == gamestates.ready) {
            // Game is ready for player input
        } else if (gamestate == gamestates.shootbubble) {
            // Bubble is moving
            stateShootBubble(dt);
        } else if (gamestate == gamestates.removecluster) {
            // Remove cluster and drop tiles
            stateRemoveCluster(dt);
        }
    }
    
    function setGameState(newgamestate) {
        gamestate = newgamestate;
        
        animationstate = 0;
        animationtime = 0;
    }
    
    function stateShootBubble(dt) {
        // Bubble is moving
        
        // Move the bubble in the direction of the mouse
        player.bubble.x += dt * player.bubble.speed * Math.cos(degToRad(player.bubble.angle));
        player.bubble.y += dt * player.bubble.speed * -1*Math.sin(degToRad(player.bubble.angle));
        
        // Handle left and right collisions with the level
        if (player.bubble.x <= level.x) {
            // Left edge
            player.bubble.angle = 180 - player.bubble.angle;
            player.bubble.x = level.x;
        } else if (player.bubble.x + level.tilewidth >= level.x + level.width) {
            // Right edge
            player.bubble.angle = 180 - player.bubble.angle;
            player.bubble.x = level.x + level.width - level.tilewidth;
        }
 
        // Collisions with the top of the level
        if (player.bubble.y <= level.y) {
            // Top collision
            player.bubble.y = level.y;
            snapBubble();
            return;
        }
        
        // Collisions with other tiles - optimized to only check nearby tiles
        var bubbleCenterX = player.bubble.x + level.tilewidth/2;
        var bubbleCenterY = player.bubble.y + level.tileheight/2;
        var checkRadius = level.radius * 2.5; // Check radius for nearby tiles
        
        // Calculate which tiles to check based on bubble position
        var minCol = Math.max(0, Math.floor((bubbleCenterX - checkRadius - level.x) / level.tilewidth));
        var maxCol = Math.min(level.columns - 1, Math.ceil((bubbleCenterX + checkRadius - level.x) / level.tilewidth));
        var minRow = Math.max(0, Math.floor((bubbleCenterY - checkRadius - level.y) / level.rowheight));
        var maxRow = Math.min(level.rows - 1, Math.ceil((bubbleCenterY + checkRadius - level.y) / level.rowheight));
        
        for (var i = minCol; i <= maxCol; i++) {
            for (var j = minRow; j <= maxRow; j++) {
                var tile = level.tiles[i][j];
                
                // Skip empty tiles
                if (tile.type < 0) {
                    continue;
                }
                
                // Quick distance check before expensive intersection test
                var coord = getTileCoordinate(i, j);
                var tileCenterX = coord.tilex + level.tilewidth/2;
                var tileCenterY = coord.tiley + level.tileheight/2;
                var dx = bubbleCenterX - tileCenterX;
                var dy = bubbleCenterY - tileCenterY;
                var distSq = dx * dx + dy * dy;
                var minDistSq = (level.radius * 2) * (level.radius * 2);
                
                // Skip if too far away (squared distance check is faster)
                if (distSq > minDistSq) {
                    continue;
                }
                
                // Check for intersections
                if (circleIntersection(bubbleCenterX, bubbleCenterY,
                                       level.radius,
                                       tileCenterX, tileCenterY,
                                       level.radius)) {
                                        
                    // Intersection with a level bubble
                    snapBubble();
                    return;
                }
            }
        }
    }
    
    function stateRemoveCluster(dt) {
        if (animationstate == 0) {
            resetRemoved();
            
            // Mark the tiles as removed
            for (var i=0; i<cluster.length; i++) {
                // Set the removed flag
                cluster[i].removed = true;
            }
            
            // Calculate combo
            var clusterSize = cluster.length;
            var floatingSize = 0;
            for (var i=0; i<floatingclusters.length; i++) {
                floatingSize += floatingclusters[i].length;
            }
            
            // Combo system: if bubbles were removed recently, increase combo
            if (comboTimeLeft > 0) {
                currentCombo++;
                combos++;
                comboMultiplier = Math.min(1 + currentCombo * 0.2, 3); // Max 3x multiplier
            } else {
                currentCombo = 1;
                comboMultiplier = 1;
            }
            comboTimeLeft = comboTimeout;
            
            // Add cluster score with combo multiplier
            var baseScore = clusterSize * 100;
            var floatingScore = floatingSize * 100;
            var totalScore = Math.floor((baseScore + floatingScore) * comboMultiplier);
            score += totalScore;
            
            // Create particles for each popped bubble
            for (var i=0; i<cluster.length; i++) {
                var tile = cluster[i];
                var coord = getTileCoordinate(tile.x, tile.y);
                createParticles(coord.tilex + level.tilewidth/2, coord.tiley + level.tileheight/2, tile.type);
            }
            
            // Find floating clusters
            floatingclusters = findFloatingClusters();
            
            if (floatingclusters.length > 0) {
                // Setup drop animation
                for (var i=0; i<floatingclusters.length; i++) {
                    for (var j=0; j<floatingclusters[i].length; j++) {
                        var tile = floatingclusters[i][j];
                        tile.shift = 0;
                        tile.shift = 1;
                        tile.velocity = player.bubble.dropspeed;
                        
                        // Create particles for floating bubbles
                        var coord = getTileCoordinate(tile.x, tile.y);
                        createParticles(coord.tilex + level.tilewidth/2, coord.tiley + level.tileheight/2, tile.type);
                    }
                }
            }
            
            animationstate = 1;
        }
        
        if (animationstate == 1) {
            // Pop bubbles
            var tilesleft = false;
            for (var i=0; i<cluster.length; i++) {
                var tile = cluster[i];
                
                if (tile.type >= 0) {
                    tilesleft = true;
                    
                    // Alpha animation
                    tile.alpha -= dt * 15;
                    if (tile.alpha < 0) {
                        tile.alpha = 0;
                    }

                    if (tile.alpha == 0) {
                        tile.type = -1;
                        tile.alpha = 1;
                    }
                }                
            }
            
            // Drop bubbles
            for (var i=0; i<floatingclusters.length; i++) {
                for (var j=0; j<floatingclusters[i].length; j++) {
                    var tile = floatingclusters[i][j];
                    
                    if (tile.type >= 0) {
                        tilesleft = true;
                        
                        // Accelerate dropped tiles
                        tile.velocity += dt * 700;
                        tile.shift += dt * tile.velocity;
                            
                        // Alpha animation
                        tile.alpha -= dt * 8;
                        if (tile.alpha < 0) {
                            tile.alpha = 0;
                        }

                        // Check if the bubbles are past the bottom of the level
                        if (tile.alpha == 0 || (tile.y * level.rowheight + tile.shift > (level.rows - 1) * level.rowheight + level.tileheight)) {
                            tile.type = -1;
                            tile.shift = 0;
                            tile.alpha = 1;
                        }
                    }

                }
            }
            
            if (!tilesleft) {
                // Next bubble
                nextBubble();
                
                // Check for game over
                var tilefound = false
                for (var i=0; i<level.columns; i++) {
                    for (var j=0; j<level.rows; j++) {
                        if (level.tiles[i][j].type != -1) {
                            tilefound = true;
                            break;
                        }
                    }
                }
                
                if (tilefound) {
                    setGameState(gamestates.ready);
                } else {
                    // No tiles left, game over - check for high score
                    if (score > highScore) {
                        highScore = score;
                        try {
                            localStorage.setItem('bubbleShooterHighScore', highScore.toString());
                        } catch(e) {
                            // localStorage not available
                        }
                    }
                    setGameState(gamestates.gameover);
                }
            }
        }
    }
    
    // Snap bubble to the grid
    function snapBubble() {
        // Get the grid position
        var centerx = player.bubble.x + level.tilewidth/2;
        var centery = player.bubble.y + level.tileheight/2;
        var gridpos = getGridPosition(centerx, centery);

        // Make sure the grid position is valid
        if (gridpos.x < 0) {
            gridpos.x = 0;
        }
            
        if (gridpos.x >= level.columns) {
            gridpos.x = level.columns - 1;
        }

        if (gridpos.y < 0) {
            gridpos.y = 0;
        }
            
        if (gridpos.y >= level.rows) {
            gridpos.y = level.rows - 1;
        }

        // Check if the tile is empty
        var addtile = false;
        if (level.tiles[gridpos.x][gridpos.y].type != -1) {
            // Tile is not empty, shift the new tile downwards
            for (var newrow=gridpos.y+1; newrow<level.rows; newrow++) {
                if (level.tiles[gridpos.x][newrow].type == -1) {
                    gridpos.y = newrow;
                    addtile = true;
                    break;
                }
            }
        } else {
            addtile = true;
        }

        // Add the tile to the grid
        if (addtile) {
            // Hide the player bubble
            player.bubble.visible = false;
        
            // Set the tile
            level.tiles[gridpos.x][gridpos.y].type = player.bubble.tiletype;
            
            // Check for game over
            if (checkGameOver()) {
                return;
            }
            
            // Find clusters
            cluster = findCluster(gridpos.x, gridpos.y, true, true, false);
            
            if (cluster.length >= 3) {
                // Remove the cluster
                setGameState(gamestates.removecluster);
                return;
            }
        }
        
        // No clusters found - reset combo
        comboTimeLeft = 0;
        currentCombo = 0;
        comboMultiplier = 1;
        
        // Increment bubbles shot
        bubblesShot++;
        
        // No clusters found
        turncounter++;
        if (turncounter >= 5) {
            // Add a row of bubbles
            addBubbles();
            turncounter = 0;
            rowoffset = (rowoffset + 1) % 2;
            currentLevel++; // Increment level
            
            if (checkGameOver()) {
                return;
            }
        }

        // Next bubble
        nextBubble();
        setGameState(gamestates.ready);
    }
    
    function checkGameOver() {
        // Check for game over
        for (var i=0; i<level.columns; i++) {
            // Check if there are bubbles in the bottom row
            if (level.tiles[i][level.rows-1].type != -1) {
                // Game over
                nextBubble();
                setGameState(gamestates.gameover);
                return true;
            }
        }
        
        return false;
    }
    
    function addBubbles() {
        // Move the rows downwards
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows-1; j++) {
                level.tiles[i][level.rows-1-j].type = level.tiles[i][level.rows-1-j-1].type;
            }
        }
        
        // Add a new row of bubbles at the top
        for (var i=0; i<level.columns; i++) {
            // Add random, existing, colors
            level.tiles[i][0].type = getExistingColor();
        }
    }
    
    // Find the remaining colors
    function findColors() {
        var foundcolors = [];
        var colortable = [];
        for (var i=0; i<bubblecolors; i++) {
            colortable.push(false);
        }
        
        // Check all tiles
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows; j++) {
                var tile = level.tiles[i][j];
                if (tile.type >= 0) {
                    if (!colortable[tile.type]) {
                        colortable[tile.type] = true;
                        foundcolors.push(tile.type);
                    }
                }
            }
        }
        
        return foundcolors;
    }
    
    // Find cluster at the specified tile location
    function findCluster(tx, ty, matchtype, reset, skipremoved) {
        // Reset the processed flags
        if (reset) {
            resetProcessed();
        }
        
        // Get the target tile. Tile coord must be valid.
        var targettile = level.tiles[tx][ty];
        
        // Initialize the toprocess array with the specified tile
        var toprocess = [targettile];
        targettile.processed = true;
        var foundcluster = [];

        while (toprocess.length > 0) {
            // Pop the last element from the array
            var currenttile = toprocess.pop();
            
            // Skip processed and empty tiles
            if (currenttile.type == -1) {
                continue;
            }
            
            // Skip tiles with the removed flag
            if (skipremoved && currenttile.removed) {
                continue;
            }
            
            // Check if current tile has the right type, if matchtype is true
            if (!matchtype || (currenttile.type == targettile.type)) {
                // Add current tile to the cluster
                foundcluster.push(currenttile);
                
                // Get the neighbors of the current tile
                var neighbors = getNeighbors(currenttile);
                
                // Check the type of each neighbor
                for (var i=0; i<neighbors.length; i++) {
                    if (!neighbors[i].processed) {
                        // Add the neighbor to the toprocess array
                        toprocess.push(neighbors[i]);
                        neighbors[i].processed = true;
                    }
                }
            }
        }
        
        // Return the found cluster
        return foundcluster;
    }
    
    // Find floating clusters
    function findFloatingClusters() {
        // Reset the processed flags
        resetProcessed();
        
        var foundclusters = [];
        
        // Check all tiles
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows; j++) {
                var tile = level.tiles[i][j];
                if (!tile.processed) {
                    // Find all attached tiles
                    var foundcluster = findCluster(i, j, false, false, true);
                    
                    // There must be a tile in the cluster
                    if (foundcluster.length <= 0) {
                        continue;
                    }
                    
                    // Check if the cluster is floating
                    var floating = true;
                    for (var k=0; k<foundcluster.length; k++) {
                        if (foundcluster[k].y == 0) {
                            // Tile is attached to the roof
                            floating = false;
                            break;
                        }
                    }
                    
                    if (floating) {
                        // Found a floating cluster
                        foundclusters.push(foundcluster);
                    }
                }
            }
        }
        
        return foundclusters;
    }
    
    // Reset the processed flags
    function resetProcessed() {
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows; j++) {
                level.tiles[i][j].processed = false;
            }
        }
    }
    
    // Reset the removed flags
    function resetRemoved() {
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows; j++) {
                level.tiles[i][j].removed = false;
            }
        }
    }
    
    // Get the neighbors of the specified tile
    function getNeighbors(tile) {
        var tilerow = (tile.y + rowoffset) % 2; // Even or odd row
        var neighbors = [];
        
        // Get the neighbor offsets for the specified tile
        var n = neighborsoffsets[tilerow];
        
        // Get the neighbors
        for (var i=0; i<n.length; i++) {
            // Neighbor coordinate
            var nx = tile.x + n[i][0];
            var ny = tile.y + n[i][1];
            
            // Make sure the tile is valid
            if (nx >= 0 && nx < level.columns && ny >= 0 && ny < level.rows) {
                neighbors.push(level.tiles[nx][ny]);
            }
        }
        
        return neighbors;
    }
    
    function updateFps(dt) {
        if (fpstime > 0.25) {
            // Calculate fps
            fps = Math.round(framecount / fpstime);
            
            // Reset time and framecount
            fpstime = 0;
            framecount = 0;
        }
        
        // Increase time and framecount
        fpstime += dt;
        framecount++;
    }
    
    // Draw text that is centered
    function drawCenterText(text, x, y, width) {
        var textdim = context.measureText(text);
        context.fillText(text, x + (width-textdim.width)/2, y);
    }
    
    // Render the game
    function render() {
        // Draw the frame around the game
        drawFrame();
        
        var yoffset =  level.tileheight/2;
        
        // Draw level background with light gradient
        var levelGradient = context.createLinearGradient(level.x - 4, level.y - 4, level.x - 4, level.y + level.height);
        levelGradient.addColorStop(0, "#ffffff");  // White top
        levelGradient.addColorStop(1, "#f8f9fa"); // Light gray bottom
        context.fillStyle = levelGradient;
        context.fillRect(level.x - 4, level.y - 4, level.width + 8, level.height + 4 - yoffset);
        
        // Add subtle border
        context.strokeStyle = "rgba(200, 210, 220, 0.6)";
        context.lineWidth = 2;
        context.strokeRect(level.x - 4, level.y - 4, level.width + 8, level.height + 4 - yoffset);
        
        // Render tiles
        renderTiles();
        
        // Draw level bottom with light gradient
        var bottomGradient = context.createLinearGradient(
            level.x - 4, 
            level.y - 4 + level.height + 4 - yoffset,
            level.x - 4,
            level.y - 4 + level.height + 4 - yoffset + 2*level.tileheight + 3
        );
        bottomGradient.addColorStop(0, "#f8f9fa");
        bottomGradient.addColorStop(1, "#e9ecef");
        context.fillStyle = bottomGradient;
        context.fillRect(level.x - 4, level.y - 4 + level.height + 4 - yoffset, level.width + 8, 2*level.tileheight + 3);
        
        // Draw score and stats
        context.fillStyle = "#4a5568";
        context.font = "16px Verdana";
        var scorex = level.x + level.width - 150;
        var scorey = level.y+level.height + level.tileheight - yoffset - 8;
        drawCenterText("Score:", scorex, scorey, 150);
        context.font = "22px Verdana";
        context.fillStyle = "#2d3748";
        drawCenterText(score, scorex, scorey+22, 150);
        
        // Draw high score
        context.font = "12px Verdana";
        context.fillStyle = "#718096";
        drawCenterText("High: " + highScore, scorex, scorey+48, 150);
        
        // Draw level
        context.fillStyle = "#4a5568";
        context.font = "14px Verdana";
        drawCenterText("Level: " + currentLevel, level.x, level.y - 20, level.width);
        
        // Draw combo if active
        if (comboTimeLeft > 0 && currentCombo > 0) {
            var comboText = "COMBO x" + comboMultiplier.toFixed(1) + "!";
            context.fillStyle = "rgba(139, 92, 246, " + (0.7 + 0.3 * Math.sin(Date.now() / 100)) + ")"; // Pastel purple
            context.font = "bold 20px Verdana";
            drawCenterText(comboText, level.x, level.y + 20, level.width);
        }
        
        // Draw particles
        renderParticles();

        // Render cluster
        if (showcluster) {
            renderCluster(cluster, 255, 128, 128);
            
            for (var i=0; i<floatingclusters.length; i++) {
                var col = Math.floor(100 + 100 * i / floatingclusters.length);
                renderCluster(floatingclusters[i], col, col, col);
            }
        }
        
        
        // Render player bubble
        renderPlayer();
        
        // Pause overlay
        if (gamestate == gamestates.paused) {
            context.fillStyle = "rgba(255, 255, 255, 0.9)";
            context.fillRect(level.x - 4, level.y - 4, level.width + 8, level.height + 2 * level.tileheight + 8 - yoffset);
            
            context.fillStyle = "#4a5568";
            context.font = "28px Verdana";
            drawCenterText("PAUSED", level.x, level.y + level.height / 2, level.width);
            context.font = "16px Verdana";
            context.fillStyle = "#718096";
            drawCenterText("Press SPACE to resume", level.x, level.y + level.height / 2 + 35, level.width);
        }
        
        // Game Over overlay
        if (gamestate == gamestates.gameover) {
            context.fillStyle = "rgba(255, 255, 255, 0.95)";
            context.fillRect(level.x - 4, level.y - 4, level.width + 8, level.height + 2 * level.tileheight + 8 - yoffset);
            
            var centerY = level.y + level.height / 2;
            context.fillStyle = "#2d3748";
            context.font = "28px Verdana";
            drawCenterText("Game Over!", level.x, centerY - 60, level.width);
            
            context.font = "18px Verdana";
            context.fillStyle = "#4a5568";
            drawCenterText("Final Score: " + score, level.x, centerY - 20, level.width);
            
            if (score >= highScore && score > 0) {
                context.fillStyle = "#8b5cf6"; // Pastel purple
                context.font = "bold 20px Verdana";
                drawCenterText("NEW HIGH SCORE!", level.x, centerY + 5, level.width);
                context.fillStyle = "#4a5568";
            }
            
            context.font = "14px Verdana";
            context.fillStyle = "#718096";
            drawCenterText("Level Reached: " + currentLevel, level.x, centerY + 30, level.width);
            drawCenterText("Bubbles Shot: " + bubblesShot, level.x, centerY + 50, level.width);
            drawCenterText("Max Combo: " + maxCombo, level.x, centerY + 70, level.width);
            
            context.font = "16px Verdana";
            context.fillStyle = "#4a5568";
            drawCenterText("Click to play again", level.x, centerY + 100, level.width);
        }
    }
    
    // Draw a frame around the game
    function drawFrame() {
        // Draw background with light gradient
        var gradient = context.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, "#f5f7fa");  // Light blue-gray top
        gradient.addColorStop(0.5, "#e8ecf1"); // Lighter middle
        gradient.addColorStop(1, "#dfe4ea");   // Soft gray bottom
        context.fillStyle = gradient;
        context.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw header with light gradient
        var headerGradient = context.createLinearGradient(0, 0, 0, 79);
        headerGradient.addColorStop(0, "#ffffff");
        headerGradient.addColorStop(1, "#f0f3f6");
        context.fillStyle = headerGradient;
        context.fillRect(0, 0, canvas.width, 79);
        
        // Add subtle border to header
        context.strokeStyle = "rgba(200, 210, 220, 0.5)";
        context.lineWidth = 1;
        context.strokeRect(0, 78, canvas.width, 1);
        
        // Draw title with modern style
        context.fillStyle = "#4a5568";
        context.font = "bold 24px Verdana";
        context.fillText("Bubble Shooter", 10, 37);
        
        // Display fps
        context.fillStyle = "#8a95a5";
        context.font = "12px Verdana";
        context.fillText("FPS: " + fps, 13, 57);
    }
    
    // Render tiles
    function renderTiles() {
        // Top to bottom
        for (var j=0; j<level.rows; j++) {
            for (var i=0; i<level.columns; i++) {
                // Get the tile
                var tile = level.tiles[i][j];
                
                // Skip empty tiles early
                if (tile.type < 0) {
                    continue;
                }
            
                // Get the shift of the tile for animation
                var shift = tile.shift;
                
                // Calculate the tile coordinates
                var coord = getTileCoordinate(i, j);
                
                // Skip if fully transparent (optimization)
                if (tile.alpha <= 0) {
                    continue;
                }
                
                // Only use save/restore if alpha is different from 1.0 (optimization)
                if (tile.alpha !== 1.0) {
                    context.save();
                    context.globalAlpha = tile.alpha;
                    drawBubble(coord.tilex, coord.tiley + shift, tile.type);
                    context.restore();
                } else {
                    // Draw without save/restore when alpha is 1.0 (faster)
                    drawBubble(coord.tilex, coord.tiley + shift, tile.type);
                }
            }
        }
    }
    
    // Render cluster
    function renderCluster(cluster, r, g, b) {
        for (var i=0; i<cluster.length; i++) {
            // Calculate the tile coordinates
            var coord = getTileCoordinate(cluster[i].x, cluster[i].y);
            
            // Draw the tile using the color
            context.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
            context.fillRect(coord.tilex+level.tilewidth/4, coord.tiley+level.tileheight/4, level.tilewidth/2, level.tileheight/2);
        }
    }
    
    // Render the player bubble
    function renderPlayer() {
        var centerx = player.x + level.tilewidth/2;
        var centery = player.y + level.tileheight/2;
        
        // Draw player background circle with light gradient
        var playerGradient = context.createRadialGradient(centerx - 5, centery - 5, 0, centerx, centery, level.radius+12);
        playerGradient.addColorStop(0, "#f0f4f8");
        playerGradient.addColorStop(1, "#e2e8f0");
        context.fillStyle = playerGradient;
        context.beginPath();
        context.arc(centerx, centery, level.radius+12, 0, 2*Math.PI, false);
        context.fill();
        context.lineWidth = 2;
        context.strokeStyle = "rgba(200, 210, 220, 0.6)";
        context.stroke();

        // Draw trajectory line when ready to shoot
        if (gamestate == gamestates.ready && showTrajectory) {
            // Only recalculate if angle changed (performance optimization)
            if (lastTrajectoryAngle !== player.angle) {
                calculateTrajectory();
                lastTrajectoryAngle = player.angle;
                trajectoryCache = trajectoryPath.slice(); // Cache the path
            } else if (trajectoryCache) {
                trajectoryPath = trajectoryCache.slice(); // Use cached path
            }
            drawTrajectory();
        } else {
            lastTrajectoryAngle = -1; // Reset cache when not ready
            trajectoryCache = null;
            // Draw simple angle indicator when not ready
            context.lineWidth = 2;
            context.strokeStyle = "#a0aec0";
            context.beginPath();
            context.moveTo(centerx, centery);
            context.lineTo(centerx + 1.5*level.tilewidth * Math.cos(degToRad(player.angle)), centery - 1.5*level.tileheight * Math.sin(degToRad(player.angle)));
            context.stroke();
        }
        
        // Draw the next bubble
        drawBubble(player.nextbubble.x, player.nextbubble.y, player.nextbubble.tiletype);
        
        // Draw the bubble
        if (player.bubble.visible) {
            drawBubble(player.bubble.x, player.bubble.y, player.bubble.tiletype);
        }
        
    }
    
    // Get the tile coordinate
    function getTileCoordinate(column, row) {
        var tilex = level.x + column * level.tilewidth;
        
        // X offset for odd or even rows
        if ((row + rowoffset) % 2) {
            tilex += level.tilewidth/2;
        }
        
        var tiley = level.y + row * level.rowheight;
        return { tilex: tilex, tiley: tiley };
    }
    
    // Get the closest grid position
    function getGridPosition(x, y) {
        var gridy = Math.floor((y - level.y) / level.rowheight);
        
        // Check for offset
        var xoffset = 0;
        if ((gridy + rowoffset) % 2) {
            xoffset = level.tilewidth / 2;
        }
        var gridx = Math.floor(((x - xoffset) - level.x) / level.tilewidth);
        
        return { x: gridx, y: gridy };
    }

    
    // Draw the bubble
    function drawBubble(x, y, index) {
        if (index < 0 || index >= bubblecolors)
            return;
        
        // Draw the bubble sprite
        context.drawImage(bubbleimage, index * 40, 0, 40, 40, x, y, level.tilewidth, level.tileheight);
    }
    
    // Start a new game
    function newGame() {
        // Reset score and stats
        score = 0;
        currentLevel = 1;
        bubblesShot = 0;
        combos = 0;
        maxCombo = 0;
        currentCombo = 0;
        comboMultiplier = 1;
        comboTimeLeft = 0;
        particles = [];
        
        turncounter = 0;
        rowoffset = 0;
        
        // Set the gamestate to ready
        setGameState(gamestates.ready);
        
        // Create the level
        createLevel();

        // Init the next bubble and set the current bubble
        nextBubble();
        nextBubble();
    }
    
    // Create a random level
    function createLevel() {
        // Create a level with random tiles
        for (var j=0; j<level.rows; j++) {
            var randomtile = randRange(0, bubblecolors-1);
            var count = 0;
            for (var i=0; i<level.columns; i++) {
                if (count >= 2) {
                    // Change the random tile
                    var newtile = randRange(0, bubblecolors-1);
                    
                    // Make sure the new tile is different from the previous tile
                    if (newtile == randomtile) {
                        newtile = (newtile + 1) % bubblecolors;
                    }
                    randomtile = newtile;
                    count = 0;
                }
                count++;
                
                if (j < level.rows/2) {
                    level.tiles[i][j].type = randomtile;
                } else {
                    level.tiles[i][j].type = -1;
                }
            }
        }
    }
    
    // Create a random bubble for the player
    function nextBubble() {
        // Set the current bubble
        player.tiletype = player.nextbubble.tiletype;
        player.bubble.tiletype = player.nextbubble.tiletype;
        player.bubble.x = player.x;
        player.bubble.y = player.y;
        player.bubble.visible = true;
        
        // Get a random type from the existing colors
        var nextcolor = getExistingColor();
        
        // Set the next bubble
        player.nextbubble.tiletype = nextcolor;
    }
    
    // Get a random existing color
    function getExistingColor() {
        existingcolors = findColors();
        
        var bubbletype = 0;
        if (existingcolors.length > 0) {
            bubbletype = existingcolors[randRange(0, existingcolors.length-1)];
        }
        
        return bubbletype;
    }
    
    // Get a random int between low and high, inclusive
    function randRange(low, high) {
        return Math.floor(low + Math.random()*(high-low+1));
    }
    
    // Shoot the bubble
    function shootBubble() {
        // Shoot the bubble in the direction of the mouse
        player.bubble.x = player.x;
        player.bubble.y = player.y;
        player.bubble.angle = player.angle;
        player.bubble.tiletype = player.tiletype;

        // Set the gamestate
        setGameState(gamestates.shootbubble);
    }
    
    // Check if two circles intersect (optimized - avoids sqrt when possible)
    function circleIntersection(x1, y1, r1, x2, y2, r2) {
        // Calculate the squared distance between the centers
        var dx = x1 - x2;
        var dy = y1 - y2;
        var distSq = dx * dx + dy * dy;
        var minDistSq = (r1 + r2) * (r1 + r2);
        
        // Use squared distance comparison (faster than sqrt)
        if (distSq < minDistSq) {
            // Circles intersect
            return true;
        }
        
        return false;
    }
    
    // Convert radians to degrees
    function radToDeg(angle) {
        return angle * (180 / Math.PI);
    }
    
    // Convert degrees to radians
    function degToRad(angle) {
        return angle * (Math.PI / 180);
    }
    
    // Create particle effects with pastel colors
    function createParticles(x, y, colorType) {
        // Pastel color mapping for particles
        var colors = [
            "#ffb3ba", // Pastel Red
            "#bae1ff", // Pastel Blue
            "#baffc9", // Pastel Green
            "#ffffba", // Pastel Yellow
            "#ffdfba", // Pastel Orange
            "#e0bbe4", // Pastel Purple
            "#ffcccb"  // Pastel Pink
        ];
        
        var color = colors[colorType] || "#f0f0f0";
        var particleCount = 8 + Math.floor(Math.random() * 8);
        
        for (var i = 0; i < particleCount; i++) {
            var angle = (Math.PI * 2 * i) / particleCount + Math.random() * 0.5;
            var speed = 50 + Math.random() * 100;
            var vx = Math.cos(angle) * speed;
            var vy = Math.sin(angle) * speed;
            var life = 0.3 + Math.random() * 0.3;
            particles.push(new Particle(x, y, vx, vy, color, life));
        }
    }
    
    // Update particles
    function updateParticles(dt) {
        for (var i = particles.length - 1; i >= 0; i--) {
            var p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 200 * dt; // Gravity
            p.life -= dt;
            
            if (p.life <= 0) {
                particles.splice(i, 1);
            }
        }
    }
    
    // Render particles
    function renderParticles() {
        for (var i = 0; i < particles.length; i++) {
            var p = particles[i];
            var alpha = p.life / p.maxLife;
            
            context.save();
            context.globalAlpha = alpha;
            context.fillStyle = p.color;
            context.beginPath();
            context.arc(p.x, p.y, p.size, 0, 2 * Math.PI);
            context.fill();
            context.restore();
        }
    }
    
    // Calculate trajectory path with wall bounces (optimized)
    function calculateTrajectory() {
        trajectoryPath = [];
        
        // Start position
        var startX = player.x + level.tilewidth/2;
        var startY = player.y + level.tileheight/2;
        var currentX = startX;
        var currentY = startY;
        var angle = player.angle;
        var speed = player.bubble.speed;
        var stepSize = 0.015; // Slightly larger step for better performance
        var maxSteps = 1500; // Reduced max steps
        var stepCount = 0;
        var pointInterval = 8; // Add points less frequently for performance
        
        // Pre-calculate angle in radians (performance)
        var angleRad = degToRad(angle);
        var cosAngle = Math.cos(angleRad);
        var sinAngle = Math.sin(angleRad);
        
        // Add starting point
        trajectoryPath.push({x: currentX, y: currentY, bounce: false});
        
        while (stepCount < maxSteps) {
            // Calculate movement (optimized)
            var dx = stepSize * speed * cosAngle;
            var dy = stepSize * speed * -sinAngle;
            
            var nextX = currentX + dx;
            var nextY = currentY + dy;
            
            // Check for wall collisions
            var bounced = false;
            
            // Left wall collision
            if (nextX - level.tilewidth/2 <= level.x) {
                angle = 180 - angle;
                angleRad = degToRad(angle);
                cosAngle = Math.cos(angleRad);
                sinAngle = Math.sin(angleRad);
                nextX = level.x + level.tilewidth/2;
                bounced = true;
            }
            // Right wall collision
            else if (nextX + level.tilewidth/2 >= level.x + level.width) {
                angle = 180 - angle;
                angleRad = degToRad(angle);
                cosAngle = Math.cos(angleRad);
                sinAngle = Math.sin(angleRad);
                nextX = level.x + level.width - level.tilewidth/2;
                bounced = true;
            }
            
            // Top collision
            if (nextY - level.tileheight/2 <= level.y) {
                // Hit the top - add final point and stop
                trajectoryPath.push({x: nextX, y: level.y + level.tileheight/2, bounce: false, hit: 'top'});
                break;
            }
            
            // Check for tile collisions (only check every few steps for performance)
            if (stepCount % 3 === 0) {
                var hitTile = checkTileCollision(nextX, nextY);
                if (hitTile) {
                    // Hit a tile - add final point and stop
                    trajectoryPath.push({x: nextX, y: nextY, bounce: false, hit: 'tile'});
                    break;
                }
            }
            
            // Update position
            currentX = nextX;
            currentY = nextY;
            
            // Add point to path (optimized frequency)
            if (bounced || stepCount % pointInterval === 0) {
                trajectoryPath.push({x: currentX, y: currentY, bounce: bounced});
            }
            
            stepCount++;
        }
    }
    
    // Check if a position would collide with a tile (optimized)
    function checkTileCollision(x, y) {
        var checkRadius = level.radius * 1.2;
        
        // Calculate which tiles to check
        var minCol = Math.max(0, Math.floor((x - checkRadius - level.x) / level.tilewidth));
        var maxCol = Math.min(level.columns - 1, Math.ceil((x + checkRadius - level.x) / level.tilewidth));
        var minRow = Math.max(0, Math.floor((y - checkRadius - level.y) / level.rowheight));
        var maxRow = Math.min(level.rows - 1, Math.ceil((y + checkRadius - level.y) / level.rowheight));
        
        for (var i = minCol; i <= maxCol; i++) {
            for (var j = minRow; j <= maxRow; j++) {
                var tile = level.tiles[i][j];
                
                if (tile.type < 0) {
                    continue;
                }
                
                var coord = getTileCoordinate(i, j);
                var tileCenterX = coord.tilex + level.tilewidth/2;
                var tileCenterY = coord.tiley + level.tileheight/2;
                
                // Quick distance check
                var dx = x - tileCenterX;
                var dy = y - tileCenterY;
                var distSq = dx * dx + dy * dy;
                var minDistSq = (level.radius * 2) * (level.radius * 2);
                
                if (distSq < minDistSq) {
                    return true;
                }
            }
        }
        
        return false;
    }
    
    // Draw the trajectory line (modern grey style)
    function drawTrajectory() {
        if (trajectoryPath.length < 2) {
            return;
        }
        
        context.save();
        
        // Draw the path line in grey
        context.strokeStyle = "rgba(160, 174, 192, 0.5)"; // Soft grey
        context.lineWidth = 2;
        context.setLineDash([5, 5]);
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(trajectoryPath[0].x, trajectoryPath[0].y);
        
        for (var i = 1; i < trajectoryPath.length; i++) {
            var point = trajectoryPath[i];
            context.lineTo(point.x, point.y);
        }
        context.stroke();
        
        // Draw subtle bounce indicators in grey
        context.fillStyle = "rgba(160, 174, 192, 0.4)";
        for (var i = 0; i < trajectoryPath.length; i++) {
            var point = trajectoryPath[i];
            if (point.bounce) {
                context.beginPath();
                context.arc(point.x, point.y, 3, 0, 2 * Math.PI);
                context.fill();
            }
        }
        
        // Draw subtle endpoint indicator in grey
        if (trajectoryPath.length > 0) {
            var endPoint = trajectoryPath[trajectoryPath.length - 1];
            context.fillStyle = "rgba(160, 174, 192, 0.5)";
            context.beginPath();
            context.arc(endPoint.x, endPoint.y, 5, 0, 2 * Math.PI);
            context.fill();
            
            // Draw subtle outer ring
            context.strokeStyle = "rgba(160, 174, 192, 0.6)";
            context.lineWidth = 1.5;
            context.beginPath();
            context.arc(endPoint.x, endPoint.y, 7, 0, 2 * Math.PI);
            context.stroke();
        }
        
        context.setLineDash([]);
        context.restore();
    }

    // Throttle mouse move for performance
    var lastMouseUpdate = 0;
    var mouseUpdateThrottle = 16; // ~60fps updates
    
    // On mouse movement
    function onMouseMove(e) {
        var now = Date.now();
        if (now - lastMouseUpdate < mouseUpdateThrottle && gamestate !== gamestates.ready) {
            return; // Throttle when not aiming
        }
        lastMouseUpdate = now;
        
        // Get the mouse position
        var pos = getMousePos(canvas, e);

        // Get the mouse angle
        var mouseangle = radToDeg(Math.atan2((player.y+level.tileheight/2) - pos.y, pos.x - (player.x+level.tilewidth/2)));

        // Convert range to 0, 360 degrees
        if (mouseangle < 0) {
            mouseangle = 180 + (180 + mouseangle);
        }

        // Restrict angle to 8, 172 degrees
        var lbound = 8;
        var ubound = 172;
        if (mouseangle > 90 && mouseangle < 270) {
            // Left
            if (mouseangle > ubound) {
                mouseangle = ubound;
            }
        } else {
            // Right
            if (mouseangle < lbound || mouseangle >= 270) {
                mouseangle = lbound;
            }
        }

        // Set the player angle
        player.angle = mouseangle;
    }
    
    // On mouse button click
    function onMouseDown(e) {
        // Get the mouse position
        var pos = getMousePos(canvas, e);
        
        if (gamestate == gamestates.ready) {
            shootBubble();
        } else if (gamestate == gamestates.gameover) {
            newGame();
        } else if (gamestate == gamestates.paused) {
            setGameState(gamestates.ready);
        }
    }
    
    // On keyboard press
    function onKeyDown(e) {
        if (e.keyCode === 32 || e.key === ' ') { // Spacebar
            e.preventDefault();
            if (gamestate == gamestates.ready || gamestate == gamestates.shootbubble || gamestate == gamestates.removecluster) {
                setGameState(gamestates.paused);
            } else if (gamestate == gamestates.paused) {
                setGameState(gamestates.ready);
            }
        }
    }
    
    // Get the mouse position
    function getMousePos(canvas, e) {
        var rect = canvas.getBoundingClientRect();
        return {
            x: Math.round((e.clientX - rect.left)/(rect.right - rect.left)*canvas.width),
            y: Math.round((e.clientY - rect.top)/(rect.bottom - rect.top)*canvas.height)
        };
    }
    
    // Call init to start the game
    init();
};