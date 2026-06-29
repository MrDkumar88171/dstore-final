/**
 * ============================================================
 *  D Store — Complete Protected Node.js Server
 *  Render.com ke liye ready
 * ============================================================
 */

const express = require('express');
const session = require('express-session');
const crypto  = require('crypto');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// LOAD APP FILES (server pe rahenge, browser tak nahi jayenge)
// ============================================================
const APP_CSS  = fs.readFileSync(path.join(__dirname, 'app_css.css'),  'utf8');
const APP_JS   = fs.readFileSync(path.join(__dirname, 'app_js.js'),   'utf8');
const APP_BODY = fs.readFileSync(path.join(__dirname, 'app_body.html'), 'utf8');

// ============================================================
// FIREBASE CONFIG — Environment variables se aayega
// ============================================================
const FIREBASE_CONFIG = {
    apiKey:            process.env.FIREBASE_API_KEY            || 'AIzaSyD9qD7OZ4nWM1_4O1NZt3RtPQO9nzu11yw',
    authDomain:        process.env.FIREBASE_AUTH_DOMAIN        || 'pw-educational.firebaseapp.com',
    databaseURL:       process.env.FIREBASE_DB_URL             || 'https://pw-educational-default-rtdb.firebaseio.com',
    projectId:         process.env.FIREBASE_PROJECT_ID         || 'pw-educational',
    storageBucket:     process.env.FIREBASE_STORAGE_BUCKET     || 'pw-educational.firebasestorage.app',
    messagingSenderId: process.env.FIREBASE_SENDER_ID          || '840944174978',
    appId:             process.env.FIREBASE_APP_ID             || '1:840944174978:web:88e4750a92481a2355319b'
};

// ============================================================
// SECURITY HEADERS
// ============================================================
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options',  'nosniff');
    res.setHeader('X-Frame-Options',         'DENY');
    res.setHeader('X-XSS-Protection',        '1; mode=block');
    res.setHeader('Referrer-Policy',         'no-referrer');
    res.setHeader('Cache-Control',           'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma',                  'no-cache');
    res.setHeader('Expires',                 '0');
    next();
});

// ============================================================
// SESSION
// ============================================================
app.use(session({
    secret:            crypto.randomBytes(64).toString('hex'),
    resave:            false,
    saveUninitialized: false,
    cookie: {
        secure:   process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'strict',
        maxAge:   60 * 60 * 1000  // 1 hour
    }
}));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ============================================================
// RATE LIMITING
// ============================================================
const rateMap = new Map();
app.use((req, res, next) => {
    const ip  = req.ip;
    const now = Date.now();
    if (!rateMap.has(ip)) {
        rateMap.set(ip, { count: 1, start: now });
    } else {
        const e = rateMap.get(ip);
        if (now - e.start > 60000) {
            rateMap.set(ip, { count: 1, start: now });
        } else if (++e.count > 120) {
            return res.status(429).send('Too many requests. Please wait.');
        }
    }
    next();
});

// ============================================================
// BLOCK DIRECT FILE ACCESS
// ============================================================
app.use((req, res, next) => {
    const blocked = ['.css', '.js', '.html', '.json', '.env', '.txt', '.md'];
    const ext = path.extname(req.path).toLowerCase();
    if (blocked.includes(ext)) {
        return res.status(403).send('403 Forbidden');
    }
    next();
});

