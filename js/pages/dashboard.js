import { store } from '../state/store.js';
import { getCharacters } from '../core/api.js';

/**
 * Objeto Dashboard que maneja toda la lógica de la interfaz de usuario.
 */
export const dashboard = {
    // Referencias a elementos del DOM
    elements: {
        grid: document.getElementById('charactersGrid'),
        favoritesList: document.getElementById('favoritesList'),
        search: document.getElementById('characterSearch'),
        filter: document.getElementById('statusFilter'),
        loader: document.getElementById('loader'),
        noResults: document.getElementById('noResults'),
        prevBtn: document.getElementById('prevPage'),
        nextBtn: document.getElementById('nextPage'),
        pageInfo: document.getElementById('pageInfo')
    },

    /**
     * Inicializa la página cargando los eventos y los datos iniciales.
     */
    async init() {
        this.setupEventListeners();
        await this.loadCharacters();
        this.renderFavorites();
        lucide.createIcons();
    },

    /**
     * Configura los escuchadores de eventos para búsqueda, filtro y paginación.
     */
    setupEventListeners() {
        let timeout;
        
        // 1. Escuchar el evento 'input' en el input de búsqueda con un debounce real
        this.elements.search.addEventListener('input', (e) => {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                store.state.filters.name = e.target.value.trim();
                store.state.currentPage = 1; // Reiniciar a la primera página tras filtrar
                this.loadCharacters();
            }, 500); // 500ms requeridos por la descripción de la actividad
        });

        // 2. Escuchar el evento 'change' en el select de filtros (Corregido: fuera del input event)
        this.elements.filter.addEventListener('change', (e) => {
            store.state.filters.status = e.target.value;
            store.state.currentPage = 1; // Reiniciar a la primera página
            this.loadCharacters();
        });

        // 3. Escuchar el evento 'click' en el botón de página anterior
        this.elements.prevBtn.addEventListener('click', () => {
            if (store.state.currentPage > 1) {
                store.state.currentPage--;
                this.loadCharacters();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });

        // 4. Escuchar el evento 'click' en el botón de página siguiente
        this.elements.nextBtn.addEventListener('click', () => {
            if (store.state.currentPage < store.state.totalPages) {
                store.state.currentPage++;
                this.loadCharacters();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    },

    /**
     * Solicita los personajes a la API según el estado actual de filtros y página.
     */
    async loadCharacters() {
        this.showLoader(true);
        this.elements.noResults.classList.add('hidden');

        const data = await getCharacters(store.state.currentPage, store.state.filters);

        if (data.error || !data.results || data.results.length === 0) {
            store.state.characters = [];
            store.state.totalPages = 1;
            store.state.currentPage = 1;
            this.elements.noResults.classList.remove('hidden');
        } else {
            store.state.characters = data.results;
            store.state.totalPages = data.info.pages;
            // Se conserva la página actual del store, NO se pisa con el total de páginas
        } 

        this.renderGrid();
        this.updatePagination();
        this.showLoader(false);
    },

    /**
     * Dibuja la cuadrícula de personajes en el DOM.
     */
    renderGrid() {
        // Limpiar las tarjetas anteriores conservando el loader si está activo
        const cards = this.elements.grid.querySelectorAll('.character-card');
        cards.forEach(c => c.remove());

        store.state.characters.forEach(char => {
            const isFav = store.isFavorite(char.id);
            const card = document.createElement('div');
            card.className = 'character-card';

            card.innerHTML = `
                <div class="card-image-wrapper">
                    <img src="${char.image}" alt="${char.name}" loading="lazy">
                </div>
                <div class="card-content">
                    <h3 class="character-name">${char.name}</h3>
                    <div class="status-label status-${char.status.toLowerCase()}">
                        <span class="status-indicator"></span>
                        ${char.status}
                    </div>
                    <button class="fav-btn ${isFav ? 'active' : ''}" data-id="${char.id}">
                        <i data-lucide="star"></i>
                        <span>${isFav ? 'En Favoritos' : 'Añadir a Favoritos'}</span>
                    </button>
                </div>
            `;

            // Escuchador de eventos del botón de favoritos de la tarjeta
            card.querySelector('.fav-btn').addEventListener('click', (e) => {
                const btn = e.currentTarget;
                const added = store.toggleFavorite(char);
                
                btn.classList.toggle('active', added);
                btn.querySelector('span').textContent = added ? 'En Favoritos' : 'Añadir a Favoritos';
                
                this.renderFavorites();
                lucide.createIcons();
            });

            this.elements.grid.appendChild(card);
        });

        lucide.createIcons();
    },

    /**
     * Dibuja la lista de personajes favoritos en la barra lateral.
     */
    renderFavorites() {
        const { favoritesList } = this.elements;
        
        // Verificar si está vacía
        if (store.state.favorites.length === 0) {
            favoritesList.innerHTML = `
                <div class="empty-favorites">
                    <p>No favorites yet</p>
                </div>
            `;
            return;
        }

        // Vaciar la lista antes de volver a renderizar (Evita duplicaciones)
        favoritesList.innerHTML = '';

        // Renderizar elementos unificados
        store.state.favorites.forEach(fav => {
            const item = document.createElement('div');
            item.className = 'fav-item';
            item.innerHTML = `
                <img src="${fav.image}" alt="${fav.name}">
                <div class="fav-item-info">
                    <p class="fav-item-name">${fav.name}</p>
                </div>
                <button class="remove-fav" data-id="${fav.id}">
                    <i data-lucide="x"></i>
                </button>
            `;

            // Acción del botón de eliminar 'X' en la barra lateral
            item.querySelector('.remove-fav').addEventListener('click', () => {
                store.toggleFavorite(fav);
                this.renderFavorites();
                this.renderGrid(); // Vuelve a pintar la grilla principal para sincronizar la estrella
            });

            favoritesList.appendChild(item);
        });

        lucide.createIcons();
    },

    /**
     * Actualiza el estado de los botones de paginación y el texto informativo.
     */
    updatePagination() {
        this.elements.prevBtn.disabled = (store.state.currentPage <= 1);
        this.elements.nextBtn.disabled = (store.state.currentPage >= store.state.totalPages);
        this.elements.pageInfo.textContent = `Página ${store.state.currentPage} de ${store.state.totalPages}`;
    },

    /**
     * Muestra u oculta el spinner de carga.
     * @param {boolean} show - True para mostrar, False para ocultar
     */
    showLoader(show) {
        this.elements.loader.classList.toggle('hidden', !show);
    }
};