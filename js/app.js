import { seriesService } from './services/seriesService.js';
import { hasSupabaseConfig, saveSupabaseConfig, getSupabaseClient } from './supabase.js';

let series = [];
let filteredSeries = [];
let currentEditingSerie = null;
let isLoginMode = true;
let viewMode = localStorage.getItem('view_mode') || 'grid'; // 'grid' or 'large'

// DOM Elements
const appContainer = document.getElementById('app-container');
const configModal = document.getElementById('config-modal');
const serieModal = document.getElementById('serie-modal');
const deleteModal = document.getElementById('delete-modal');
const authModal = document.getElementById('auth-modal');
const seriesGrid = document.getElementById('series-grid');
const searchInput = document.getElementById('search-input');
const emptyState = document.getElementById('empty-state');
const notConfiguredState = document.getElementById('not-configured-state');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    checkUrlParams();
    checkConfiguration();
    setupEventListeners();
    initAuthListener();
    
    // Set initial view mode button states
    if (viewMode === 'large') {
        const btnGrid = document.getElementById('btn-view-grid');
        const btnLarge = document.getElementById('btn-view-large');
        if (btnGrid && btnLarge) {
            btnGrid.className = "p-2 rounded-lg text-slate-400 hover:text-white transition-all";
            btnLarge.className = "p-2 rounded-lg text-indigo-400 bg-slate-800 transition-all";
        }
    }
});

function checkUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const url = params.get('url');
    const key = params.get('key');
    
    if (url && key) {
        saveSupabaseConfig(url, key);
        // Limpiamos la URL para que no queden las claves en la barra de direcciones
        window.history.replaceState({}, document.title, window.location.pathname);
        showToast('Configuración cargada desde URL', 'success');
    }
}

function initAuthListener() {
    const client = getSupabaseClient();
    if (!client) return;
    
    client.auth.onAuthStateChange((event, session) => {
        updateAuthUI(session);
        if (session) {
            authModal.classList.add('hidden');
            loadSeries();
        } else {
            authModal.classList.remove('hidden');
            series = [];
            renderSeries();
            seriesGrid.classList.add('hidden');
        }
    });
}

function updateAuthUI(session) {
    const authBtnText = document.getElementById('auth-btn-text');
    if (session) {
        authBtnText.textContent = 'Cerrar Sesión';
    } else {
        authBtnText.textContent = 'Iniciar Sesión';
    }
}

function checkConfiguration() {
    if (!hasSupabaseConfig()) {
        configModal.classList.remove('hidden');
        notConfiguredState.classList.remove('hidden');
        seriesGrid.classList.add('hidden');
    } else {
        configModal.classList.add('hidden');
        notConfiguredState.classList.add('hidden');
        const client = getSupabaseClient();
        client.auth.getSession().then(({ data }) => {
            if (data.session) {
                authModal.classList.add('hidden');
                loadSeries();
            } else {
                authModal.classList.remove('hidden');
                seriesGrid.classList.add('hidden');
            }
        });
    }
}

async function loadSeries() {
    try {
        showLoading(true);
        series = await seriesService.getSeries();
        filteredSeries = [...series];
        renderSeries();
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        showLoading(false);
    }
}

