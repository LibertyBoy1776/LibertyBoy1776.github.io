/* Shared online leaderboards for Bob's Arcade.
   Plain fetch against the public scores table. No external libraries.
   Names are stored in localStorage and rendered as text (never innerHTML). */
(function (global) {
  'use strict';

  var ENDPOINT = 'https://cywquqknnqvoxijjxbhg.supabase.co/rest/v1/scores';
  var API_KEY = 'sb_publishable_7mcZl8HWj7yleNin5WSPJQ_1e2At4_I';
  var NAME_KEY = 'arcade-lb-player';
  var TIMEOUT_MS = 8000;
  var UNAVAILABLE = 'Leaderboard unavailable';

  var GAMES = [
    { game: 'bot-bartender', name: 'Bot Bartender', href: 'bot-bartender.html' },
    { game: 'nebula-cantina', name: 'Nebula Cantina', href: 'nebula-cantina.html' },
    { game: 'bob-climbs', name: 'Bob Climbs', href: 'bob-climbs.html' },
    { game: 'bob-burrows', name: 'Bob Burrows', href: 'bob-burrows.html' },
    { game: 'skyherd', name: 'Skyherd', href: 'skyherd.html' },
    { game: 'clovercup', name: 'Clovercup', href: 'clovercup.html' },
    { game: 'neon-rebound', name: 'Neon Rebound', href: 'neon-rebound.html' },
    { game: 'starlance', name: 'Starlance', href: 'starlance.html' },
    { game: 'silent-sky', name: 'Silent Sky', href: 'silent-sky.html' },
    { game: 'acorn-run', name: 'Acorn Run', href: 'acorn-run.html' },
    { game: 'blue-water-ace', name: 'Blue Water Ace', href: 'blue-water-ace.html' },
    { game: 'whisker-wheels', name: 'Whisker Wheels', href: 'whisker-wheels.html' },
    { game: 'lumis-loop', name: "Lumi's Loop", href: 'lumis-loop.html' },
    { game: 'beat-drop', name: 'Beat Drop', href: 'beat-drop.html' },
    { game: 'christmas-beat-drop', name: 'Christmas Beat Drop', href: 'christmas-beat-drop.html' },
    { game: 'christmas-meowdoku', name: 'Christmas Meowdoku', href: 'christmas-meowdoku.html' },
    { game: 'bot-wreck-the-halls', name: 'Bot Wreck the Halls', href: 'bot-wreck-the-halls.html' },
    { game: 'christmas-puppy-puzzle', name: 'Christmas Puppy Puzzle', href: 'christmas-puppy-puzzle.html' },
    { game: 'nova-strike', name: 'Nova Strike', href: 'nova-strike.html' },
    { game: 'kestrel-run', name: 'Kestrel Run', href: 'kestrel-run.html' },
    { game: 'highway-needle', name: 'Highway Needle', href: 'highway-needle.html' },
    { game: 'good-dog', name: 'Good Dog', href: 'good-dog.html' },
    { game: 'sunny-court-hoops', name: 'Sunny Court Hoops', href: 'sunny-court-hoops.html' },
    { game: 'mission-one-level-1', name: 'Mission One — Level 1', href: 'mission-one-level-1.html' },
    { game: 'mission-one-level-2', name: 'Mission One — Level 2', href: 'mission-one-level-2.html' },
    { game: 'mission-one-level-3', name: 'Mission One — Level 3', href: 'mission-one-level-3.html' },
    { game: 'mission-one-level-4', name: 'Mission One — Level 4', href: 'mission-one-level-4.html' }
  ];

  var SONG_NAMES = {
    sunset: 'Sunset Cruise', neon: 'Neon Nights', overdrive: 'Overdrive',
    silent: 'Silent Night', manger: 'Away in a Manger', tree: 'O Christmas Tree',
    jingle: 'Jingle Bells', wenceslas: 'Good King Wenceslas', merry: 'We Wish You a Merry Christmas',
    deck: 'Deck the Halls', hark: 'Hark! The Herald Angels Sing', joy: 'Joy to the World', bells: 'Carol of the Bells'
  };
  var WW_TRACKS = ['Clover Meadow Loop', 'Coconut Cove', 'Dune Dash Canyon', 'Frostbite Pass', 'Hollow Hill Manor', 'Neon Nightway', 'Magma Mountain', 'Starlight Skyway'];
  var WW_CUPS = ['Acorn Cup', 'Comet Cup'];
  var WW_CLASS = ['Rookie', 'Pro', 'Legend'];
  var BAD = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'nigger', 'nigga', 'faggot', 'retard'];

  function storageGet(key) {
    try { return global.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { global.localStorage.setItem(key, value); } catch (e) {}
  }

  function codePoints(s) {
    return Array.from(String(s));
  }

  function cleanName(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
    var chars = codePoints(s);
    if (chars.length > 16) s = chars.slice(0, 16).join('').trim();
    return s;
  }

  function naughty(name) {
    var folded = String(name).toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/1!|1/g, 'i').replace(/0/g, 'o').replace(/\$/g, 's').replace(/[^a-z]/g, '');
    for (var i = 0; i < BAD.length; i++) if (folded.indexOf(BAD[i]) !== -1) return true;
    return false;
  }

  function normGame(game) {
    var s = String(game || '').trim();
    return /^[a-z0-9-]{1,40}$/.test(s) ? s : '';
  }

  function normLevel(level) {
    if (level == null) return '';
    var s = String(level).replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!s) return '';
    var chars = codePoints(s);
    if (chars.length > 40) s = chars.slice(0, 40).join('');
    return s;
  }

  function normScore(n) {
    n = Math.round(Number(n));
    if (!isFinite(n) || n <= 0) return 0;
    if (n > 100000000) return 100000000;
    return n;
  }

  function fmt(n) {
    try { return Number(n).toLocaleString('en-US'); } catch (e) { return String(n); }
  }

  function headers(extra) {
    var h = {
      apikey: API_KEY,
      Authorization: 'Bearer ' + API_KEY,
      Accept: 'application/json'
    };
    if (extra) {
      for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
    }
    return h;
  }

  function request(url, options) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () {
      try { if (ctrl) ctrl.abort(); } catch (e) {}
    }, TIMEOUT_MS);
    var opts = options || {};
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      return res;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function levelFilter(level) {
    return level ? 'eq.' + level : 'is.null';
  }

  function boardQuery(game, level, limit) {
    var q = new URLSearchParams();
    q.set('select', 'id,player,score,created_at,level');
    q.set('game', 'eq.' + game);
    if (level !== '*') q.set('level', levelFilter(level));
    q.set('order', 'score.desc,created_at.asc');
    q.set('limit', String(limit || 10));
    return ENDPOINT + '?' + q.toString();
  }

  function readJson(res) {
    return res.json().catch(function () { return null; });
  }

  function fetchRows(game, level, limit) {
    return request(boardQuery(game, level, limit), { method: 'GET', headers: headers() }).then(function (res) {
      if (!res.ok) throw new Error('board');
      return readJson(res).then(function (data) {
        return Array.isArray(data) ? data : [];
      });
    });
  }

  function insertScore(game, player, score, level) {
    var body = { game: game, player: player, score: score };
    if (level) body.level = level;
    return request(ENDPOINT, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error('post');
      return readJson(res).then(function (data) {
        if (Array.isArray(data)) return data[0] || null;
        return data || null;
      });
    });
  }

  function countBetter(game, level, score) {
    var q = new URLSearchParams();
    q.set('select', 'id');
    q.set('game', 'eq.' + game);
    q.set('level', levelFilter(level));
    q.set('score', 'gt.' + score);
    return request(ENDPOINT + '?' + q.toString(), {
      method: 'GET',
      headers: headers({ Prefer: 'count=exact', Range: '0-0' })
    }).then(function (res) {
      var cr = res.headers.get('content-range') || '';
      var m = /\/(\d+)\s*$/.exec(cr);
      if (!m) return null;
      return Number(m[1]) + 1;
    }).catch(function () { return null; });
  }

  function describeLevel(game, level) {
    if (!level) return '';
    if (game === 'silent-sky') return level === 'hard' ? 'Hard' : 'Normal';
    if (game === 'christmas-meowdoku') {
      return { cozy: 'Cozy 6×6', easy: 'Easy', medium: 'Medium', hard: 'Hard' }[level] || level;
    }
    if (game === 'clovercup') return level.replace(/p$/, '') + ' player' + (level === '1p' ? '' : 's');
    if (game === 'beat-drop' || game === 'christmas-beat-drop') return SONG_NAMES[level] || level;
    if (game === 'sunny-court-hoops') {
      return { shootout: '3-Point Shootout', 'pickup-easy': 'Pickup · Easy', 'pickup-normal': 'Pickup · Normal', 'pickup-pro': 'Pickup · Pro' }[level] || level;
    }
    if (game === 'whisker-wheels') {
      var m = /^(tt|race|gp)-(\d)-(\d)$/.exec(level);
      if (!m) return level;
      var kind = m[1] === 'tt' ? 'Time trial' : m[1] === 'gp' ? 'Cup' : 'Race';
      var cls = WW_CLASS[+m[2]] || ('Class ' + m[2]);
      var what = m[1] === 'gp' ? (WW_CUPS[+m[3]] || ('Cup ' + m[3])) : (WW_TRACKS[+m[3]] || ('Track ' + m[3]));
      return kind + ' · ' + cls + ' · ' + what;
    }
    return level;
  }

  function ensureCss() {
    if (document.getElementById('alb-styles')) return;
    var style = document.createElement('style');
    style.id = 'alb-styles';
    style.textContent = [
      '.alb{width:min(440px,calc(100vw - 32px));max-width:100%;margin:8px auto;text-align:left;color:#f7f4ea;background:rgba(10,12,22,.94);border:1px solid rgba(255,213,106,.55);border-radius:14px;padding:10px 12px 12px;font:14px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.28)}',
      '.alb *{box-sizing:border-box}',
      '.alb h3{margin:0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#ffd56a}',
      '.alb-note{margin:4px 0 0;font-size:12px;line-height:1.35;color:#d9d0ea}',
      '.alb-name{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}',
      '.alb-name label{display:flex;flex-wrap:wrap;gap:6px;align-items:center;color:#fff8e8;font-size:13px;font-weight:700}',
      '.alb input{-webkit-user-select:text !important;user-select:text !important;touch-action:manipulation;font:600 16px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;width:10.5rem;max-width:100%;min-height:44px;padding:6px 10px;border-radius:10px;border:2px solid #ffd56a;background:#141722;color:#fff8e8}',
      '.alb button{touch-action:manipulation;font:700 15px/1.1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;min-height:44px;padding:8px 14px;border-radius:999px;border:0;background:#ffd56a;color:#2a1c08;cursor:pointer}',
      '.alb button.alb-ghost{background:transparent;color:#ffd56a;border:1px solid rgba(255,213,106,.7)}',
      '.alb-status{margin:8px 0 0;min-height:1.2em;font-size:13px;color:#d7ffe4}',
      '.alb-status.bad{color:#ffd0d0}',
      '.alb-list{list-style:none;margin:6px 0 0;padding:0;max-height:min(280px,46vh);overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y}',
      '.alb-list li{display:grid;grid-template-columns:2rem minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.08)}',
      '.alb-list li span:nth-child(2){overflow-wrap:anywhere}',
      '.alb-me{color:#ffe08a;font-weight:800;background:rgba(255,209,92,.14);border-radius:6px}',
      '.alb-you{margin:8px 0 0;font-weight:800;color:#ffe08a}',
      '.alb-empty{margin:8px 0 0;color:#d9d0ea;font-size:13px}',
      '@media (max-height:500px){.alb{padding:6px 8px}.alb-list{max-height:28vh}.alb-note{display:block}}',
      '.alb-home{width:100%;display:grid;gap:8px}',
      '.alb-home a{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:12px 14px;border-radius:14px;text-decoration:none;color:#fff8ee;background:rgba(255,255,255,.06);border:1px solid rgba(255,248,238,.14)}',
      '.alb-home a strong{font-size:1rem}',
      '.alb-home .who{color:#d8c9ea;overflow-wrap:anywhere}',
      '.alb-home .pts{color:#ffd15c;font-weight:800;font-variant-numeric:tabular-nums}',
      '.alb-home .sub{grid-column:1/-1;margin:0;color:#d8c9ea;font-size:.85rem}',
      '@media (max-width:420px){.alb-home a{grid-template-columns:minmax(0,1fr) auto}.alb-home .who{grid-column:1/-1}}',
      '.alb-host{flex-direction:column !important;justify-content:flex-start !important;align-items:center !important}',
      '.alb-host::before,.alb-host::after{content:"";flex:1 1 0px;min-height:0;width:100%;pointer-events:none}',
      '.alb-host>*{flex:0 0 auto}',
      '.alb-host>.in,.alb-host>.inner,.alb-host>.panel{margin-top:0 !important;margin-bottom:0 !important}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function stopKeys(root) {
    ['keydown', 'keyup', 'keypress'].forEach(function (type) {
      root.addEventListener(type, function (e) { e.stopPropagation(); });
    });
  }

  function show(container, opts) {
    try {
      if (!container || !container.appendChild) return;
      opts = opts || {};
      ensureCss();
      var game = normGame(opts.game);
      var level = normLevel(opts.level);
      var score = normScore(opts.score);
      var note = opts.note ? String(opts.note) : '';
      container.textContent = '';
      var root = el('section', 'alb');
      root.setAttribute('aria-label', 'Online leaderboard');
      stopKeys(root);
      var heading = el('h3', '', 'Online top 10');
      root.appendChild(heading);
      var levelText = describeLevel(game, level);
      if (levelText) root.appendChild(el('p', 'alb-note', levelText));
      if (note) root.appendChild(el('p', 'alb-note', note));
      var nameRow = el('div', 'alb-name');
      root.appendChild(nameRow);
      var status = el('p', 'alb-status');
      status.setAttribute('role', 'status');
      root.appendChild(status);
      var list = el('ol', 'alb-list');
      list.setAttribute('aria-label', 'Top 10 scores');
      root.appendChild(list);
      var you = el('p', 'alb-you');
      root.appendChild(you);
      container.appendChild(root);

      if (!game) {
        status.className = 'alb-status bad';
        status.textContent = UNAVAILABLE;
        return;
      }

      var posted = false;
      var highlightId = null;
      var postedName = '';

      function setStatus(text, bad) {
        status.className = bad ? 'alb-status bad' : 'alb-status';
        status.textContent = text || '';
      }

      function rowIsMine(row) {
        return highlightId != null && row.id != null && String(row.id) === String(highlightId);
      }

      function renderBoard(rows) {
        you.textContent = '';
        list.textContent = '';
        if (!rows.length) {
          list.appendChild(el('p', 'alb-empty', 'No scores yet. Be the first!'));
          return -1;
        }
        if (highlightId == null && postedName) {
          var best = null;
          rows.forEach(function (row) {
            if (String(row.player) !== postedName || Number(row.score) !== score) return;
            if (!best || String(row.created_at || '') > String(best.created_at || '')) best = row;
          });
          if (best && best.id != null) highlightId = best.id;
        }
        var idx = -1;
        rows.forEach(function (row, i) {
          var mine = rowIsMine(row) || (highlightId == null && postedName && String(row.player) === postedName && Number(row.score) === score && idx < 0);
          if (mine && idx < 0) idx = i;
          var li = el('li', mine && idx === i ? 'alb-me' : '');
          if (mine && idx === i) li.setAttribute('aria-current', 'true');
          li.appendChild(el('span', '', String(i + 1)));
          li.appendChild(el('span', '', row.player == null ? '' : String(row.player)));
          li.appendChild(el('span', '', fmt(row.score)));
          list.appendChild(li);
        });
        if (idx >= 0) setStatus('You placed #' + (idx + 1) + '.', false);
        return idx;
      }

      function loadBoard() {
        setStatus(list.childNodes.length ? status.textContent : 'Loading leaderboard…', false);
        return fetchRows(game, level, 10).then(function (rows) {
          var idx = renderBoard(rows);
          if (idx >= 0) return rows;
          if (postedName && score > 0) {
          return countBetter(game, level, score).then(function (rank) {
            if (rank) {
              you.textContent = 'Your score ' + fmt(score) + ' · rank #' + rank;
              setStatus('You placed #' + rank + '.', false);
            } else {
              you.textContent = 'Your score ' + fmt(score) + ' is outside the top 10.';
            }
            return rows;
          });
          }
          setStatus(score > 0 ? 'Enter a name to post your score.' : '', false);
          return rows;
        }).catch(function () {
          list.textContent = '';
          you.textContent = '';
          setStatus(UNAVAILABLE, true);
          return null;
        });
      }

      function post(name) {
        if (posted || !(score > 0)) return Promise.resolve(false);
        posted = true;
        postedName = name;
        setStatus('Posting score…', false);
        return insertScore(game, name, score, level).then(function (row) {
          highlightId = row && row.id != null ? row.id : null;
          return true;
        }).catch(function () {
          posted = false;
          postedName = '';
          highlightId = null;
          return false;
        });
      }

      function afterPost(ok) {
        return loadBoard().then(function (rows) {
          if (rows == null) return;
          if (!ok && score > 0) setStatus('Could not post this score.', true);
        });
      }

      function saveName(raw, andPost) {
        var name = cleanName(raw);
        if (!name) {
          setStatus('Enter a name (up to 16 characters).', true);
          return;
        }
        if (naughty(name)) {
          setStatus('Please choose a different name.', true);
          return;
        }
        storageSet(NAME_KEY, name);
        paintName(name);
        if (andPost && score > 0 && !posted) {
          post(name).then(afterPost).catch(function () { setStatus(UNAVAILABLE, true); });
        } else if (posted) {
          setStatus('Name saved for your next game.', false);
        } else {
          setStatus('Name saved.', false);
        }
      }

      function paintName(name) {
        nameRow.textContent = '';
        if (name) {
          nameRow.appendChild(el('span', '', 'Playing as '));
          nameRow.appendChild(el('strong', '', name));
          var change = el('button', 'alb-ghost', 'Change');
          change.type = 'button';
          change.addEventListener('click', function () { paintEditor(name, false); });
          nameRow.appendChild(change);
        } else {
          paintEditor('', true);
        }
      }

      function paintEditor(value, isFirst) {
        nameRow.textContent = '';
        var label = el('label');
        label.appendChild(document.createTextNode('Your name'));
        var input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 16;
        input.autocomplete = 'nickname';
        input.autocapitalize = 'words';
        input.autocorrect = 'off';
        input.spellcheck = false;
        input.enterKeyHint = 'done';
        input.setAttribute('aria-label', 'Your name');
        input.value = value || '';
        label.appendChild(input);
        var btn = el('button', '', isFirst && score > 0 ? 'Post score' : 'Save');
        btn.type = 'button';
        function commit() { saveName(input.value, isFirst || !posted); }
        btn.addEventListener('click', commit);
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commit(); }
        });
        nameRow.appendChild(label);
        nameRow.appendChild(btn);
        if (isFirst) {
          setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
        }
      }

      var saved = cleanName(storageGet(NAME_KEY) || '');
      if (saved && naughty(saved)) saved = '';
      paintName(saved);

      if (score > 0 && saved) {
        post(saved).then(afterPost).catch(function () { setStatus(UNAVAILABLE, true); });
      } else {
        if (score > 0 && !saved) setStatus('Enter a name to post your score.', false);
        loadBoard().catch(function () { setStatus(UNAVAILABLE, true); });
      }
    } catch (e) {
      try {
        container.textContent = '';
        var note = document.createElement('p');
        note.textContent = UNAVAILABLE;
        container.appendChild(note);
      } catch (e2) {}
    }
  }

  function mountHome(container) {
    try {
      if (!container) return;
      ensureCss();
      container.textContent = '';
      var wrap = el('div', 'alb-home');
      wrap.setAttribute('aria-busy', 'true');
      container.appendChild(wrap);
      var pending = GAMES.length;
      GAMES.forEach(function (g) {
        var link = document.createElement('a');
        link.href = g.href;
        var title = el('strong', '', g.name);
        var who = el('span', 'who', 'Loading…');
        var pts = el('span', 'pts', '');
        link.appendChild(title);
        link.appendChild(who);
        link.appendChild(pts);
        wrap.appendChild(link);
        fetchRows(g.game, '*', 1).then(function (rows) {
          var top = rows[0];
          if (!top) {
            who.textContent = 'No scores yet';
            pts.textContent = '';
          } else {
            who.textContent = String(top.player || '');
            pts.textContent = fmt(top.score);
            var label = describeLevel(g.game, top.level || '');
            if (label) link.appendChild(el('span', 'sub', label));
          }
        }).catch(function () {
          who.textContent = UNAVAILABLE;
          pts.textContent = '';
        }).then(function () {
          pending--;
          if (pending <= 0) wrap.removeAttribute('aria-busy');
        });
      });
    } catch (e) {
      try { container.textContent = UNAVAILABLE; } catch (e2) {}
    }
  }

  global.ArcadeLB = {
    show: show,
    mountHome: mountHome,
    games: GAMES,
    getName: function () { return cleanName(storageGet(NAME_KEY) || ''); },
    setName: function (name) {
      var n = cleanName(name);
      if (!n || naughty(n)) return '';
      storageSet(NAME_KEY, n);
      return n;
    }
  };
})(window);