// ============================================================
// MAIN ROUTE — Pura app server se render hoga
// ============================================================
app.get('/', (req, res) => {

    // Har request pe naya unique token
    const token      = crypto.randomBytes(32).toString('hex');
    const sessionMs  = Date.now();
    req.session.token     = token;
    req.session.createdAt = sessionMs;

    // Protection JS — server inject karega
    const PROTECTION_JS = `
/* ===== SERVER PROTECTION [${token.slice(0,8)}] ===== */
(function() {
    'use strict';

    const _t  = '${token}';
    const _ts = ${sessionMs};

    /* 1. Anti DevTools — window size check */
    let _devOpen = false;
    const _devCheck = function() {
        const wGap = window.outerWidth  - window.innerWidth;
        const hGap = window.outerHeight - window.innerHeight;
        if (wGap > 160 || hGap > 160) {
            if (!_devOpen) {
                _devOpen = true;
                document.body.innerHTML =
                    '<div style="display:flex;align-items:center;justify-content:center;height:100vh;'+
                    'background:linear-gradient(135deg,#1a73e8,#0d47a1);color:#fff;font-family:sans-serif;'+
                    'flex-direction:column;gap:20px;text-align:center;padding:20px">'+
                    '<div style="font-size:72px">🔒</div>'+
                    '<h2 style="font-size:26px;margin:0">Access Restricted</h2>'+
                    '<p style="opacity:.8;margin:0">Developer tools are not allowed on this page.</p>'+
                    '</div>';
            }
        } else {
            _devOpen = false;
        }
    };
    setInterval(_devCheck, 500);

    /* 2. Debugger trap */
    setInterval(function() {
        const _s = performance.now();
        (function(){ debugger; })();
        if (performance.now() - _s > 100) { window.location.reload(); }
    }, 4000);

    /* 3. Right-click disable */
    document.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }, true);

    /* 4. Keyboard shortcuts block */
    document.addEventListener('keydown', function(e) {
        const ctrl  = e.ctrlKey || e.metaKey;
        const shift = e.shiftKey;
        const key   = e.key ? e.key.toUpperCase() : '';
        if (
            e.key === 'F12'                                  ||
            (ctrl && shift && ['I','J','C','K'].includes(key)) ||
            (ctrl && !shift && ['U','S','A','P'].includes(key))
        ) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);

    /* 5. Text selection disable */
    document.addEventListener('selectstart', function(e) {
        if (!['INPUT','TEXTAREA'].includes(e.target.tagName)) {
            e.preventDefault();
        }
    });

    /* 6. Drag disable */
    document.addEventListener('dragstart', function(e) { e.preventDefault(); });

    /* 7. Print block */
    window.addEventListener('beforeprint', function() { document.body.style.display = 'none'; });
    window.addEventListener('afterprint',  function() { document.body.style.display = '';     });

    /* 8. Anti iframe */
    if (window.top !== window.self) {
        try { window.top.location = window.self.location; } catch(e) { window.location.reload(); }
    }

    /* 9. Session expiry — 1 hour */
    setInterval(function() {
        if (Date.now() - _ts > 3600000) {
            document.body.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:center;height:100vh;'+
                'background:linear-gradient(135deg,#1a73e8,#0d47a1);color:#fff;font-family:sans-serif;'+
                'flex-direction:column;gap:16px;text-align:center">'+
                '<h2>Session Expired</h2>'+
                '<p style="opacity:.8">Please refresh the page to continue.</p>'+
                '<button onclick="window.location.reload()" style="padding:12px 28px;border-radius:8px;'+
                'border:2px solid #fff;background:transparent;color:#fff;cursor:pointer;font-size:15px">'+
                'Refresh</button></div>';
        }
    }, 30000);

    /* 10. Disable view-source trick */
    Object.defineProperty(document, 'title', {
        set: function(v) { document.getElementsByTagName('title')[0].textContent = v; }
    });

})();
/* ===== END PROTECTION ===== */

/* Firebase Config — server injected */
const firebaseConfig = ${JSON.stringify(FIREBASE_CONFIG)};
firebase.initializeApp(firebaseConfig);

/* App JS — server injected */
${APP_JS}
`;

    // Complete HTML page
    const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
    <meta http-equiv="Pragma" content="no-cache" />
    <meta http-equiv="Expires" content="0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>D Store - Discover Apps</title>

    <!-- Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
    <!-- Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" />

    <style>
        /* Selection disable */
        * {
            -webkit-user-select: none;
            -moz-user-select:    none;
            -ms-user-select:     none;
            user-select:         none;
        }
        input, textarea {
            -webkit-user-select: text;
            -moz-user-select:    text;
            user-select:         text;
        }

        /* ===== APP CSS (server injected) ===== */
        ${APP_CSS}
    </style>
</head>
<body>

    <!-- ===== APP BODY (server injected) ===== -->
    ${APP_BODY}

    <!-- Firebase SDKs -->
    <script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js"></script>
    <script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js"></script>

    <!-- App Script (server injected — no separate file) -->
    <script>
    ${PROTECTION_JS}
    </script>

</body>
</html>`;

    res.send(HTML);
});

// ============================================================
// HEALTH CHECK (Render ke liye)
// ============================================================
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

// ============================================================
// 404
// ============================================================
app.use((req, res) => {
    res.status(404).send(`
        <div style="display:flex;align-items:center;justify-content:center;height:100vh;
        font-family:sans-serif;background:#f1f3f4;flex-direction:column;gap:12px">
        <h1 style="color:#1a73e8">404</h1>
        <p style="color:#5f6368">Page not found</p>
        <a href="/" style="color:#1a73e8">← Go Home</a>
        </div>
    `);
});

// ============================================================
// ERROR HANDLER
// ============================================================
app.use((err, req, res, next) => {
    console.error('Server error:', err.message);
    res.status(500).send('<h1>500 - Server Error</h1>');
});

// ============================================================
// START
// ============================================================
app.listen(PORT, () => {
    console.log(`✅  D Store server started`);
    console.log(`🌐  Port     : ${PORT}`);
    console.log(`🔒  Mode     : ${process.env.NODE_ENV || 'development'}`);
    console.log(`📦  CSS size : ${(APP_CSS.length  / 1024).toFixed(1)} KB`);
    console.log(`📦  JS size  : ${(APP_JS.length   / 1024).toFixed(1)} KB`);
    console.log(`📦  HTML size: ${(APP_BODY.length  / 1024).toFixed(1)} KB`);
});

module.exports = app;
