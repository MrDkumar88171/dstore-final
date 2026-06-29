
        // Firebase initialized by server
        const db = firebase.database();

        // ============================================================
        // STATE
        // ============================================================
        let allApps = [];
        let installedApps = new Set(JSON.parse(localStorage.getItem('installedApps') || '[]'));
        let currentSlide = 0;
        let sliderTimer = null;
        let currentCategory = 'all';
        let readNotifs = JSON.parse(localStorage.getItem('readNotifs') || '[]');
        let currentDetailApp = null;
        let previousPage = 'home';
        let aboutOpen = true;

        // ============================================================
        // DOM REFS
        // ============================================================
        const $ = id => document.getElementById(id);
        const heroSlider = $('heroSlider');
        const sliderDots = $('sliderDots');
        const trendingCarousel = $('trendingCarousel');
        const featuredCarousel = $('featuredCarousel');
        const newCarousel = $('newCarousel');
        const appsGrid = $('appsGrid');
        const catPillsContainer = $('catPillsContainer');
        const categoriesRow = $('categoriesRow');
        const notifBadge = $('notifBadge');
        const notifListPage = $('notifListPage');
        const toast = $('toast');

        const detailLoadingState = $('detailLoadingState');
        const detailEmptyState = $('detailEmptyState');
        const detailContent = $('detailContent');

        // ============================================================
        // TOAST
        // ============================================================
        let toastTimer = null;

        function showToast(message, icon = 'fa-solid fa-circle-check') {
            toast.innerHTML = `<i class="${icon}"></i> ${message}`;
            toast.classList.add('show');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }

        // ============================================================
        // LOAD DATA
        // ============================================================
        function loadData() {
            showShimmers();

            const catsRef = db.ref('categories');
            catsRef.on('value', (snapshot) => {
                const data = snapshot.val();
                catPillsContainer.innerHTML =
                    `<button class="cat-pill active" onclick="filterCategory('all', this)">All</button>`;
                if (data) {
                    Object.keys(data).forEach(key => {
                        const cat = data[key];
                        const btn = document.createElement('button');
                        btn.className = 'cat-pill';
                        btn.textContent = cat.name;
                        btn.onclick = function() { filterCategory(cat.name, this); };
                        catPillsContainer.appendChild(btn);
                    });
                }
                renderAppsGrid();
            });

            const appsRef = db.ref('apps');
            appsRef.on('value', (snapshot) => {
                const data = snapshot.val();
                allApps = [];
                if (data) {
                    Object.keys(data).forEach(key => {
                        allApps.push({ id: key, ...data[key] });
                    });
                }
                renderAll();
                hideShimmers();
            });

            loadNotifications();
        }

        // ============================================================
        // NOTIFICATIONS
        // ============================================================
        let notificationData = [];

        function loadNotifications() {
            const notifRef = db.ref('notifications');
            notifRef.on('value', (snapshot) => {
                const data = snapshot.val();
                notificationData = [];
                let unreadCount = 0;

                if (data) {
                    notificationData = Object.keys(data).map(k => ({ id: k, ...data[k] }));
                    notificationData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                    notificationData.forEach(n => {
                        if (!readNotifs.includes(n.id)) unreadCount++;
                    });
                }

                renderNotifications();

                if (unreadCount > 0) {
                    notifBadge.textContent = unreadCount;
                    notifBadge.classList.add('show');
                } else {
                    notifBadge.classList.remove('show');
                }
            });
        }

        function renderNotifications() {
            if (!notificationData.length) {
                notifListPage.innerHTML = `
                    <div class="notif-empty-page">
                        <i class="fa-regular fa-bell-slash"></i>
                        <p>No notifications</p>
                    </div>`;
                return;
            }

            notifListPage.innerHTML = notificationData.map(n => {
                const isRead = readNotifs.includes(n.id);
                return `
                    <div class="notif-item-page ${isRead ? '' : 'unread'}" onclick="markNotifRead('${n.id}')">
                        <div class="notif-title">
                            ${n.title || 'Update'}
                            ${!isRead ? '<span class="notif-badge">NEW</span>' : ''}
                        </div>
                        <div class="notif-msg">${n.message || ''}</div>
                        <div class="notif-time">${n.timestamp ? new Date(n.timestamp).toLocaleString() : ''}</div>
                    </div>
                `;
            }).join('');
        }

        function markNotifRead(id) {
            if (!readNotifs.includes(id)) {
                readNotifs.push(id);
                localStorage.setItem('readNotifs', JSON.stringify(readNotifs));
                renderNotifications();
                updateBadge();
            }
        }

        function markAllRead() {
            if (!notificationData.length) return;
            notificationData.forEach(n => {
                if (!readNotifs.includes(n.id)) {
                    readNotifs.push(n.id);
                }
            });
            localStorage.setItem('readNotifs', JSON.stringify(readNotifs));
            renderNotifications();
            updateBadge();
        }

        function updateBadge() {
            const unread = notificationData.filter(n => !readNotifs.includes(n.id)).length;
            if (unread > 0) {
                notifBadge.textContent = unread;
                notifBadge.classList.add('show');
            } else {
                notifBadge.classList.remove('show');
            }
        }

        // ============================================================
        // RENDER ALL
        // ============================================================
        function renderAll() {
            renderHeroSlider();
            renderTrending();
            renderFeatured();
            renderNew();
            renderAppsGrid();
        }

        // ============================================================
        // HERO SLIDER — BIGGER
        // ============================================================
        function renderHeroSlider() {
            const sorted = [...allApps].sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
            const slides = sorted.slice(0, 7);
            heroSlider.querySelectorAll('.slide:not(.slider-dots)').forEach(el => el.remove());
            sliderDots.innerHTML = '';

            if (!slides.length) {
                const s = document.createElement('div');
                s.className = 'slide active';
                s.innerHTML = `
                    <div class="slide-bg" style="background:linear-gradient(135deg,#1a73e8,#0d47a1)"></div>
                    <div class="slide-overlay"></div>
                    <div class="slide-content">
                        <div class="slide-info">
                            <div class="slide-tag">Welcome</div>
                            <div class="slide-title">D Store</div>
                            <div class="slide-sub">Discover amazing apps</div>
                        </div>
                    </div>
                `;
                heroSlider.insertBefore(s, sliderDots);
                const d = document.createElement('div');
                d.className = 'dot active';
                sliderDots.appendChild(d);
                return;
            }

            const colors = [
                'linear-gradient(135deg,#1a73e8,#0d47a1)',
                'linear-gradient(135deg,#34a853,#1e7e34)',
                'linear-gradient(135deg,#ea4335,#b71c1c)',
                'linear-gradient(135deg,#6a1b9a,#4a148c)',
                'linear-gradient(135deg,#e65100,#bf360c)',
                'linear-gradient(135deg,#00897b,#00695c)',
                'linear-gradient(135deg,#f9ab00,#e65100)'
            ];

            slides.forEach((app, i) => {
                const s = document.createElement('div');
                s.className = 'slide' + (i === 0 ? ' active' : '');
                const bg = app.banner ? `url('${app.banner}') center/cover` : colors[i % colors.length];
                const tag = app.category || 'Top App';
                const title = app.name || 'App';
                const sub = app.developer || '';
                const symbol = app.iconSymbol || app.name?.charAt(0) || 'A';
                const iconBg = app.iconBg || colors[i % colors.length];

                s.innerHTML = `
                    <div class="slide-bg" style="background:${bg}"></div>
                    <div class="slide-overlay"></div>
                    <div class="slide-content">
                        <div class="slide-app-icon" style="background:${iconBg}">${symbol}</div>
                        <div class="slide-info">
                            <div class="slide-tag">${tag}</div>
                            <div class="slide-title">${title}</div>
                            <div class="slide-sub">${sub}</div>
                        </div>
                        <button class="slide-btn" onclick="event.stopPropagation(); openAppDetail('${app.id}')">Install</button>
                    </div>
                `;
                s.onclick = () => openAppDetail(app.id);
                heroSlider.insertBefore(s, sliderDots);

                const d = document.createElement('div');
                d.className = 'dot' + (i === 0 ? ' active' : '');
                d.onclick = (e) => { e.stopPropagation();
                    goToSlide(i); };
                sliderDots.appendChild(d);
            });

            startSlider(slides.length);
        }

        function startSlider(total) {
            clearInterval(sliderTimer);
            if (total <= 1) return;
            sliderTimer = setInterval(() => {
                const slides = heroSlider.querySelectorAll('.slide:not(.slider-dots)');
                if (!slides.length) return;
                const next = (currentSlide + 1) % slides.length;
                goToSlide(next);
            }, 4500);
        }

        function goToSlide(n) {
            const slides = heroSlider.querySelectorAll('.slide:not(.slider-dots)');
            const dots = sliderDots.querySelectorAll('.dot');
            if (!slides.length) return;
            slides.forEach(s => s.classList.remove('active'));
            dots.forEach(d => d.classList.remove('active'));
            currentSlide = n;
            if (slides[n]) slides[n].classList.add('active');
            if (dots[n]) dots[n].classList.add('active');
        }

        // ============================================================
        // CARD BUILDERS
        // ============================================================
        function getSymbol(app) {
            return app.iconSymbol || app.name?.charAt(0) || 'A';
        }

        function getIconBg(app) {
            return app.iconBg || 'linear-gradient(135deg,#667eea,#764ba2)';
        }

        function createSmallCard(app) {
            const symbol = getSymbol(app);
            const iconBg = getIconBg(app);
            const price = app.price > 0 ? `₹${app.price}` : 'Free';
            const iconHTML = app.icon ?
                `<img src="${app.icon}" onerror="this.parentElement.style.background='${iconBg}';this.parentElement.textContent='${symbol}';this.style.display='none'" alt="">` :
                symbol;
            return `
            <div class="app-card" onclick="openAppDetail('${app.id}')">
                <div class="app-card-icon" style="background:${iconBg}">${iconHTML}</div>
                <div class="app-card-name">${app.name}</div>
                <div class="app-card-dev">${app.developer || ''}</div>
                <div class="app-card-price">${price}</div>
            </div>`;
        }

        function createWideCard(app) {
            const symbol = getSymbol(app);
            const iconBg = getIconBg(app);
            const stars = app.rating ? parseFloat(app.rating) : 0;
            const iconHTML = app.icon ?
                `<img src="${app.icon}" onerror="this.parentElement.style.background='${iconBg}';this.parentElement.textContent='${symbol}';this.style.display='none'" alt="">` :
                symbol;
            const bannerBg = app.banner ? `url('${app.banner}') center/cover` : 'linear-gradient(135deg,#4285f4,#34a853)';
            return `
            <div class="app-card-wide" onclick="openAppDetail('${app.id}')">
                <div class="app-card-wide-img" style="background:${bannerBg};display:flex;align-items:center;justify-content:center;font-size:48px;color:rgba(255,255,255,0.15);">
                    ${app.banner ? '' : '📱'}
                </div>
                <div class="app-card-wide-body">
                    <div class="app-card-wide-icon" style="background:${iconBg}">${iconHTML}</div>
                    <div class="app-card-wide-info">
                        <div class="app-card-wide-name">${app.name}</div>
                        <div class="app-card-wide-dev">${app.developer || ''}</div>
                        ${stars ? `<div class="app-card-wide-stars"><span class="star">★</span>${stars}</div>` : ''}
                    </div>
                </div>
            </div>`;
        }

        // ============================================================
        // RENDER SECTIONS
        // ============================================================
        function renderTrending() {
            const apps = [...allApps].filter(a => a.trending).slice(0, 20);
            trendingCarousel.innerHTML = apps.length ? apps.map(createSmallCard).join('') :
                '<div class="empty-state"><i class="fa-solid fa-fire"></i><p>No trending apps</p></div>';
        }

        function renderFeatured() {
            const apps = allApps.filter(a => a.featured).slice(0, 12);
            featuredCarousel.innerHTML = apps.length ? apps.map(createWideCard).join('') :
                '<div class="empty-state"><i class="fa-solid fa-star"></i><p>No featured apps</p></div>';
        }

        function renderNew() {
            const apps = [...allApps].sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0)).slice(0,
                20);
            newCarousel.innerHTML = apps.length ? apps.map(createSmallCard).join('') :
                '<div class="empty-state"><i class="fa-solid fa-sparkles"></i><p>No new arrivals</p></div>';
        }

        function renderAppsGrid() {
            let list = currentCategory === 'all' ? allApps : allApps.filter(a => a.category === currentCategory);
            if (currentCategory !== 'all') {
                list = list.slice(0, 10);
            }
            appsGrid.innerHTML = list.length ? list.map(createSmallCard).join('') :
                '<div class="empty-state" style="grid-column:1/-1"><i class="fa-solid fa-th-large"></i><p>No apps found in this category</p><small>Try searching for more</small></div>';
        }

        // ============================================================
        // FILTER CATEGORY
        // ============================================================
        function filterCategory(category, btn) {
            document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
            if (btn) btn.classList.add('active');
            currentCategory = category;
            renderAppsGrid();
        }

        // ============================================================
        // OPEN APP DETAIL — In-page SPA navigation
        // ============================================================
        function openAppDetail(id) {
            const app = allApps.find(a => a.id === id);
            if (!app) {
                showToast('App not found', 'fa-regular fa-circle-xmark');
                return;
            }

            const activePage = document.querySelector('.page.active');
            if (activePage) {
                if (activePage.id === 'homePage') previousPage = 'home';
                else if (activePage.id === 'appsPage') previousPage = 'apps';
                else if (activePage.id === 'searchPage') previousPage = 'search';
                else if (activePage.id === 'notificationsPage') previousPage = 'notifications';
                else if (activePage.id === 'profilePage') previousPage = 'profile';
                else previousPage = 'home';
            } else {
                previousPage = 'home';
            }

            localStorage.setItem('downloadAppData', JSON.stringify(app));
            showPage('detail');
            renderDetailPage(app);
        }

        // ============================================================
        // RENDER DETAIL PAGE
        // ============================================================
        function renderDetailPage(app) {
            currentDetailApp = app;
            const isInstalled = installedApps.has(app.id);

            const symbol = getSymbol(app);
            const iconBg = getIconBg(app);

            // Related apps (same category) — max 5 for "More" section
            let related = allApps
                .filter(a => a.id !== app.id && a.category === app.category)
                .slice(0, 5);

            // ===== RECOMMENDED: 5 apps (different from current, any category) =====
            let recommended = allApps
                .filter(a => a.id !== app.id)
                .sort(() => Math.random() - 0.5)
                .slice(0, 5);

            // Screenshots
            let screenshots = app.screenshots || [];
            while (screenshots.length < 3) {
                screenshots.push(null);
            }
            if (screenshots.length > 5) {
                screenshots = screenshots.slice(0, 5);
            }

            const installLabel = isInstalled ? 'Installed' : (app.apk || app.downloadUrl ? 'Install' : (app.price > 0 ?
                '₹' + app.price : 'Install'));
            const installClass = isInstalled ? 'btn-install-download installed' : 'btn-install-download';

            // Banner
            const bannerBg = app.banner ? `url('${app.banner}') center/cover` :
                'linear-gradient(135deg,#1a73e8,#0d47a1)';
            const bannerHTML = app.banner ?
                `<img src="${app.banner}" onerror="this.style.display='none';this.parentElement.style.background='linear-gradient(135deg,#1a73e8,#0d47a1)'" alt="">` :
                '';

            // App icon
            const iconHTML = app.icon ?
                `<img src="${app.icon}" onerror="this.parentElement.style.background='${iconBg}';this.parentElement.textContent='${symbol}';this.style.display='none'" alt="">` :
                symbol;

            // Build More items (related)
            let moreHTML = '';
            if (related.length > 0) {
                moreHTML = `
                            ${related.map(r => {
                                const rsym = r.iconSymbol || r.name?.charAt(0) || 'A';
                                const rbg = r.iconBg || 'linear-gradient(135deg,#667eea,#764ba2)';
                                const rIconHTML = r.icon ?
                                    `<img src="${r.icon}" onerror="this.parentElement.style.background='${rbg}';this.parentElement.textContent='${rsym}';this.style.display='none'" alt="">` :
                                    rsym;
                                return `
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            // ===== RECOMMENDED SECTION (5 apps) =====
            let recommendedHTML = '';
            if (recommended.length > 0) {
                recommendedHTML = `
                    <div class="recommended-section">
                        <div class="section-label"><i class="fa-solid fa-star"></i> Recommended for You</div>
                        <div class="recommended-scroll">
                            ${recommended.map(r => {
                                const rsym = r.iconSymbol || r.name?.charAt(0) || 'A';
                                const rbg = r.iconBg || 'linear-gradient(135deg,#667eea,#764ba2)';
                                const rIconHTML = r.icon ?
                                    `<img src="${r.icon}" onerror="this.parentElement.style.background='${rbg}';this.parentElement.textContent='${rsym}';this.style.display='none'" alt="">` :
                                    rsym;
                                const rating = r.rating ? parseFloat(r.rating).toFixed(1) : '';
                                return `
                                    <div class="recommended-item" onclick="openRelatedApp('${r.id}')">
                                        <div class="ri-icon" style="background:${rbg}">${rIconHTML}</div>
                                        <div class="ri-name">${r.name}</div>
                                        <div class="ri-dev">${r.developer || ''}</div>
                                    
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            // Screenshots HTML
            let screenshotsHTML = '';
            if (screenshots.length) {
                const hasRealImages = screenshots.some(s => s !== null);
                if (hasRealImages) {
                    screenshotsHTML = `
                        <div class="screenshots-section">
                            <div class="section-label"><i class="fa-regular fa-image"></i> Screenshots</div>
                            <div class="screenshots-carousel" id="screenshotCarousel">
                                ${screenshots.map((url, idx) => {
                                    if (url) {
                                        return `
                                            <div class="screenshot-item" data-index="${idx}">
                                                <img src="${url}" onerror="this.parentElement.innerHTML='<div class=\\'screenshot-placeholder\\'><i class=\\'fa-regular fa-image\\'></i> ${idx+1}</div>'" alt="Screenshot ${idx+1}">
                                            </div>
                                        `;
                                    } else {
                                        return `
                                            <div class="screenshot-item" data-index="${idx}">
                                                <div class="screenshot-placeholder">
                                                    <i class="fa-regular fa-image"></i>
                                                    ${idx+1}
                                                </div>
                                            </div>
                                        `;
                                    }
                                }).join('')}
                            </div>
                            <div class="screenshot-dots" id="screenshotDots">
                                ${screenshots.map((_, idx) => `
                                    <span class="dot ${idx === 0 ? 'active' : ''}" data-index="${idx}"></span>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }
            }

            // About section
            const aboutDesc = app.fullDesc || app.description || 'No description available.';
            const aboutBadge = app.category ? `<div class="download-badge"><i class="fa-solid fa-trophy"></i> #1 top free in ${app.category}</div>` : '';

            // Meta row — improved full width, medium size
            const metaItems = [];
            if (app.size) metaItems.push({ label: 'Size', value: app.size + ' MB' });
            if (app.version) metaItems.push({ label: 'Version', value: app.version });
            if (app.downloads) metaItems.push({ label: 'Downloads', value: formatNumber(app.downloads) });

            const metaRowHTML = metaItems.length ? `
                <div class="meta-row">
                    ${metaItems.map((item, idx) => `
                        <span class="meta-item">
                            <i class="${idx === 0 ? 'fa-regular fa-hard-drive' : idx === 1 ? 'fa-regular fa-code' : 'fa-regular fa-circle-down'}"></i>
                            <span class="meta-label">${item.label}</span>
                            <span class="meta-value">${item.value}</span>
                        </span>
                    `).join('')}
                </div>
            ` : '';

            // Features
            const defaultFeatures = [
                { icon: 'fa-regular fa-star', text: 'Top rated app' },
                { icon: 'fa-regular fa-bolt', text: 'Fast & smooth' },
                { icon: 'fa-regular fa-shield', text: 'Secure & private' },
                { icon: 'fa-regular fa-clock', text: 'Regular updates' }
            ];
            const appFeatures = app.features || defaultFeatures;
            const featuresHTML = appFeatures.length ? `
                <div class="features-section">
                    <div class="section-label"><i class="fa-regular fa-list-check"></i> Key Features</div>
                    <div class="features-grid">
                        ${appFeatures.slice(0, 4).map(f => {
                            const icon = f.icon || 'fa-regular fa-circle-check';
                            const text = f.text || f;
                            return `
                                <div class="feature-item">
                                    <div class="fi-icon"><i class="${icon}"></i></div>
                                    <div class="fi-text">${text}</div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : '';

            // What's New
            const whatsNewHTML = (app.whatsNew || app.updateNotes) ? `
                <div class="whatsnew-section">
                    <div class="section-label"><i class="fa-regular fa-pen-to-square"></i> What's New</div>
                    <div class="whatsnew-content">
                        ${app.version ? `<span class="wn-version">v${app.version}</span>` : ''}
                        ${app.lastUpdated ? `<span class="wn-date">${new Date(app.lastUpdated).toLocaleDateString()}</span>` : ''}
                        <div class="wn-desc">${app.whatsNew || app.updateNotes || 'Bug fixes and performance improvements.'}</div>
                    </div>
                </div>
            ` : '';

            // Developer
            const developerHTML = (app.developer || app.devEmail || app.devWebsite) ? `
                <div class="developer-section-detail">
                    <div class="section-label"><i class="fa-regular fa-user"></i> Developer</div>
                    <div class="developer-card">
                        <div class="dev-avatar">${app.developer ? app.developer.charAt(0).toUpperCase() : 'D'}</div>
                        <div class="dev-info">
                            <div class="dev-name">${app.developer || 'Unknown Developer'}</div>
                            ${app.devEmail ? `<div class="dev-email">${app.devEmail}</div>` : ''}
                            ${app.devWebsite ? `<div class="dev-website" onclick="window.open('${app.devWebsite}','_blank')">${app.devWebsite}</div>` : ''}
                        </div>
                    </div>
                </div>
            ` : '';

            // Build the complete detail HTML
            detailContent.innerHTML = `
                <div class="fade-in">
                    <div class="download-card">

                        
                        <div class="download-banner" style="background:${bannerBg};">
                            ${bannerHTML}
                        </div>

                        
                        <div class="app-info-header">
                            <div class="app-info-icon" style="background:${iconBg}">
                                ${iconHTML}
                            </div>
                            <div class="app-info-text">
                                <div class="app-name">${app.name}</div>
                                <div class="app-dev">${app.developer || ''}</div>
                            </div>
                        </div>

                        
                        ${metaRowHTML}

                        
                        <div class="download-content">

                            
                            <button class="${installClass}" id="downloadInstallBtn" onclick="handleInstall('${app.id}')">
                                <i class="fa-solid fa-download"></i> ${installLabel}
                            </button>

                            
                            ${featuresHTML}

                            
                            ${whatsNewHTML}

                            
                            <div class="about-section-detail">
                                <div class="about-header-detail" onclick="toggleAboutDetail()">
                                    <span class="about-title"><i class="fa-regular fa-circle-info"></i> About this app</span>
                                    <button class="about-toggle" id="aboutToggleDetail">
                                        <i class="fa-solid fa-chevron-down"></i>
                                    </button>
                                </div>
                                <div class="about-body-detail" id="aboutBodyDetail">
                                    <div class="download-desc">${aboutDesc}</div>
                                    ${aboutBadge}
                                </div>
                            </div>

                            
                            ${developerHTML}

                            
                            ${screenshotsHTML}

                            
                            ${moreHTML}

                            
                            ${recommendedHTML}

                        </div>
                    </div>
                </div>
            `;

            // Screenshot dot click handler
            setTimeout(() => {
                const carousel = document.getElementById('screenshotCarousel');
                const dots = document.querySelectorAll('#screenshotDots .dot');
                if (carousel && dots.length) {
                    carousel.addEventListener('scroll', () => {
                        const scrollLeft = carousel.scrollLeft;
                        const itemWidth = carousel.querySelector('.screenshot-item')?.offsetWidth || 170;
                        const gap = 14;
                        const totalWidth = itemWidth + gap;
                        const activeIndex = Math.round(scrollLeft / totalWidth);
                        dots.forEach((dot, idx) => {
                            dot.classList.toggle('active', idx === activeIndex);
                        });
                    });
                    dots.forEach(dot => {
                        dot.addEventListener('click', () => {
                            const index = parseInt(dot.dataset.index);
                            const itemWidth = carousel.querySelector('.screenshot-item')?.offsetWidth || 170;
                            const gap = 14;
                            carousel.scrollTo({ left: index * (itemWidth + gap), behavior: 'smooth' });
                        });
                    });
                }

                aboutOpen = true;
                const body = document.getElementById('aboutBodyDetail');
                const toggle = document.getElementById('aboutToggleDetail');
                if (body) body.classList.remove('hidden');
                if (toggle) toggle.classList.remove('collapsed');
            }, 100);

            detailLoadingState.style.display = 'none';
            detailContent.style.display = 'block';
            detailEmptyState.style.display = 'none';

            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        // ============================================================
        // TOGGLE ABOUT (detail)
        // ============================================================
        function toggleAboutDetail() {
            aboutOpen = !aboutOpen;
            const body = document.getElementById('aboutBodyDetail');
            const toggle = document.getElementById('aboutToggleDetail');
            if (body) {
                body.classList.toggle('hidden', !aboutOpen);
            }
            if (toggle) {
                toggle.classList.toggle('collapsed', !aboutOpen);
            }
        }

        // ============================================================
        // HELPERS
        // ============================================================
        function formatNumber(num) {
            if (!num) return '0';
            if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
            if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
            return num.toString();
        }

        // ============================================================
        // HANDLE INSTALL
        // ============================================================
        function handleInstall(appId) {
            const app = allApps.find(a => a.id === appId) || currentDetailApp;
            if (!app) return;

            const apkUrl = app.apk || app.downloadUrl || '';

            if (apkUrl && apkUrl.trim() !== '') {
                const dlRef = db.ref(`apps/${appId}/downloads`);
                dlRef.transaction((current) => (current || 0) + 1);

                window.open(apkUrl, '_blank');

                installedApps.add(appId);
                localStorage.setItem('installedApps', JSON.stringify(Array.from(installedApps)));

                const btn = document.getElementById('downloadInstallBtn');
                if (btn) {
                    btn.innerHTML = '<i class="fa-solid fa-check"></i> Installed';
                    btn.className = 'btn-install-download installed';
                }

                showToast('App installed successfully!', 'fa-solid fa-circle-check');

                if (currentDetailApp && currentDetailApp.id === appId) {
                    currentDetailApp.downloads = (currentDetailApp.downloads || 0) + 1;
                }

            } else {
                if (installedApps.has(appId)) {
                    installedApps.delete(appId);
                    showToast('App removed from your library', 'fa-solid fa-circle-xmark');
                } else {
                    installedApps.add(appId);
                    showToast('App added to your library', 'fa-solid fa-circle-check');
                }
                localStorage.setItem('installedApps', JSON.stringify(Array.from(installedApps)));

                if (currentDetailApp && currentDetailApp.id === appId) {
                    renderDetailPage(currentDetailApp);
                } else {
                    const stored = localStorage.getItem('downloadAppData');
                    if (stored) {
                        try {
                            const appData = JSON.parse(stored);
                            renderDetailPage(appData);
                        } catch (e) {}
                    }
                }
            }
        }

        // ============================================================
        // SHARE
        // ============================================================
        function shareCurrentApp() {
            if (currentDetailApp) {
                const name = currentDetailApp.name || 'App';
                if (navigator.share) {
                    navigator.share({
                        title: name,
                        text: `Check out ${name} on D Store!`,
                        url: window.location.href
                    }).catch(() => {});
                } else {
                    navigator.clipboard.writeText(`Check out ${name} on D Store!`).then(() => {
                        showToast('Link copied to clipboard!', 'fa-regular fa-copy');
                    }).catch(() => {
                        prompt('Copy this link:', window.location.href);
                    });
                }
            } else {
                showToast('No app to share', 'fa-regular fa-circle-xmark');
            }
        }

        // ============================================================
        // OPEN RELATED APP
        // ============================================================
        function openRelatedApp(id) {
            const app = allApps.find(a => a.id === id);
            if (app) {
                openAppDetail(id);
            }
        }

        // ============================================================
        // GO BACK FROM DETAIL
        // ============================================================
        function goBackFromDetail() {
            localStorage.removeItem('downloadAppData');
            showPage(previousPage);
            detailLoadingState.style.display = 'flex';
            detailContent.style.display = 'none';
            detailEmptyState.style.display = 'none';
            currentDetailApp = null;
        }

        // ============================================================
        // DOWNLOAD OFFICIAL APP (About page)
        // ============================================================
        function downloadOfficialApp() {
            // Replace with actual APK URL
            const apkUrl = 'https://example.com/dstore-app.apk';
            // Show a toast and open the link
            showToast('Starting download of D Store App...', 'fa-solid fa-download');
            setTimeout(() => {
                window.open(apkUrl, '_blank');
            }, 500);
        }

        // ============================================================
        // SEARCH
        // ============================================================
        function doSearch(query) {
            const clearBtn = $('searchClearBtn');
            clearBtn.style.display = query ? 'block' : 'none';

            if (!query.trim()) {
                $('searchResults').innerHTML = `
                    <div class="search-empty">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <p>Search for apps</p>
                        <small>Find tools, games, and more</small>
                    </div>`;
                return;
            }

            const q = query.toLowerCase();
            const results = allApps.filter(a =>
                a.name?.toLowerCase().includes(q) ||
                a.developer?.toLowerCase().includes(q) ||
                a.category?.toLowerCase().includes(q) ||
                a.description?.toLowerCase().includes(q)
            );

            if (!results.length) {
                $('searchResults').innerHTML = `
                    <div class="search-empty">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <p>No results for "${query}"</p>
                        <small>Try a different search term</small>
                    </div>`;
                return;
            }

            $('searchResults').innerHTML = `<div class="search-results-grid">` +
                results.map(app => {
                    const name = app.name || '';
                    const dev = app.developer || '';
                    const symbol = getSymbol(app);
                    const iconBg = getIconBg(app);
                    const rating = app.rating ? parseFloat(app.rating) : 0;
                    const id = app.id;
                    const price = app.price > 0 ? '₹' + app.price : '';
                    const iconHTML = app.icon ?
                        `<img src="${app.icon}" onerror="this.parentElement.style.background='${iconBg}';this.parentElement.textContent='${symbol}';this.style.display='none'" alt="">` :
                        symbol;
                    return `
                    <div class="search-result-item" onclick="openAppDetail('${id}')">
                        <div class="sr-icon" style="background:${iconBg}">${iconHTML}</div>
                        <div class="sr-info">
                            <div class="sr-name">${name}</div>
                            <div class="sr-dev">${dev}</div>
                            ${rating ? `<div class="sr-rating"><span class="star">★</span>${rating}</div>` : ''}
                        </div>
                        <button class="sr-btn" onclick="event.stopPropagation(); openAppDetail('${id}')">
                            ${installedApps.has(id) ? 'Open' : price}
                        </button>
                    </div>`;
                }).join('') + `</div>`;
        }

        function clearSearch() {
            $('searchInput').value = '';
            doSearch('');
        }

        // ============================================================
        // MOBILE SEARCH
        // ============================================================
        function openMobileSearch() {
            $('mobileSearchOverlay').classList.add('open');
            document.body.style.overflow = 'hidden';
            setTimeout(() => $('mobileSearchInput').focus(), 200);
        }

        function closeMobileSearch() {
            $('mobileSearchOverlay').classList.remove('open');
            document.body.style.overflow = '';
            const val = $('mobileSearchInput').value;
            $('headerSearchInput').value = val;
            handleHeaderSearch(val);
        }

        function handleMobileSearch(query) {
            const clearBtn = $('mobileClearBtn');
            clearBtn.style.display = query ? 'block' : 'none';
            $('headerSearchInput').value = query;
            renderMobileSearchResults(query);
        }

        function renderMobileSearchResults(query) {
            const container = $('mobileSearchResults');
            if (!query.trim()) {
                container.innerHTML = `
                    <div class="search-empty">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <p>Search for apps</p>
                        <small>Find tools, games, and more</small>
                    </div>`;
                return;
            }

            const q = query.toLowerCase();
            const results = allApps.filter(a =>
                a.name?.toLowerCase().includes(q) ||
                a.developer?.toLowerCase().includes(q) ||
                a.category?.toLowerCase().includes(q)
            );

            if (!results.length) {
                container.innerHTML = `
                    <div class="search-empty">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <p>No results for "${query}"</p>
                        <small>Try a different search term</small>
                    </div>`;
                return;
            }

            container.innerHTML = `<div class="search-results-grid">` +
                results.map(app => {
                    const name = app.name || '';
                    const dev = app.developer || '';
                    const symbol = getSymbol(app);
                    const iconBg = getIconBg(app);
                    const rating = app.rating ? parseFloat(app.rating) : 0;
                    const id = app.id;
                    const price = app.price > 0 ? '₹' + app.price : 'Free';
                    const iconHTML = app.icon ?
                        `<img src="${app.icon}" onerror="this.parentElement.style.background='${iconBg}';this.parentElement.textContent='${symbol}';this.style.display='none'" alt="">` :
                        symbol;
                    return `
                    <div class="search-result-item" onclick="openAppDetail('${id}'); closeMobileSearch();">
                        <div class="sr-icon" style="background:${iconBg}">${iconHTML}</div>
                        <div class="sr-info">
                            <div class="sr-name">${name}</div>
                            <div class="sr-dev">${dev}</div>
                            ${rating ? `<div class="sr-rating"><span class="star">★</span>${rating}</div>` : ''}
                        </div>
                        <button class="sr-btn" onclick="event.stopPropagation(); openAppDetail('${id}')">
                            ${installedApps.has(id) ? 'Open' : price}
                        </button>
                    </div>`;
                }).join('') + `</div>`;
        }

        function clearMobileSearch() {
            $('mobileSearchInput').value = '';
            $('headerSearchInput').value = '';
            renderMobileSearchResults('');
        }

        function handleHeaderSearch(query) {
            const clearBtn = $('headerClearBtn');
            clearBtn.style.display = query ? 'block' : 'none';
            if ($('mobileSearchOverlay').classList.contains('open')) {
                $('mobileSearchInput').value = query;
                renderMobileSearchResults(query);
            }
        }

        function clearHeaderSearch() {
            $('headerSearchInput').value = '';
            handleHeaderSearch('');
            if ($('mobileSearchOverlay').classList.contains('open')) {
                $('mobileSearchInput').value = '';
                renderMobileSearchResults('');
            }
        }

        // ============================================================
        // DOCUMENTS
        // ============================================================
        const docData = {
            privacy: {
                title: 'Privacy Policy',
                content: `Last Updated: June 2026

        At D Store, we take your privacy seriously. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our platform.

        INFORMATION WE COLLECT
        • Personal Data: Name, email address, and contact information when you voluntarily provide it (e.g., when you contact us or sign up for newsletters).
        • Usage Data: Information about how you interact with our platform, including pages visited, time spent, app downloads, and referral sources.
        • Device Data: Device type, operating system, browser type, IP address, and unique device identifiers for analytics and fraud prevention.
        • Cookies: We use cookies and similar tracking technologies to enhance your experience. See our Cookie Policy for details.

        HOW WE USE YOUR INFORMATION
        • To provide, maintain, and improve our services
        • To notify you about changes to our platform
        • To allow you to participate in interactive features
        • To provide customer support and respond to your inquiries
        • To gather analysis or valuable information to improve our services
        • To monitor the usage of our platform
        • To detect, prevent, and address technical or security issues
        • To comply with legal obligations

        DATA SECURITY
        We implement appropriate technical and organizational measures to protect your personal data against unauthorized access, alteration, disclosure, or destruction. These include encryption, firewalls, and secure server infrastructure.

        YOUR RIGHTS (GDPR & CCPA)
        • Right to Access: You can request a copy of the personal data we hold about you.
        • Right to Rectification: You can request correction of inaccurate data.
        • Right to Erasure: You can request deletion of your data (subject to legal obligations).
        • Right to Restrict Processing: You can request limitation of how we use your data.
        • Right to Data Portability: You can request a copy of your data in a machine-readable format.
        • Right to Object: You can object to the processing of your data for marketing purposes.
        • Right to Withdraw Consent: You can withdraw any consent you've given at any time.

        To exercise any of these rights, please contact us using the information in the Contact section.

        COOKIES
        We use essential, performance, functional, and analytics cookies. You can manage your cookie preferences through your browser settings. For more details, see our Cookie Policy.

        THIRD-PARTY SERVICES
        We may use third-party services such as Google Analytics to help us understand user behavior. These services may collect data about your use of our platform. We recommend reviewing their privacy policies.

        CHILDREN'S PRIVACY (COPPA)
        Our platform is not directed at children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal data, please contact us and we will delete it.

        CHANGES TO THIS POLICY
        We may update this Privacy Policy from time to time. Any changes will be posted on this page with an updated date. We encourage you to review this policy periodically.

        CONTACT
        If you have any questions about this Privacy Policy, please contact us:
        Email: support@dstore.example.com
        Address: D Store, 123 Digital Avenue, Tech City, India`
            },
            terms: {
                title: 'Terms & Conditions',
                content: `Last Updated: June 2026

        Welcome to D Store. By using our platform, you agree to comply with and be bound by the following terms and conditions.

        1. ACCEPTANCE OF TERMS
        By accessing and using D Store, you accept and agree to be bound by the terms and conditions set forth herein. If you do not agree to these terms, please do not use our platform.

        2. USER ELIGIBILITY
        • You must be at least 13 years old to use our platform.
        • By using D Store, you represent and warrant that you are of legal age to form a binding contract.
        • If you are using the platform on behalf of an organization, you represent that you have the authority to bind that organization.

        3. USER ACCOUNTS
        • You are responsible for maintaining the confidentiality of your account credentials.
        • You are responsible for all activities that occur under your account.
        • You agree to notify us immediately of any unauthorized use of your account.
        • We reserve the right to suspend or terminate accounts that violate these terms.

        4. CONTENT AND INTELLECTUAL PROPERTY
        • All content on D Store, including text, graphics, logos, icons, images, and software, is the property of D Store or its licensors.
        • You may not reproduce, distribute, modify, create derivative works, or publicly display any content without our prior written permission.
        • You retain ownership of any content you submit to our platform, but grant us a non-exclusive, worldwide, royalty-free license to use, display, and distribute it.

        5. USER CONDUCT
        You agree to use D Store for lawful purposes only. You shall not:
        • Engage in any activity that could harm, disable, or impair the platform.
        • Attempt to gain unauthorized access to any part of the platform.
        • Use automated systems (bots, scrapers) to access the platform without permission.
        • Post or transmit any content that is unlawful, harmful, abusive, defamatory, or obscene.
        • Violate any applicable laws or regulations.

        6. THIRD-PARTY LINKS
        Our platform may contain links to third-party websites. We are not responsible for the content, privacy policies, or practices of these external sites. We recommend reviewing their terms before using them.

        7. DISCLAIMER OF WARRANTIES
        D Store is provided "as is" and "as available" without any warranties of any kind, either express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, and non-infringement. We do not warrant that the platform will be error-free, secure, or uninterrupted.

        8. LIMITATION OF LIABILITY
        In no event shall D Store, its affiliates, or its licensors be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or in connection with your use of the platform. Our total liability shall not exceed the amount paid by you, if any, for accessing our platform.

        9. INDEMNIFICATION
        You agree to indemnify and hold harmless D Store and its affiliates from any claims, damages, losses, or expenses arising out of your use of the platform or violation of these terms.

        10. TERMINATION
        We reserve the right to terminate or suspend your access to the platform at any time, with or without cause, and without prior notice.

        11. CHANGES TO TERMS
        We reserve the right to modify these terms at any time. Continued use of the platform constitutes acceptance of the updated terms. We will post changes on this page with an updated date.

        12. GOVERNING LAW
        These terms shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law provisions.

        13. CONTACT
        For questions about these Terms & Conditions, please contact us at support@dstore.example.com.`
            },
            cookies: {
                title: 'Cookie Policy',
                content: `Last Updated: June 2026

        D Store uses cookies and similar tracking technologies to enhance your experience, analyze usage, and improve our services.

        WHAT ARE COOKIES?
        Cookies are small text files placed on your device when you visit a website. They help us remember your preferences, understand how you interact with our platform, and deliver relevant content.

        TYPES OF COOKIES WE USE
        • Essential Cookies: Required for the basic functionality of our platform. These cannot be disabled as they enable core features like secure login and navigation.
        • Performance Cookies: Help us understand how visitors use our platform (e.g., which pages are most popular). We use this data to optimize user experience.
        • Functional Cookies: Remember your preferences and settings (e.g., language preference, theme) to provide a personalized experience.
        • Analytics Cookies: Collect anonymous data about usage patterns to help us improve our services. We use Google Analytics for this purpose.
        • Marketing Cookies: Used to deliver relevant advertisements and measure the effectiveness of our marketing campaigns.

        HOW WE USE COOKIES
        • To remember your login status and session information
        • To analyze traffic and user behavior patterns
        • To improve our platform's performance and usability
        • To provide personalized content and recommendations
        • To comply with legal requirements for consent

        MANAGING COOKIES
        You can control and manage cookies through your browser settings. Most browsers allow you to:
        • View and delete individual cookies
        • Block third-party cookies
        • Block all cookies
        • Delete all cookies when you close your browser

        Please note that blocking certain cookies may affect the functionality of our platform.

        THIRD-PARTY COOKIES
        We may use third-party services that set their own cookies, including:
        • Google Analytics: For usage analysis and performance tracking
        • Google AdSense: For displaying relevant advertisements (if applicable)
        • Social media platforms: For sharing and social login features

        We recommend reviewing the privacy policies of these third-party providers.

        CONSENT
        By using our platform, you consent to our use of cookies as described in this policy. You can withdraw your consent at any time by adjusting your browser settings.

        CHANGES TO THIS POLICY
        We may update this Cookie Policy from time to time. Any changes will be posted on this page with an updated date.

        CONTACT
        If you have questions about our use of cookies, please contact us at support@dstore.example.com.`
            },
            eula: {
                title: 'End User License Agreement (EULA)',
                content: `Last Updated: June 2026

        This End User License Agreement ("EULA") is a legal agreement between you and D Store for the use of software applications ("Apps") downloaded from our platform.

        1. LICENSE GRANT
        D Store grants you a personal, non-transferable, non-exclusive, revocable license to install and use the Apps for your personal or business purposes, subject to the terms of this EULA.

        2. RESTRICTIONS
        You agree not to:
        • Reverse engineer, decompile, or disassemble any App
        • Modify, adapt, or create derivative works from any App
        • Remove any proprietary notices or labels
        • Use the App for any unlawful purpose
        • Rent, lease, sublicense, or sell any App
        • Use the App in any way that could damage, disable, or impair the App or its services

        3. OWNERSHIP
        All Apps are the property of their respective developers. This EULA does not grant you any ownership rights in the Apps. All rights not expressly granted are reserved.

        4. UPDATES AND UPGRADES
        D Store may provide updates to Apps from time to time. These updates may be automatic or require manual installation. We recommend keeping Apps updated for security and performance.

        5. DATA COLLECTION
        Some Apps may collect usage data to improve functionality. Any data collected is subject to our Privacy Policy.

        6. TERMINATION
        This EULA is effective until terminated. Your rights under this EULA will terminate automatically if you fail to comply with any provision. Upon termination, you must cease all use of the Apps and delete all copies.

        7. DISCLAIMER OF WARRANTY
        Apps are provided "as is" without warranty of any kind. D Store does not warrant that the Apps will meet your requirements, be error-free, or operate without interruption.

        8. LIMITATION OF LIABILITY
        In no event shall D Store be liable for any damages (including but not limited to loss of data, loss of profits, or business interruption) arising out of the use or inability to use any App.

        9. GOVERNING LAW
        This EULA shall be governed by the laws of India.

        10. CONTACT
        For questions about this EULA, please contact us at support@dstore.example.com.`
            },
            disclaimer: {
                title: 'Disclaimer',
                content: `Last Updated: June 2026

        GENERAL DISCLAIMER
        The information provided on D Store is for general informational and entertainment purposes only. All information on the platform is provided in good faith, however we make no representation or warranty of any kind, express or implied, regarding the accuracy, adequacy, validity, reliability, availability, or completeness of any information.

        EXTERNAL LINKS DISCLAIMER
        Our platform may contain links to external websites that are not provided or maintained by us. We do not guarantee the accuracy, relevance, timeliness, or completeness of any information on these external websites. The inclusion of any link does not imply endorsement.

        PROFESSIONAL DISCLAIMER
        The information on D Store is not intended to be a substitute for professional advice. You should consult with appropriate professionals for advice tailored to your situation. We do not offer professional legal, financial, or medical advice.

        AFFILIATE DISCLAIMER
        D Store may contain affiliate links. We may earn a commission from qualifying purchases made through these links. This does not affect the price you pay and helps support our platform.

        TESTIMONIALS DISCLAIMER
        Testimonials on our platform are personal opinions and experiences of users. They are not representative of all users and do not guarantee similar results. Individual results may vary.

        LIMITATION OF LIABILITY
        In no event shall D Store, its affiliates, or its licensors be liable for any loss or damage arising out of or in connection with the use of our platform. This includes, without limitation, direct or indirect loss or damage, consequential loss, and loss of profits.

        CHANGES TO DISCLAIMER
        We reserve the right to update this disclaimer at any time. By using our platform, you agree to the terms of this disclaimer.

        CONTACT
        If you have any questions about this disclaimer, please contact us at support@dstore.example.com.`
            },
            contact: {
                title: 'Contact Information',
                content: `Contact Us

        Thank you for visiting D Store. We value your feedback and are here to help.

        BUSINESS INQUIRIES
        For business inquiries, partnerships, or advertising opportunities, please contact us at:
        • Email: business@dstore.example.com

        SUPPORT
        For technical support, account issues, or general questions:
        • Email: support@dstore.example.com
        • Response Time: 24-48 hours

        LEGAL & COMPLIANCE
        For legal matters, GDPR/CCPA requests, or copyright concerns:
        • Email: legal@dstore.example.com

        ADDRESS
        D Store
        123 Digital Avenue
        Tech City, India 110001

        SOCIAL MEDIA
        • Twitter: @dstore_official
        • Facebook: /dstore.official
        • Instagram: @dstore_app

        WORKING HOURS
        Monday - Friday: 9:00 AM - 6:00 PM (IST)
        Saturday - Sunday: Closed

        We aim to respond to all inquiries within 24-48 hours during business days.

        For privacy-related requests, please refer to our Privacy Policy for detailed information on how we handle your data.

        Thank you for choosing D Store. We appreciate your trust in us.`
            }
        };

        function openDocumentsModal() {
            $('documentsModal').classList.add('active');
            document.body.style.overflow = 'hidden';
            backToDocList();
        }

        function closeDocumentsModal() {
            $('documentsModal').classList.remove('active');
            document.body.style.overflow = '';
        }

        function handleDocModalClick(e) {
            if (e.target === $('documentsModal')) closeDocumentsModal();
        }

        function showDocContent(key) {
            const doc = docData[key];
            if (!doc) return;
            $('docListView').style.display = 'none';
            const viewer = $('docContentViewer');
            viewer.classList.add('active');
            $('docContentTitle').textContent = doc.title;
            $('docContentBody').textContent = doc.content;
        }

        function backToDocList() {
            $('docListView').style.display = 'block';
            const viewer = $('docContentViewer');
            viewer.classList.remove('active');
        }

        // ============================================================
        // NAVIGATION
        // ============================================================
        function showPage(name) {
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            const target = $(name + 'Page');
            if (target) target.classList.add('active');

            const showCats = (name === 'home' || name === 'apps');
            categoriesRow.style.display = showCats ? 'block' : 'none';

            document.querySelectorAll('.nav-tab').forEach(t => {
                t.classList.toggle('active', t.dataset.page === name);
            });

            const navMap = { home: 0, apps: 1, search: 2, notifications: 3, profile: 4 };
            document.querySelectorAll('.bnav-btn').forEach((b, i) => {
                b.classList.toggle('active', i === navMap[name]);
            });

            const bottomNav = document.querySelector('.bottom-nav');
            if (name === 'detail') {
                bottomNav.style.display = 'none';
            } else {
                bottomNav.style.display = (window.innerWidth <= 768) ? 'block' : 'none';
            }

            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (name === 'apps') renderAppsGrid();
            if (name === 'search') setTimeout(() => $('searchInput').focus(), 200);
            if (name === 'notifications') renderNotifications();
            closeMobileSearch();

            if (name === 'detail') {
                const stored = localStorage.getItem('downloadAppData');
                if (stored) {
                    try {
                        const app = JSON.parse(stored);
                        renderDetailPage(app);
                    } catch (e) {
                        detailLoadingState.style.display = 'none';
                        detailEmptyState.style.display = 'block';
                        detailContent.style.display = 'none';
                    }
                } else {
                    detailLoadingState.style.display = 'none';
                    detailEmptyState.style.display = 'block';
                    detailContent.style.display = 'none';
                }
            }
        }

        function setTab(el) {
            document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
            el.classList.add('active');
        }

        function setBNav(el) {
            document.querySelectorAll('.bnav-btn').forEach(b => b.classList.remove('active'));
            el.classList.add('active');
        }

        // ============================================================
        // SHIMMER
        // ============================================================
        function showShimmers() {
            const els = [trendingCarousel, featuredCarousel, newCarousel, appsGrid];
            els.forEach(el => {
                if (!el) return;
                const isGrid = el === appsGrid;
                const count = isGrid ? 12 : 8;
                let html = isGrid ? '<div class="app-grid">' : '<div class="shimmer-wrapper">';
                for (let i = 0; i < count; i++) {
                    if (isGrid) {
                        html += `
                            <div class="app-card">
                                <div class="shimmer-icon" style="width:100%;aspect-ratio:1/1;border-radius:20px;"></div>
                                <div class="shimmer-line" style="margin:6px auto 0;"></div>
                                <div class="shimmer-line short" style="margin:2px auto;"></div>
                            </div>`;
                    } else {
                        html += `
                            <div class="shimmer-card">
                                <div class="shimmer-icon"></div>
                                <div class="shimmer-line"></div>
                                <div class="shimmer-line short"></div>
                            </div>`;
                    }
                }
                html += isGrid ? '</div>' : '</div>';
                el.innerHTML = html;
            });
        }

        function hideShimmers() {
            document.querySelectorAll('.shimmer-wrapper, .shimmer-card, .shimmer-icon, .shimmer-line')
                .forEach(el => el.remove());
            document.querySelectorAll('.app-grid .shimmer-icon, .app-grid .shimmer-line')
                .forEach(el => el.closest('.app-card')?.remove());
        }

        // ============================================================
        // KEYBOARD SHORTCUTS
        // ============================================================
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeMobileSearch();
                closeDocumentsModal();
                const detailPage = $('detailPage');
                if (detailPage && detailPage.classList.contains('active')) {
                    goBackFromDetail();
                }
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                openMobileSearch();
            }
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth > 768) closeMobileSearch();
            const activePage = document.querySelector('.page.active');
            const isDetail = activePage && activePage.id === 'detailPage';
            const bottomNav = document.querySelector('.bottom-nav');
            if (isDetail) {
                bottomNav.style.display = 'none';
            } else {
                bottomNav.style.display = (window.innerWidth <= 768) ? 'block' : 'none';
            }
        });

        // ============================================================
        // INIT
        // ============================================================
        loadData();

        // Expose globals
        window.openAppDetail = openAppDetail;
        window.showPage = showPage;
        window.setTab = setTab;
        window.setBNav = setBNav;
        window.filterCategory = filterCategory;
        window.doSearch = doSearch;
        window.clearSearch = clearSearch;
        window.goToSlide = goToSlide;
        window.openMobileSearch = openMobileSearch;
        window.closeMobileSearch = closeMobileSearch;
        window.handleMobileSearch = handleMobileSearch;
        window.clearMobileSearch = clearMobileSearch;
        window.handleHeaderSearch = handleHeaderSearch;
        window.clearHeaderSearch = clearHeaderSearch;
        window.openDocumentsModal = openDocumentsModal;
        window.closeDocumentsModal = closeDocumentsModal;
        window.handleDocModalClick = handleDocModalClick;
        window.showDocContent = showDocContent;
        window.backToDocList = backToDocList;
        window.markAllRead = markAllRead;
        window.markNotifRead = markNotifRead;
        window.renderNotifications = renderNotifications;

        window.handleInstall = handleInstall;
        window.shareCurrentApp = shareCurrentApp;
        window.openRelatedApp = openRelatedApp;
        window.goBackFromDetail = goBackFromDetail;
        window.toggleAboutDetail = toggleAboutDetail;
        window.showToast = showToast;
        window.downloadOfficialApp = downloadOfficialApp;
    