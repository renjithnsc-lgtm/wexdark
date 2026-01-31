
document.addEventListener('DOMContentLoaded', () => {
    const galleryContainer = document.getElementById('gallery');
    const adminGalleryContainer = document.getElementById('admin-gallery');
    const uploadForm = document.getElementById('upload-form');
    const categoryListContainer = document.getElementById('category-list');
    const categoryDatalist = document.getElementById('category-suggestions');

    // Lightbox Elements
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeModal = document.querySelector('.close-modal');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');

    // State
    let currentPhotos = [];
    let currentPhotoIndex = 0;

    // Get category from URL
    const urlParams = new URLSearchParams(window.location.search);
    const initialCategory = urlParams.get('category');

    // Fetch and Display Data
    fetchPhotos(initialCategory);
    fetchCategories();

    function fetchPhotos(category = null) {
        let url = '/api/photos';
        if (category) {
            url += `?category=${encodeURIComponent(category)}`;
        }

        fetch(url)
            .then(res => res.json())
            .then(data => {
                if (data.message === 'success') {
                    currentPhotos = data.data; // Store for navigation
                    renderPhotos(currentPhotos);
                }
            })
            .catch(err => console.error('Error fetching photos:', err));
    }

    function fetchCategories() {
        fetch('/api/categories')
            .then(res => res.json())
            .then(data => {
                if (data.message === 'success') {
                    renderCategories(data.data);
                } else {
                    console.error('API Error:', data.error);
                    if (categoryListContainer) categoryListContainer.innerHTML = '<li class="category-item" style="color:red">Error loading categories</li>';
                }
            })
            .catch(err => {
                console.error('Error fetching categories:', err);
                if (categoryListContainer) categoryListContainer.innerHTML = '<li class="category-item" style="color:red">Connection failed</li>';
            });
    }

    function renderPhotos(photos) {
        if (galleryContainer) {
            galleryContainer.innerHTML = photos.length ? '' : '<div class="loading">No photos found.</div>';
            photos.forEach((photo, index) => {
                const card = document.createElement('div');
                card.className = 'photo-card';
                card.innerHTML = `
                    <div class="photo-img-wrapper">
                        <img src="/uploads/${photo.filename}" class="photo-img" alt="${photo.title}">
                        <div class="photo-overlay">
                            <h3 class="photo-title">${photo.title || 'Untitled'}</h3>
                            <div class="photo-meta">
                                <span>${photo.category}</span>
                            </div>
                        </div>
                    </div>
                `;
                // Pass index instead of filename to openLightbox
                card.querySelector('img').onclick = () => openLightbox(index);
                galleryContainer.appendChild(card);
            });
        }

        if (adminGalleryContainer) {
            adminGalleryContainer.innerHTML = photos.length ? '' : '<div class="loading">No photos to manage.</div>';
            photos.forEach(photo => {
                const card = document.createElement('div');
                card.style.breakInside = "avoid";
                card.className = 'photo-card';
                card.innerHTML = `
                    <div class="photo-img-wrapper">
                        <img src="/uploads/${photo.filename}" class="photo-img">
                        <div class="photo-overlay" style="opacity: 1; transform: translateY(0);">
                            <h3 class="photo-title">${photo.title || 'Untitled'}</h3>
                            <p class="photo-meta">${photo.category}</p>
                            <div style="margin-top: 10px; display:flex; gap:5px; pointer-events: auto;">
                                <button class="btn btn-danger" style="font-size:0.8rem; padding: 0.4rem;" onclick="deletePhoto(${photo.id})">Delete</button>
                                <label class="btn btn-primary" style="font-size: 0.8rem; padding: 0.4rem; cursor: pointer; width: auto;">
                                    Replace
                                    <input type="file" style="display: none;" onchange="replacePhoto(${photo.id}, this)">
                                </label>
                            </div>
                        </div>
                    </div>
                `;
                adminGalleryContainer.appendChild(card);
            });
        }
    }

    function renderCategories(categories) {
        if (!categoryListContainer) return;

        let html = `<li class="category-item ${!initialCategory ? 'active' : ''}" onclick="window.location.href='index.html'">
            <span>All Photos</span>
        </li>`;

        categories.forEach(cat => {
            const isActive = initialCategory === cat.category ? 'active' : '';
            html += `
                <li class="category-item ${isActive}" onclick="window.location.href='index.html?category=${encodeURIComponent(cat.category)}'">
                    <span>${cat.category}</span>
                    <span class="category-count">${cat.count}</span>
                </li>
            `;
        });
        categoryListContainer.innerHTML = html;

        if (categoryDatalist) {
            categoryDatalist.innerHTML = categories.map(c => `<option value="${c.category}">`).join('');
        }
    }

    // Lightbox Navigation Logic
    function updateLightboxImage() {
        if (currentPhotos.length > 0 && currentPhotoIndex >= 0 && currentPhotoIndex < currentPhotos.length) {
            const photo = currentPhotos[currentPhotoIndex];
            lightboxImg.src = `/uploads/${photo.filename}`;
            if (typeof resetZoom === 'function') resetZoom();
        }
    }

    function showNext() {
        currentPhotoIndex = (currentPhotoIndex + 1) % currentPhotos.length;
        updateLightboxImage();
    }

    function showPrev() {
        currentPhotoIndex = (currentPhotoIndex - 1 + currentPhotos.length) % currentPhotos.length;
        updateLightboxImage();
    }

    // Event Listeners for Nav
    if (nextBtn) nextBtn.onclick = (e) => { e.stopPropagation(); showNext(); };
    if (prevBtn) prevBtn.onclick = (e) => { e.stopPropagation(); showPrev(); };

    // Keyboard Nav
    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('open')) return;
        if (e.key === 'ArrowRight') showNext();
        if (e.key === 'ArrowLeft') showPrev();
        if (e.key === 'Escape') closeModalFunc();
    });

    // Zoom Logic
    let currentZoom = 1;
    const zoomStep = 0.2;
    const maxZoom = 3;
    const minZoom = 0.5;

    function resetZoom() {
        currentZoom = 1;
        applyZoom();
    }

    function applyZoom() {
        if (lightboxImg) {
            lightboxImg.style.transform = `scale(${currentZoom})`;
        }
    }

    if (document.getElementById('zoom-in')) {
        document.getElementById('zoom-in').onclick = (e) => {
            e.stopPropagation();
            if (currentZoom < maxZoom) {
                currentZoom += zoomStep;
                applyZoom();
            }
        };
    }

    if (document.getElementById('zoom-out')) {
        document.getElementById('zoom-out').onclick = (e) => {
            e.stopPropagation();
            if (currentZoom > minZoom) {
                currentZoom -= zoomStep;
                applyZoom();
            }
        };
    }

    // Lightbox Navigation Logic
    // ... existing navigation ...

    function updateLightboxImage() {
        if (currentPhotos.length > 0 && currentPhotoIndex >= 0 && currentPhotoIndex < currentPhotos.length) {
            const photo = currentPhotos[currentPhotoIndex];
            lightboxImg.src = `/uploads/${photo.filename}`;
            resetZoom(); // Reset zoom when changing images
        }
    }

    // ... rest of lightbox/modal logic uses updateLightboxImage, so resetZoom is covered ...

    function openLightbox(index) {
        currentPhotoIndex = index;
        updateLightboxImage();

        lightbox.style.display = 'flex';
        void lightbox.offsetWidth;
        lightbox.classList.add('open');
    }

    function closeModalFunc() {
        lightbox.classList.remove('open');
        setTimeout(() => {
            lightbox.style.display = 'none';
            resetZoom(); // Reset on close
        }, 300);
    }

    if (closeModal) closeModal.onclick = closeModalFunc;

    if (lightbox) {
        lightbox.onclick = (e) => {
            if (e.target === lightbox) closeModalFunc();
        };
    }

    // Upload Logic
    if (uploadForm) {
        uploadForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = document.getElementById('photo-title').value;
            const category = document.getElementById('photo-category').value;
            const fileInput = document.getElementById('photo-file');
            const file = fileInput.files[0];

            if (!file) return alert("Please select a file");

            const formData = new FormData();
            formData.append('photo', file);
            formData.append('title', title);
            formData.append('category', category);

            fetch('/api/photos', {
                method: 'POST',
                body: formData
            })
                .then(res => res.json())
                .then(data => {
                    if (data.message === 'success') {
                        alert('Photo uploaded successfully!');
                        uploadForm.reset();
                        fetchPhotos();
                        fetchCategories();
                    } else {
                        alert('Upload failed: ' + data.error);
                    }
                })
                .catch(err => console.error(err));
        });
    }
});

// Global functions
window.deletePhoto = function (id) {
    if (!confirm("Are you sure you want to delete this photo?")) return;

    fetch(`/api/photos/${id}`, {
        method: 'DELETE'
    })
        .then(res => res.json())
        .then(data => {
            if (data.message === 'deleted') {
                location.reload();
            } else {
                alert("Delete failed");
            }
        })
        .catch(err => console.error(err));
}

window.replacePhoto = function (id, input) {
    const file = input.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('photo', file);

    fetch(`/api/photos/${id}`, {
        method: 'PUT',
        body: formData
    })
        .then(res => res.json())
        .then(data => {
            if (data.message === 'updated') {
                alert("Photo replaced successfully!");
                location.reload();
            } else {
                alert("Replace failed: " + data.error);
            }
        })
        .catch(err => console.error(err));
}
