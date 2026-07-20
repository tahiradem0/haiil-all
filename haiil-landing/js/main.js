/* ============================================
   haiil — Main JS (GSAP Animations)
   Light mode, no cursor, enhanced interactions
   ============================================ */

(function () {
    'use strict';

    gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

    // ---- LOADER ----
    const loader = document.getElementById('loader');
    const loaderProgress = document.querySelector('.loader-progress');
    const loaderProgressGlow = document.querySelector('.loader-progress-glow');
    const loaderCounter = document.querySelector('.loader-counter');
    const loaderStatus = document.querySelector('.loader-status');
    const counterObj = { value: 0 };

    // Status text cycling
    const statuses = ['Initializing', 'Loading assets', 'Preparing experience', 'Almost ready', 'Ready'];
    let statusIndex = 0;

    const loaderTL = gsap.timeline({ onComplete: initPageAnimations });

    loaderTL
        // 1. Logo icon swoops in
        .to('.loader-logo-icon', {
            opacity: 1,
            scale: 1,
            rotation: 0,
            duration: 0.8,
            ease: 'back.out(1.7)',
        })
        // 2. Letters stagger in
        .to('.loader-letter', {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.5,
            stagger: 0.08,
            ease: 'back.out(2)',
        }, '-=0.3')
        // 3. Show counter + status
        .to([loaderCounter, loaderStatus], {
            opacity: 1,
            duration: 0.3,
        }, '-=0.2')
        // 4. Show progress glow
        .to(loaderProgressGlow, { opacity: 1, duration: 0.2 })
        // 5. Progress bar fills + counter animates
        .to(loaderProgress, {
            width: '100%',
            duration: 1.6,
            ease: 'power2.inOut',
            onUpdate: function () {
                const progress = Math.round(this.progress() * 100);
                if (loaderCounter) loaderCounter.textContent = progress + '%';

                // Cycle status text
                const newIndex = Math.min(Math.floor(this.progress() * statuses.length), statuses.length - 1);
                if (newIndex !== statusIndex && loaderStatus) {
                    statusIndex = newIndex;
                    gsap.to(loaderStatus, {
                        opacity: 0,
                        y: -5,
                        duration: 0.15,
                        onComplete: () => {
                            loaderStatus.textContent = statuses[statusIndex];
                            gsap.to(loaderStatus, { opacity: 1, y: 0, duration: 0.15 });
                        }
                    });
                }
            }
        })
        // 6. Short pause at 100%
        .to({}, { duration: 0.25 })
        // 7. Everything scales up + fades
        .to('.loader-inner', {
            scale: 1.1,
            opacity: 0,
            duration: 0.5,
            ease: 'power3.in',
        })
        // 8. Loader sweeps away
        .to(loader, {
            clipPath: 'circle(0% at 50% 50%)',
            duration: 0.8,
            ease: 'power4.inOut',
        }, '-=0.3')
        .set(loader, { display: 'none' });

    // ---- NAVBAR ----
    const navbar = document.getElementById('navbar');

    ScrollTrigger.create({
        start: 'top -60',
        onUpdate: (self) => {
            if (self.scroll() > 60) navbar.classList.add('scrolled');
            else navbar.classList.remove('scrolled');
        },
    });

    // ---- MOBILE MENU ----
    const menuBtn = document.getElementById('menuBtn');
    const mobileMenu = document.getElementById('mobileMenu');

    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => {
            menuBtn.classList.toggle('active');
            mobileMenu.classList.toggle('active');
            document.body.style.overflow = mobileMenu.classList.contains('active') ? 'hidden' : '';
        });

        document.querySelectorAll('.mobile-link').forEach((link) => {
            link.addEventListener('click', () => {
                menuBtn.classList.remove('active');
                mobileMenu.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }

    // ---- SMOOTH SCROLL ----
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (e) => {
            e.preventDefault();
            const target = anchor.getAttribute('href');
            if (target === '#') return;
            const targetEl = document.querySelector(target);
            if (targetEl) {
                const y = targetEl.getBoundingClientRect().top + window.scrollY - 80;
                window.scrollTo({ top: y, behavior: 'smooth' });
            }
        });
    });

    // ---- PAGE ANIMATIONS ----
    function initPageAnimations() {
        // Hero
        const heroTL = gsap.timeline({ defaults: { ease: 'power4.out' } });

        heroTL
            .to('.hero-badge', { opacity: 1, y: 0, duration: 0.8, delay: 0.05 })
            .to('.title-word', { y: 0, duration: 1, stagger: 0.12, ease: 'power4.out' }, '-=0.4')
            .to('.hero-subtitle', { opacity: 1, y: 0, duration: 0.8 }, '-=0.5')
            .to('.hero-buttons', { opacity: 1, y: 0, duration: 0.8 }, '-=0.5')
            .to('.hero-scroll-indicator', { opacity: 1, duration: 0.6 }, '-=0.3');

        // ---- NAV LINKS ENTRANCE ----
        gsap.fromTo('.nav-link',
            { opacity: 0, y: -12 },
            { opacity: 1, y: 0, duration: 0.5, stagger: 0.07, ease: 'power3.out', delay: 0.2 }
        );
        gsap.fromTo('.nav-cta',
            { opacity: 0, scale: 0.9 },
            { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.7)', delay: 0.6 }
        );

        // ---- SCROLL REVEALS ----
        document.querySelectorAll('.reveal-up').forEach((el) => {
            gsap.to(el, {
                opacity: 1,
                y: 0,
                duration: 0.85,
                ease: 'power3.out',
                scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' },
            });
        });

        // ---- STAT COUNTERS ----
        document.querySelectorAll('.stat-number[data-count]').forEach((stat) => {
            const target = parseInt(stat.getAttribute('data-count'));
            const counter = { value: 0 };

            ScrollTrigger.create({
                trigger: stat,
                start: 'top 88%',
                once: true,
                onEnter: () => {
                    gsap.to(counter, {
                        value: target,
                        duration: 2,
                        ease: 'power2.out',
                        onUpdate: () => { stat.textContent = Math.round(counter.value); },
                    });
                },
            });
        });

        // ---- SERVICE CARDS STAGGER (with scale) ----
        gsap.fromTo('.service-card',
            { opacity: 0, y: 40, scale: 0.96 },
            {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.7,
                stagger: 0.09,
                ease: 'power3.out',
                scrollTrigger: { trigger: '.services-grid', start: 'top 82%', toggleActions: 'play none none none' },
            }
        );

        // ---- PROGRESS BARS (staggered) ----
        document.querySelectorAll('.bar-fill').forEach((bar, index) => {
            const targetWidth = bar.style.width;
            bar.style.width = '0%';

            ScrollTrigger.create({
                trigger: bar,
                start: 'top 92%',
                once: true,
                onEnter: () => {
                    gsap.to(bar, {
                        width: targetWidth,
                        duration: 1.4,
                        delay: index * 0.15,
                        ease: 'power3.out',
                    });
                },
            });
        });

        // ---- PARALLAX FLOATING BLOBS ----
        document.querySelectorAll('.gradient-blob').forEach((blob) => {
            gsap.to(blob, {
                y: () => Math.random() * 80 - 40,
                x: () => Math.random() * 40 - 20,
                scrollTrigger: {
                    trigger: blob.closest('.section, .services-grid'),
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 2,
                },
            });
        });

        // ---- METRIC COUNTER ----
        const metricValue = document.querySelector('.metric-value');
        if (metricValue) {
            const counter = { value: 0 };
            ScrollTrigger.create({
                trigger: metricValue,
                start: 'top 88%',
                once: true,
                onEnter: () => {
                    gsap.to(counter, {
                        value: 94.7,
                        duration: 2.5,
                        ease: 'power2.out',
                        onUpdate: () => {
                            metricValue.innerHTML = counter.value.toFixed(1) + '<span class="metric-unit">%</span>';
                        },
                    });
                },
            });
        }

        // ---- PRODUCT CARDS ----
        document.querySelectorAll('.product-card, .product-hero').forEach((card) => {
            gsap.to(card, {
                opacity: 1,
                y: 0,
                duration: 0.8,
                ease: 'power3.out',
                scrollTrigger: { trigger: card, start: 'top 85%', toggleActions: 'play none none none' },
            });
        });

        // Product image parallax removed for scroll performance

        // ---- ECOSYSTEM SCALE-IN ----
        const ecoDiagram = document.querySelector('.eco-diagram');
        if (ecoDiagram) {
            gsap.fromTo(ecoDiagram,
                { scale: 0.8, opacity: 0, y: 36 },
                {
                    scale: 1,
                    opacity: 1,
                    y: 0,
                    duration: 1.1,
                    ease: 'power3.out',
                    scrollTrigger: { trigger: ecoDiagram, start: 'top 85%', toggleActions: 'play none none none' },
                }
            );
        }

        // ---- TIMELINE ----
        document.querySelectorAll('.timeline-item').forEach((item, i) => {
            gsap.to(item, {
                opacity: 1,
                y: 0,
                duration: 0.75,
                delay: i * 0.12,
                ease: 'power3.out',
                scrollTrigger: { trigger: item, start: 'top 88%', toggleActions: 'play none none none' },
            });
        });

        // ---- CTA ----
        const ctaBlock = document.querySelector('.cta-block');
        if (ctaBlock) {
            gsap.to(ctaBlock, {
                opacity: 1,
                y: 0,
                duration: 1,
                ease: 'power3.out',
                scrollTrigger: { trigger: ctaBlock, start: 'top 82%', toggleActions: 'play none none none' },
            });
        }

        // ---- MAGNETIC BUTTONS ----
        document.querySelectorAll('.btn').forEach((btn) => {
            btn.addEventListener('mousemove', (e) => {
                const rect = btn.getBoundingClientRect();
                const x = e.clientX - rect.left - rect.width / 2;
                const y = e.clientY - rect.top - rect.height / 2;
                gsap.to(btn, { x: x * 0.15, y: y * 0.15, duration: 0.3, ease: 'power2.out' });
            });

            btn.addEventListener('mouseleave', () => {
                gsap.to(btn, { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.5)' });
            });
        });

        // ---- SERVICE CARD TILT + GLOW TRACKING ----
        document.querySelectorAll('.service-card').forEach((card) => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width - 0.5;
                const y = (e.clientY - rect.top) / rect.height - 0.5;

                // 3D tilt
                gsap.to(card, {
                    rotationY: x * 6,
                    rotationX: -y * 6,
                    duration: 0.4,
                    ease: 'power2.out',
                    transformPerspective: 900,
                });

                // CSS custom props for glow tracking
                const px = ((e.clientX - rect.left) / rect.width) * 100;
                const py = ((e.clientY - rect.top) / rect.height) * 100;
                card.style.setProperty('--mouse-x', px + '%');
                card.style.setProperty('--mouse-y', py + '%');
            });

            card.addEventListener('mouseleave', () => {
                gsap.to(card, { rotationY: 0, rotationX: 0, duration: 0.6, ease: 'elastic.out(1, 0.6)' });
            });
        });

        // ---- PRODUCT CARD SPOTLIGHT HOVER ----
        document.querySelectorAll('.product-card').forEach((card) => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                card.style.background = `radial-gradient(circle at ${x}% ${y}%, rgba(109,40,217,0.04) 0%, rgba(255,255,255,1) 60%)`;
            });

            card.addEventListener('mouseleave', () => {
                card.style.background = '';
            });
        });

        // Section title parallax removed for scroll performance

        // ---- NAV LINKS ACTIVE STATE ON SCROLL ----
        const sections = ['about', 'services', 'products', 'ecosystem', 'vision'];
        const navLinks = document.querySelectorAll('.nav-link');

        sections.forEach((id) => {
            const section = document.getElementById(id);
            if (!section) return;

            ScrollTrigger.create({
                trigger: section,
                start: 'top center',
                end: 'bottom center',
                onEnter: () => highlightNav(id),
                onEnterBack: () => highlightNav(id),
            });
        });

        function highlightNav(activeId) {
            navLinks.forEach((l) => {
                const href = l.getAttribute('href');
                if (href === '#' + activeId) {
                    l.style.color = '';
                    l.classList.add('active-nav');
                } else {
                    l.classList.remove('active-nav');
                }
            });
        }
    }
})();