function renderSeries() {
    if (filteredSeries.length === 0) {
        emptyState.classList.remove('hidden');
        seriesGrid.innerHTML = '';
        return;
    }

    emptyState.classList.add('hidden');

    if (viewMode === 'large') {
        seriesGrid.className = "flex flex-col items-center gap-6 max-w-2xl mx-auto";
    } else {
        seriesGrid.className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6";
    }

    seriesGrid.innerHTML = filteredSeries.map(serie => {
        const hasUrl = serie.url && serie.url.trim() !== '';
        const dynamicUrl = hasUrl ? generateDynamicUrl(serie.url, serie.season, serie.next_chapter) : '#';
        const imageUrl = serie.image_url && serie.image_url.trim() !== '' 
            ? serie.image_url 
            : 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?q=80&w=600&auto=format&fit=crop';
        
        const buttonClass = hasUrl 
            ? 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 cursor-pointer' 
            : 'bg-slate-700/50 text-slate-500 cursor-not-allowed';
        const linkAttributes = hasUrl ? `href="${dynamicUrl}" target="_blank" rel="noopener noreferrer"` : '';

        return `
            <div class="bg-slate-800/90 border border-slate-700/60 rounded-2xl overflow-hidden shadow-xl hover:shadow-indigo-500/10 transition-all duration-300 flex flex-col group">
                <!-- Image Header -->
                <div class="relative h-44 w-full overflow-hidden bg-slate-900">
                    <img src="${imageUrl}" alt="${escapeHtml(serie.name)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80 group-hover:opacity-100" onerror="this.src='https://images.unsplash.com/photo-1594909122845-11baa439b7bf?q=80&w=600&auto=format&fit=crop'">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent"></div>
                    
                    <div class="absolute top-3 right-3 flex gap-2">
                        <button onclick="window.openEditModal('${serie.id}')" class="p-2 bg-slate-900/80 hover:bg-indigo-600 text-white rounded-xl backdrop-blur-md transition-all shadow-lg" title="Editar serie">
                            <i data-lucide="edit-3" class="w-4 h-4"></i>
                        </button>
                        <button onclick="window.confirmDelete('${serie.id}')" class="p-2 bg-slate-900/80 hover:bg-rose-600 text-white rounded-xl backdrop-blur-md transition-all shadow-lg" title="Eliminar serie">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    </div>

                    <h3 class="absolute bottom-3 left-4 right-4 text-xl font-bold text-white truncate drop-shadow-md">
                        ${escapeHtml(serie.name)}
                    </h3>
                </div>

                <!-- Body / Controls -->
                <div class="p-5 flex-1 flex flex-col justify-between gap-5">
                    <div class="grid grid-cols-2 gap-4">
                        <!-- Season Counter -->
                        <div class="bg-slate-900/60 border border-slate-700/40 rounded-xl p-3 flex flex-col items-center">
                            <span class="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">Temporada</span>
                            <div class="flex items-center gap-3">
                                <button onclick="window.updateSeason('${serie.id}', -1)" class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400 font-bold flex items-center justify-center transition-colors">-</button>
                                <span class="text-xl font-extrabold text-white w-6 text-center">${serie.season}</span>
                                <button onclick="window.updateSeason('${serie.id}', 1)" class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400 font-bold flex items-center justify-center transition-colors">+</button>
                            </div>
                        </div>

                        <!-- Chapter Counter -->
                        <div class="bg-slate-900/60 border border-slate-700/40 rounded-xl p-3 flex flex-col items-center">
                            <span class="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">Capítulo</span>
                            <div class="flex items-center gap-3">
                                <button onclick="window.updateChapter('${serie.id}', -1)" class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400 font-bold flex items-center justify-center transition-colors">-</button>
                                <span class="text-xl font-extrabold text-white w-6 text-center">${serie.next_chapter}</span>
                                <button onclick="window.updateChapter('${serie.id}', 1)" class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400 font-bold flex items-center justify-center transition-colors">+</button>
                            </div>
                        </div>
                    </div>

                    <!-- Dynamic Link Button -->
                    <a ${linkAttributes} class="w-full py-3 px-4 ${buttonClass} text-white font-semibold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all transform active:scale-95">
                        <i data-lucide="play" class="w-4 h-4 fill-current"></i>
                        Ver S${serie.season} E${serie.next_chapter}
                    </a>
                </div>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

function generateDynamicUrl(templateUrl, season, chapter) {
    if (!templateUrl) return '#';
    return templateUrl
        .replaceAll('$season', season)
        .replaceAll('$next_chapter', chapter);
}

window.openAuthModal = () => {
    const client = getSupabaseClient();
    if (!client) {
        showToast('Primero configura Supabase', 'error');
        return;
    }
    
    client.auth.getSession().then(({ data }) => {
        if (data.session) {
            client.auth.signOut();
        } else {
            authModal.classList.remove('hidden');
        }
    });
};

window.closeAuthModal = () => authModal.classList.add('hidden');

window.toggleAuthMode = () => {
    isLoginMode = !isLoginMode;
    document.getElementById('auth-title').textContent = isLoginMode ? 'Iniciar Sesión' : 'Registrarse';
    document.getElementById('auth-submit-btn').textContent = isLoginMode ? 'Iniciar Sesión' : 'Registrarse';
    document.getElementById('toggle-auth-mode').textContent = isLoginMode ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia Sesión';
};
window.updateSeason = async (id, delta) => {
    const serie = series.find(s => s.id == id);
    if (!serie) return;
    const newSeason = Math.max(1, serie.season + delta);
    if (newSeason === serie.season) return;

    try {
        const updated = { ...serie, season: newSeason };
        await seriesService.updateSerie(updated);
        serie.season = newSeason;
        filterAndRender();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

window.updateChapter = async (id, delta) => {
    const serie = series.find(s => s.id == id);
    if (!serie) return;
    const newChapter = Math.max(1, serie.next_chapter + delta);
    if (newChapter === serie.next_chapter) return;

    try {
        const updated = { ...serie, next_chapter: newChapter };
        await seriesService.updateSerie(updated);
        serie.next_chapter = newChapter;
        filterAndRender();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

window.openAddModal = () => {
    currentEditingSerie = null;
    document.getElementById('modal-title').textContent = 'Añadir Nueva Serie';
    document.getElementById('serie-form').reset();
    document.getElementById('serie-id').value = '';
    document.getElementById('serie-season').value = '1';
    document.getElementById('serie-chapter').value = '1';
    serieModal.classList.remove('hidden');
};

window.openEditModal = (id) => {
    const serie = series.find(s => s.id == id);
    if (!serie) return;
    currentEditingSerie = serie;
    document.getElementById('modal-title').textContent = 'Editar Serie';
    document.getElementById('serie-id').value = serie.id;
    document.getElementById('serie-name').value = serie.name;
    document.getElementById('serie-season').value = serie.season;
    document.getElementById('serie-chapter').value = serie.next_chapter;
    document.getElementById('serie-url').value = serie.url;
    document.getElementById('serie-image').value = serie.image_url || '';
    serieModal.classList.remove('hidden');
};

window.closeSerieModal = () => {
    serieModal.classList.add('hidden');
};

window.openConfigModal = () => {
    document.getElementById('config-url').value = localStorage.getItem('supabase_url') || '';
    document.getElementById('config-key').value = localStorage.getItem('supabase_anon_key') || '';
    configModal.classList.remove('hidden');
};

window.closeConfigModal = () => {
    if (!hasSupabaseConfig()) return; // Must configure if none exists
    configModal.classList.add('hidden');
};

let serieToDeleteId = null;
window.confirmDelete = (id) => {
    serieToDeleteId = id;
    deleteModal.classList.remove('hidden');
};

window.closeDeleteModal = () => {
    serieToDeleteId = null;
    deleteModal.classList.add('hidden');
};

document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    if (!serieToDeleteId) return;
    try {
        await seriesService.deleteSerie(serieToDeleteId);
        series = series.filter(s => s.id != serieToDeleteId);
        filterAndRender();
        showToast('Serie eliminada correctamente', 'success');
        closeDeleteModal();
    } catch (error) {
        showToast(error.message, 'error');
    }
});

function setupEventListeners() {
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        filteredSeries = series.filter(s => s.name.toLowerCase().includes(query));
        renderSeries();
    });

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const client = getSupabaseClient();
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;

        try {
            if (isLoginMode) {
                const { data, error } = await client.auth.signInWithPassword({ email, password });
                if (error) throw error;
                showToast('Inicio de sesión exitoso', 'success');
                authModal.classList.add('hidden');
                if (data.session) loadSeries();
            } else {
                const { error } = await client.auth.signUp({ email, password });
                if (error) throw error;
                showToast('Registro exitoso. Revisa tu correo.', 'success');
                closeAuthModal();
            }
        } catch (error) {
            showToast(error.message, 'error');
        }
    });

    document.getElementById('config-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const url = document.getElementById('config-url').value;
        const key = document.getElementById('config-key').value;
        if (!url || !key) {
            showToast('Por favor, completa ambos campos de Supabase.', 'error');
            return;
        }
        saveSupabaseConfig(url, key);
        configModal.classList.add('hidden');
        showToast('Configuración guardada con éxito', 'success');
        checkConfiguration();
    });

    document.getElementById('serie-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('serie-id').value;
        const name = document.getElementById('serie-name').value;
        const season = parseInt(document.getElementById('serie-season').value);
        const next_chapter = parseInt(document.getElementById('serie-chapter').value);
        const url = document.getElementById('serie-url').value;
        const image_url = document.getElementById('serie-image').value;

        const serieData = { name, season, next_chapter, url, image_url };

        try {
            if (id) {
                serieData.id = id;
                await seriesService.updateSerie(serieData);
                showToast('Serie actualizada con éxito', 'success');
            } else {
                await seriesService.addSerie(serieData);
                showToast('Serie añadida con éxito', 'success');
            }
            await loadSeries();
            closeSerieModal();
        } catch (error) {
            showToast(error.message, 'error');
        }
    });
}

function filterAndRender() {
    const query = searchInput.value.toLowerCase();
    filteredSeries = series.filter(s => s.name.toLowerCase().includes(query));
    renderSeries();
}

function showLoading(show) {
    const loader = document.getElementById('loading-state');
    if (show) {
        loader.classList.remove('hidden');
    } else {
        loader.classList.add('hidden');
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-5 right-5 z-50 px-5 py-3 rounded-xl shadow-2xl text-white font-medium flex items-center gap-3 transition-all transform translate-y-2 opacity-0 ${
        type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
    }`;
    toast.innerHTML = `
        <i data-lucide="${type === 'error' ? 'alert-circle' : 'check-circle-2'}" class="w-5 h-5"></i>
        <span>${escapeHtml(message)}</span>
    `;
    document.body.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

window.setViewMode = (mode) => {
    viewMode = mode;
    localStorage.setItem('view_mode', mode);
    
    const btnGrid = document.getElementById('btn-view-grid');
    const btnLarge = document.getElementById('btn-view-large');
    
    if (mode === 'grid') {
        btnGrid.className = "p-2 rounded-lg text-indigo-400 bg-slate-800 transition-all";
        btnLarge.className = "p-2 rounded-lg text-slate-400 hover:text-white transition-all";
    } else {
        btnLarge.className = "p-2 rounded-lg text-indigo-400 bg-slate-800 transition-all";
        btnGrid.className = "p-2 rounded-lg text-slate-400 hover:text-white transition-all";
    }
    
    renderSeries();
};
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
