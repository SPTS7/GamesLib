document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let gamesData = [];
    let filteredGames = [];

    // DOM Elements
    const gamesGrid = document.getElementById('gamesGrid');
    const noResults = document.getElementById('noResults');
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    
    // Filters
    const ownerFilter = document.getElementById('ownerFilter');
    const playersFilter = document.getElementById('playersFilter');
    const weightFilter = document.getElementById('weightFilter');
    const sortBy = document.getElementById('sortBy');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');

    // Stats Panel
    const statTotalGames = document.getElementById('statTotalGames');
    const statTotalOwners = document.getElementById('statTotalOwners');
    const statAvgWeight = document.getElementById('statAvgWeight');

    // Modal Elements
    const gameModal = document.getElementById('gameModal');
    const modalClose = document.getElementById('modalClose');
    const modalImage = document.getElementById('modalImage');
    const modalTitle = document.getElementById('modalTitle');
    const modalOwner = document.getElementById('modalOwner');
    const modalPlayers = document.getElementById('modalPlayers');
    const modalWeight = document.getElementById('modalWeight');
    const modalDifficulty = document.getElementById('modalDifficulty');
    const modalDifficultyContainer = document.getElementById('modalDifficultyContainer');
    const modalDescription = document.getElementById('modalDescription');
    const modalBggLink = document.getElementById('modalBggLink');

    // Fetch and Initialize Data
    async function init() {
        try {
            const response = await fetch('games.json');
            if (!response.ok) {
                throw new Error('Falha ao carregar games.json');
            }
            gamesData = await response.json();
            
            // Populate Filters
            populateOwnerFilter();
            
            // Initial Render
            applyFiltersAndSort();
            updateStats();
        } catch (error) {
            console.error('Erro ao inicializar o app:', error);
            gamesGrid.innerHTML = `
                <div class="no-results" style="grid-column: 1/-1;">
                    <p style="color: var(--primary-color);">Erro ao carregar os dados dos jogos.</p>
                    <p>Certifique-se de que correu o script de compilação ou se o ficheiro games.json existe.</p>
                </div>
            `;
        }
    }

    // Helper: Decode HTML Entities
    function decodeHtml(html) {
        if (!html) return '';
        const txt = document.createElement('textarea');
        txt.innerHTML = html;
        let decoded = txt.value;
        
        // Remove BGG HTML tags to avoid styling clashes, but keep paragraph breaks
        decoded = decoded.replace(/<br\s*\/?>/gi, '\n');
        decoded = decoded.replace(/<\/p>/gi, '\n');
        decoded = decoded.replace(/<[^>]*>/g, '');
        
        // Trim multiple consecutive newlines
        return decoded.replace(/\n{3,}/g, '\n\n').trim();
    }

    // Populate Owner Select options
    function populateOwnerFilter() {
        const owners = new Set();
        gamesData.forEach(game => {
            if (game.owner) {
                owners.add(game.owner.trim());
            }
        });
        
        // Sort alphabetically
        const sortedOwners = Array.from(owners).sort((a, b) => a.localeCompare(b, 'pt'));
        
        sortedOwners.forEach(owner => {
            const option = document.createElement('option');
            option.value = owner;
            option.textContent = owner;
            ownerFilter.appendChild(option);
        });
    }

    // Update statistics dashboard
    function updateStats() {
        // Total Games
        statTotalGames.textContent = gamesData.length;
        
        // Unique Owners
        const owners = new Set(gamesData.map(g => g.owner).filter(Boolean));
        statTotalOwners.textContent = owners.size;
        
        // Average weight
        const validWeights = gamesData
            .map(g => parseFloat(g.difficulty_bgg || g.bgg_weight))
            .filter(w => !isNaN(w) && w > 0);
            
        const avg = validWeights.length > 0 
            ? (validWeights.reduce((a, b) => a + b, 0) / validWeights.length).toFixed(2)
            : '0.0';
        statAvgWeight.textContent = avg;
    }

    // Get color complexity class
    function getWeightClass(weight) {
        const w = parseFloat(weight);
        if (isNaN(w) || w === 0) return 'weight-easy';
        if (w < 2.0) return 'weight-easy';
        if (w < 3.0) return 'weight-medium-light';
        if (w < 4.0) return 'weight-medium-heavy';
        return 'weight-heavy';
    }

    // Helper to translate weight to Portuguese
    function getWeightLabel(weight) {
        const w = parseFloat(weight);
        if (isNaN(w) || w === 0) return 'Desconhecida';
        if (w < 2.0) return 'Fácil';
        if (w < 3.0) return 'Médio-Fácil';
        if (w < 4.0) return 'Médio-Difícil';
        return 'Difícil';
    }

    // Main render function
    function renderGames(games) {
        gamesGrid.innerHTML = '';
        
        if (games.length === 0) {
            noResults.style.display = 'block';
            gamesGrid.style.display = 'none';
            return;
        }
        
        noResults.style.display = 'none';
        gamesGrid.style.display = 'grid';

        games.forEach(game => {
            const card = document.createElement('div');
            card.className = 'game-card';
            card.setAttribute('tabindex', '0');
            
            // Image fallback to local placeholder or generic pattern
            const imageSrc = game.thumbnail || game.image || 'https://cf.geekdo-images.com/images/pic74132.jpg';
            const weightVal = parseFloat(game.difficulty_bgg || 0);
            const weightClass = getWeightClass(weightVal);
            const weightLabel = getWeightLabel(weightVal);
            
            // Prefer custom player count, fallback to BGG
            const displayPlayers = game.players_custom || game.players_bgg || 'N/A';
            
            card.innerHTML = `
                <div class="card-img-wrapper">
                    ${game.owner ? `<span class="card-owner-badge">${game.owner}</span>` : ''}
                    <img src="${imageSrc}" alt="${game.name}" class="card-img" loading="lazy">
                </div>
                <div class="card-content">
                    <h3 class="card-title">${game.name}</h3>
                    <div class="card-stats">
                        <div class="card-stat">
                            <span class="card-stat-icon">👥</span>
                            <span>${displayPlayers}</span>
                        </div>
                        ${weightVal > 0 ? `
                            <div class="card-stat">
                                <span class="weight-badge ${weightClass}">${weightLabel} (${weightVal})</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
            
            // Click and keypress handlers to open details
            card.addEventListener('click', () => openModal(game));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openModal(game);
                }
            });
            
            gamesGrid.appendChild(card);
        });
    }

    // Filters and sorting logic
    function applyFiltersAndSort() {
        const query = searchInput.value.toLowerCase().trim();
        const selectedOwner = ownerFilter.value;
        const selectedPlayers = playersFilter.value;
        const selectedWeight = weightFilter.value;
        const activeSort = sortBy.value;

        // Show/Hide search clear button
        clearSearchBtn.style.display = query ? 'flex' : 'none';

        filteredGames = gamesData.filter(game => {
            // Search Match (Local Name or BGG official Name)
            const matchesSearch = game.name.toLowerCase().includes(query) || 
                                 (game.bgg_name && game.bgg_name.toLowerCase().includes(query));
            
            // Owner Match
            const matchesOwner = selectedOwner === 'all' || game.owner === selectedOwner;
            
            // Players Match
            let matchesPlayers = true;
            if (selectedPlayers !== 'all') {
                // Determine source for player check (CSV first, BGG second)
                const playersStr = game.players_custom || game.players_bgg || '';
                
                if (selectedPlayers === '1') {
                    // Check if 1 player is supported
                    matchesPlayers = playersStr.includes('1') || playersStr.startsWith('1-');
                } else if (selectedPlayers === '2') {
                    matchesPlayers = playersStr.includes('2') || 
                                     (playersStr.includes('-') && isPlayerInInterval(2, playersStr));
                } else if (selectedPlayers === '3-4') {
                    matchesPlayers = isPlayerInInterval(3, playersStr) || isPlayerInInterval(4, playersStr);
                } else if (selectedPlayers === '5') {
                    // Check if max players is 5 or more
                    const maxP = getMaxPlayers(playersStr);
                    matchesPlayers = maxP >= 5;
                }
            }
            
            // Weight Match
            let matchesWeight = true;
            if (selectedWeight !== 'all') {
                const w = parseFloat(game.difficulty_bgg || 0);
                if (selectedWeight === 'light') matchesWeight = w > 0 && w < 2.0;
                else if (selectedWeight === 'medium-light') matchesWeight = w >= 2.0 && w < 3.0;
                else if (selectedWeight === 'medium-heavy') matchesWeight = w >= 3.0 && w < 4.0;
                else if (selectedWeight === 'heavy') matchesWeight = w >= 4.0;
            }

            return matchesSearch && matchesOwner && matchesPlayers && matchesWeight;
        });

        // Apply Sorting
        filteredGames.sort((a, b) => {
            if (activeSort === 'name-asc') {
                return a.name.localeCompare(b.name, 'pt');
            } else if (activeSort === 'name-desc') {
                return b.name.localeCompare(a.name, 'pt');
            } else if (activeSort === 'difficulty-asc') {
                const wA = parseFloat(a.difficulty_bgg || 0);
                const wB = parseFloat(b.difficulty_bgg || 0);
                return wA - wB;
            } else if (activeSort === 'difficulty-desc') {
                const wA = parseFloat(a.difficulty_bgg || 0);
                const wB = parseFloat(b.difficulty_bgg || 0);
                return wB - wA;
            }
            return 0;
        });

        renderGames(filteredGames);
    }

    // Helper functions for player count intervals
    function isPlayerInInterval(num, intervalStr) {
        if (!intervalStr) return false;
        if (intervalStr === num.toString()) return true;
        
        // Parse range like "2-4" or "2-5+"
        const parts = intervalStr.replace('+', '').split('-');
        if (parts.length === 2) {
            const min = parseInt(parts[0], 10);
            const max = parseInt(parts[1], 10);
            if (!isNaN(min) && !isNaN(max)) {
                return num >= min && num <= max;
            }
        }
        return false;
    }

    function getMaxPlayers(intervalStr) {
        if (!intervalStr) return 0;
        const parts = intervalStr.replace('+', '').split('-');
        if (parts.length === 2) {
            return parseInt(parts[1], 10) || 0;
        }
        return parseInt(parts[0], 10) || 0;
    }

    // Open detail modal dialog
    function openModal(game) {
        modalTitle.textContent = game.name;
        modalOwner.textContent = game.owner || 'Ninguém';
        modalImage.src = game.image || game.thumbnail || 'https://cf.geekdo-images.com/images/pic74132.jpg';
        modalImage.alt = game.name;
        
        // Players count
        modalPlayers.textContent = game.players_custom || game.players_bgg || 'N/A';
        
        // Weight
        const weightVal = parseFloat(game.difficulty_bgg || 0);
        if (weightVal > 0) {
            modalWeight.textContent = `${weightVal} / 5`;
        } else {
            modalWeight.textContent = 'N/A';
        }
        
        // Custom Difficulty (e.g. Medium)
        if (game.difficulty_custom) {
            modalDifficultyContainer.style.display = 'flex';
            modalDifficulty.textContent = game.difficulty_custom;
        } else {
            modalDifficultyContainer.style.display = 'none';
        }

        // Description decoding
        if (game.description) {
            modalDescription.textContent = decodeHtml(game.description);
        } else {
            modalDescription.textContent = 'Não há nenhuma descrição disponível para este jogo.';
        }

        // BGG Link
        if (game.bgg_id) {
            modalBggLink.style.display = 'inline-flex';
            modalBggLink.href = `https://boardgamegeek.com/boardgame/${game.bgg_id}`;
        } else {
            modalBggLink.style.display = 'none';
        }

        // Show Modal
        gameModal.classList.add('active');
        gameModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden'; // Lock scrolling
        modalClose.focus();
    }

    // Close detail modal dialog
    function closeModal() {
        gameModal.classList.remove('active');
        gameModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = ''; // Unlock scrolling
    }

    // Event Listeners
    searchInput.addEventListener('input', applyFiltersAndSort);
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        applyFiltersAndSort();
        searchInput.focus();
    });

    ownerFilter.addEventListener('change', applyFiltersAndSort);
    playersFilter.addEventListener('change', applyFiltersAndSort);
    weightFilter.addEventListener('change', applyFiltersAndSort);
    sortBy.addEventListener('change', applyFiltersAndSort);

    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        ownerFilter.value = 'all';
        playersFilter.value = 'all';
        weightFilter.value = 'all';
        sortBy.value = 'name-asc';
        applyFiltersAndSort();
    });

    modalClose.addEventListener('click', closeModal);
    
    // Close modal on click outside of modal card
    gameModal.addEventListener('click', (e) => {
        if (e.target === gameModal) {
            closeModal();
        }
    });

    // Close modal on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && gameModal.classList.contains('active')) {
            closeModal();
        }
    });

    // Run Initialization
    init();
});
