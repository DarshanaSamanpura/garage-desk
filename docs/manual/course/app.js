/* Garage Desk course: a guided path over window.COURSE (lessons.js).
 *
 * The learner reads one step, presses Continue, and answers that step's questions one at a
 * time. A wrong answer explains itself and they try again; once every question is right the
 * step is complete and the next one unlocks. The sidebar tracks progress: completed steps can
 * be revisited, steps not reached yet are locked.
 *
 * Routes: #/ (about the course), #/l1/s2 (a step's reading), #/l1/s2/check (its questions).
 * Progress: when the page is served by the course server (server/course_server.py), each learner
 * signs in by name and email and their progress is kept there, so they can stop and continue in any
 * browser. localStorage under KEY is a cache, and the only store when there is no server (e.g. the
 * manual's plain :8090). Completed steps only grow; a step done anywhere stays done. Every storage
 * access is guarded, so the course still works when storage is unavailable.
 * Practice company: with the course server, each learner can create (and reset) a company of their
 * own in the practice copy. Once they have one, every practice address in a step
 * (kumari@nissan.example) is shown as theirs (kumari.<tail>@nissan.example). Without the server or a
 * company, the course shows the shared company's addresses. */
(function () {
  "use strict";
  var KEY = "gd-course-v2";
  var C = window.COURSE;
  var view = document.getElementById("view");
  var rail = document.getElementById("rail");
  var storageOk = true;
  var PRACTICE_URL = "http://localhost:5182";
  var MAILBOX_URL = "http://localhost:8025";   /* both replaced by the course server's, when it says (a deployment) */
  var PRACTICE_PASSWORD = "GarageDesk#2026"; /* the practice copy's shared password, as in the manual */
  var WHO_KEY = "gd-course-who";
  var API = "/api/course";

  /* The course is written with the local addresses; a deployed course server names its own, and
     every link and label in what the page shows is swapped for them. */
  function localAddresses(html) {
    function host(u) { return u.replace(/^https?:\/\//, "").replace(/\/$/, ""); }
    return html.split("http://localhost:5182").join(PRACTICE_URL)
      .split("http://localhost:8025").join(MAILBOX_URL)
      .split("localhost:5182").join(host(PRACTICE_URL))
      .split("localhost:8025").join(host(MAILBOX_URL));
  }
  var server = false;      /* the course server answered */
  var who = null;          /* { name, email } once signed in (server mode) */
  var syncPending = false; /* the last save didn't reach the server */
  var canExport = false;   /* the server says this learner may download everyone's progress */
  var practice = null;     /* this learner's practice company, from the server: { state, tail, company, ... } */
  var week = null, weekTimer = null; /* their simulated week (Decision 103): { state, tail, company, played, ... } */
  var weekMode = false;    /* the step on screen is about the week: its addresses are the week company's */
  var practiceTimer = null;

  var ICON_DONE = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_LOCK = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="7" rx="1.5" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  var ICON_HERE = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor"/></svg>';

  /* ---------- progress ---------- */
  function blank() { return { done: {}, started: false }; }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      var p = raw ? JSON.parse(raw) : blank();
      p.done = p.done || {};
      return p;
    } catch (e) { storageOk = false; return blank(); }
  }
  var progress = load();
  function saveLocal() {
    try { window.localStorage.setItem(KEY, JSON.stringify(progress)); }
    catch (e) { storageOk = false; }
  }
  function save() {
    saveLocal();
    push();
  }

  /* ---------- the course server ---------- */
  function api(method, path, body) {
    var opts = { method: method, headers: { "Accept": "application/json" }, cache: "no-store" };
    if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    return fetch(API + path, opts).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function union(a, b) {
    var out = {};
    [a || {}, b || {}].forEach(function (d) { for (var x in d) if (d[x] === true) out[x] = true; });
    return out;
  }
  function push() {
    if (!server || !who) return;
    api("PUT", "/progress", { email: who.email, name: who.name, done: progress.done, started: !!progress.started })
      .then(function (r) {
        var was = syncPending;
        syncPending = false;
        progress.done = union(progress.done, r.done); progress.started = progress.started || r.started;
        saveLocal();
        if (was) renderRailOnly();
      })
      .catch(function () { if (!syncPending) { syncPending = true; renderRailOnly(); } });
  }
  function loadWho() {
    try { var w = JSON.parse(window.localStorage.getItem(WHO_KEY) || "null"); return w && w.email ? w : null; }
    catch (e) { return null; }
  }
  function saveWho(w) {
    try { if (w) window.localStorage.setItem(WHO_KEY, JSON.stringify(w)); else window.localStorage.removeItem(WHO_KEY); }
    catch (e) { storageOk = false; }
  }
  /* Fetch this learner's progress, fold in anything this browser did offline, and save both ways. */
  function pull() {
    return api("GET", "/progress?email=" + encodeURIComponent(who.email)).then(function (r) {
      var merged = union(progress.done, r.done);
      var extra = Object.keys(merged).length > Object.keys(r.done || {}).length;
      canExport = r.can_export === true;
      progress = { done: merged, started: !!(progress.started || r.started) };
      saveLocal();
      if (extra || !r.updated_at) push();
    });
  }
  function signIn(name, email) {
    who = { name: name, email: email.trim().toLowerCase() };
    saveWho(who);
    return pull().then(loadPractice);
  }

  /* ---------- the learner's practice company ---------- */
  function busy(pr) { return pr && (pr.state === "queued" || pr.state === "creating"); }
  function loadPractice() {
    if (!server || !who) return Promise.resolve();
    /* "Still here": the course server stops a company's agents after 30 minutes without it, and
       wakes them on the next one (Decision 101). The answer is the company, as GET /practice. */
    return api("POST", "/practice/seen", { email: who.email }).then(setPractice, function () {});
  }
  function setPractice(pr) {
    var before = practice ? practice.state + "|" + practice.tail : "";
    practice = pr;
    clearTimeout(practiceTimer);
    if (busy(pr)) practiceTimer = setTimeout(loadPractice, 4000);
    if (before !== pr.state + "|" + pr.tail) {
      /* The addresses on the page change when a company becomes ready: redraw it all. */
      if (before && pr.state === "ready") route(); else renderRailOnly();
    }
  }
  function makePractice(fresh) {
    api("POST", "/practice", { email: who.email, fresh: fresh }).then(setPractice, function () {
      window.alert("The course server didn't start it. Try again in a moment.");
    });
  }
  /* The learner's own address for a practice address: kumari@nissan.example -> kumari.ravi@nissan.example. */
  function own(text) {
    var t = weekMode ? (week && week.tail) : (practice && practice.tail);
    if (!t) return text;
    return String(text).replace(/(^|[^\w.@-])([a-z]+)@nissan\.example/g, function (_, pre, name) {
      return pre + name + "." + t + "@nissan.example";
    });
  }
  function practicePanel() {
    var pr = practice || { state: "none" };
    var h = '<div class="practice"><p class="rail-title">Your practice company</p>';
    if (busy(pr)) {
      h += "<p>" + (pr.state === "queued" && pr.ahead ? "Waiting: " + pr.ahead + (pr.ahead === 1 ? " company" : " companies") + " ahead of yours." :
        "Making it now. This takes a minute or two; you can keep reading.") + "</p>";
    } else if (pr.state === "ready" && pr.tail) {
      h += "<p><b>" + esc(pr.company) + "</b>. Your sign-ins end in <code>." + esc(pr.tail) + "@nissan.example</code>; the steps show them.</p>" +
        '<button type="button" class="linkish" id="pr-reset">Start a new company</button>';
    } else if (pr.state === "failed") {
      h += '<p class="sync">It could not be made: ' + esc(pr.error || "unknown error") + "</p>" +
        '<button type="button" class="button quiet" id="pr-make">Try again</button>';
    } else {
      h += "<p>A garage company of your own in the practice copy, so your work doesn't mix with anyone else's. Until you have one, the steps show the shared company's sign-ins.</p>" +
        '<button type="button" class="button quiet" id="pr-make">Create my company</button>';
    }
    return h + "</div>";
  }
  function wirePracticePanel() {
    var mk = document.getElementById("pr-make");
    if (mk) mk.addEventListener("click", function () { mk.disabled = true; makePractice(false); });
    var rs = document.getElementById("pr-reset");
    if (rs) rs.addEventListener("click", function () {
      if (!window.confirm("Start a new practice company? You get a fresh one, as at Lesson 1, with new sign-ins. " +
        "Your current one is left as it is, and you stop using it. Your course progress doesn't change.")) return;
      rs.disabled = true; makePractice(true);
    });
  }

  /* ---------- the learner's simulated week (Decision 103) ---------- */
  function loadWeek() {
    if (!server || !who) return Promise.resolve();
    return api("GET", "/week?email=" + encodeURIComponent(who.email)).then(setWeek, function () {});
  }
  function setWeek(w) {
    var before = week ? week.state + "|" + week.tail : "";
    week = w;
    clearTimeout(weekTimer);
    if (busy(w)) weekTimer = setTimeout(loadWeek, 5000);
    if (before && before !== w.state + "|" + w.tail && weekMode) route();
  }
  function weekPanel() {
    if (!server) return '<div class="note stop"><b>The course server is needed</b>A simulated week is made by the course server. Open the course from it to run one.</div>';
    var w = week || { state: "none" };
    var h = '<section class="box try week"><h3>Your simulated week</h3>';
    if (busy(w)) {
      h += "<p>" + (w.state === "queued" && w.ahead ? "Waiting: " + w.ahead + (w.ahead === 1 ? " company" : " companies") + " ahead of yours." :
        "Making your week company and playing the week. This takes about ten minutes; you can keep reading and come back.") + "</p>";
    } else if (w.state === "ready" && w.tail) {
      h += "<p><b>" + esc(w.company) + "</b> is ready, and its week has been played. Its sign-ins end in <code>." + esc(w.tail) +
        "@nissan.example</code>; the steps of this lesson show them. Your practice company is untouched.</p>" +
        '<button type="button" class="linkish" id="wk-new">Start a new week</button>';
    } else if (w.state === "failed") {
      h += '<p class="sync">It could not be made: ' + esc(w.error || "unknown error") + "</p>" +
        (w.played ? "<p>Your last week is still there to look at.</p>" : "") +
        '<button type="button" class="button quiet" id="wk-run">Try again</button>';
    } else {
      h += "<p>A company of its own, beside your practice company, where Garage Desk plays a whole week: cars booked in, parts running short, customers replying, bills, overdue invoices. You then look at what happened, as each person.</p>" +
        '<button type="button" class="button primary" id="wk-run">Run a simulated week</button>';
    }
    return h + "</section>";
  }
  var KIND_WORDS = { gap: "Missing", limit: "Beyond its limit", outside: "A person confirms", question: "Question",
    rule: "Without asking: rule", preapproved: "Without asking" };
  function weekSummary(sum) {
    var days = [], byDay = {};
    sum.events.forEach(function (e) {
      if (!byDay[e.day]) { byDay[e.day] = []; days.push(e.day); }
      byDay[e.day].push(e);
    });
    var h = "";
    days.forEach(function (d) {
      h += "<h3>" + esc(d) + "</h3><ul class=\"week-day\">" + byDay[d].map(function (e) {
        var badge = e.kind ? ' <span class="tag">' + esc(KIND_WORDS[e.kind] || e.kind) + "</span>" : "";
        var waits = e.waits_on ? ' <span class="small">· waits on ' + esc(e.waits_on) + "</span>" : "";
        var link = e.item_id ? ' <a href="' + PRACTICE_URL + "/inbox/" + encodeURIComponent(e.item_id) +
          '" target="_blank" rel="noopener">open ↗</a>' : "";
        return "<li><b>" + esc(e.who) + "</b> " + esc(e.what) + badge + waits + link + "</li>";
      }).join("") + "</ul>";
    });
    if (sum.moved_up) {
      h += '<div class="note ' + (sum.moved_up.moved ? "ok" : "") + '"><b>The request that moves up</b>' +
        (sum.moved_up.moved ? "Nobody decided Receivables' reminder for COL-00003 within its hour, so Garage Desk moved it to the CEO, marked overdue. Sign in as the CEO and find it in the inbox."
          : "Receivables' reminder for COL-00003 waits on the Finance Officer for an hour after the week was played; then Garage Desk moves it up to the CEO. Come back to this step later to see it moved.") + "</div>";
    }
    if (sum.waiting && sum.waiting.length) {
      h += "<h3>Still waiting on people now</h3><ul>" + sum.waiting.map(function (x) {
        return "<li>" + esc(x.title) + ": " + x.open + " open" + (x.overdue ? ", " + x.overdue + " overdue" : "") + "</li>";
      }).join("") + "</ul>";
    }
    if (sum.live_error) h += '<p class="small">Garage Desk did not answer just now, so only what happened during the week shows.</p>';
    return h;
  }
  function wireWeek(s) {
    var run = document.getElementById("wk-run");
    if (run) run.addEventListener("click", function () {
      run.disabled = true;
      api("POST", "/week", { email: who.email }).then(setWeek, function () {
        run.disabled = false; window.alert("The course server didn't start it. Try again in a moment.");
      }).then(function () { if (weekMode) route(); });
    });
    var again = document.getElementById("wk-new");
    if (again) again.addEventListener("click", function () {
      if (!window.confirm("Start a new week? A fresh week company is made and the week is played again, with new sign-ins. " +
        "Your current week company is left as it is. Your course progress doesn't change.")) return;
      again.disabled = true;
      api("POST", "/week", { email: who.email }).then(setWeek).then(function () { route(); });
    });
    var box = document.getElementById("week-summary");
    if (box && s.week === "summary") {
      if (!week || !week.played) { box.innerHTML = "<p>Run your simulated week first (the first step of this lesson).</p>"; return; }
      api("GET", "/week/summary?email=" + encodeURIComponent(who.email)).then(function (sum) {
        box.innerHTML = weekSummary(sum);
      }, function () { box.innerHTML = '<p class="sync">The summary could not be read just now. Try again in a moment.</p>'; });
    }
  }

  /* Every written step, in course order. */
  var path = [];
  C.lessons.forEach(function (l) {
    if (l.ready && l.steps) l.steps.forEach(function (s, i) { path.push({ l: l, s: s, i: i }); });
  });
  function k(l, s) { return l.id + "/" + s.id; }
  function isDone(l, s) { return progress.done[k(l, s)] === true; }
  /* The first step not yet complete: where the learner is. null once everything is done. */
  function current() {
    for (var i = 0; i < path.length; i++) if (!isDone(path[i].l, path[i].s)) return path[i];
    return null;
  }
  function find(lid, sid) {
    for (var i = 0; i < path.length; i++) if (path[i].l.id === lid && path[i].s.id === sid) return path[i];
    return null;
  }
  function unlocked(p) {
    var c = current();
    return isDone(p.l, p.s) || (c && c.l === p.l && c.s === p.s);
  }
  function nextAfter(p) {
    var i = path.indexOf(p);
    return i >= 0 && i < path.length - 1 ? path[i + 1] : null;
  }
  function href(p, check) { return "#/" + p.l.id + "/" + p.s.id + (check ? "/check" : ""); }

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- sidebar: a progress tracker ---------- */
  var railOpen = false;
  function renderRail(here) {
    lastHere = here;
    var doneCount = path.filter(function (p) { return isDone(p.l, p.s); }).length;
    var pct = path.length ? Math.round(100 * doneCount / path.length) : 0;
    var cur = current();
    var h = '<button type="button" class="rail-toggle" aria-expanded="' + railOpen + '" aria-controls="rail-body">' +
      "Contents · " + doneCount + " of " + path.length + " steps</button>";
    h += '<div id="rail-body" class="rail-body' + (railOpen ? " open" : "") + '">';
    h += '<p class="rail-title">Your progress</p>' +
      '<div class="bar" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="' + path.length +
      '" aria-valuenow="' + doneCount + '"><span style="width:' + pct + '%"></span></div>' +
      '<p class="ptext">' + doneCount + " of " + path.length + " steps complete</p>";
    if (server && who) {
      h += '<p class="whoami">' + esc(who.name || who.email) + ' · <button type="button" class="linkish" id="switch">Not you?</button></p>';
      if (syncPending) h += '<p class="sync">Saved in this browser only. It will reach the course server when it is back.</p>';
      h += practicePanel();
    } else if (!server) {
      h += '<p class="sync">Progress is kept in this browser only. Open the course from the course server to save it for any browser.</p>';
    }

    var stage = null;
    h += '<div class="track">';
    C.lessons.forEach(function (l) {
      if (l.stage !== stage) {
        stage = l.stage;
        h += '<p class="stage">' + esc("Stage " + l.stage + " · " + C.stages[l.stage]) + "</p>";
      }
      var steps = l.ready && l.steps ? l.steps : [];
      var lessonDone = steps.length && steps.every(function (s) { return isDone(l, s); });
      var lessonReached = steps.some(function (s) { return unlocked(find(l.id, s.id)); });
      var state = lessonDone ? "done" : lessonReached ? "here" : "locked";
      h += '<div class="lesson-t ' + state + '"' + (state === "locked" ? ' aria-disabled="true"' : "") + ">" +
        (state === "done" ? ICON_DONE : state === "locked" ? ICON_LOCK : ICON_HERE) +
        '<span><span class="ln">Lesson ' + l.number + "</span> " + esc(l.title) +
        (l.ready ? "" : ' <span class="soon">coming soon</span>') +
        (state === "locked" ? '<span class="sr"> (locked)</span>' : state === "done" ? '<span class="sr"> (complete)</span>' : "") +
        "</span></div>";
      if (steps.length) {
        h += '<ol class="steps-t">';
        steps.forEach(function (s, i) {
          var p = find(l.id, s.id);
          var isHere = here && here.l === l && here.s === s;
          var label = (i + 1) + ". " + esc(s.title);
          if (isDone(l, s)) {
            h += '<li><a class="st done" href="' + href(p) + '"' + (isHere ? ' aria-current="step"' : "") + ">" +
              ICON_DONE + "<span>" + label + '<span class="sr"> (complete)</span></span></a></li>';
          } else if (cur && cur.l === l && cur.s === s) {
            h += '<li><a class="st now" href="' + href(p) + '"' + (isHere ? ' aria-current="step"' : "") + ">" +
              ICON_HERE + "<span>" + label + '<span class="sr"> (current step)</span></span></a></li>';
          } else {
            h += '<li><span class="st locked" aria-disabled="true">' + ICON_LOCK + "<span>" + label +
              '<span class="sr"> (locked)</span></span></span></li>';
          }
        });
        h += "</ol>";
      }
    });
    h += "</div>";
    h += '<div class="rail-foot">' +
      '<a href="#/">About this course</a>' +
      (server && who && canExport ? '<a href="#/team">Team progress</a>' : "") +
      (server && who && canExport ? '<button type="button" class="linkish" id="export">Download progress (CSV)</button>' : "") +
      '<a href="../index.html" target="_blank" rel="noopener">The manual ↗</a>' +
      '<a href="http://localhost:5182" target="_blank" rel="noopener">The practice copy ↗</a>' +
      '<a href="http://localhost:8025" target="_blank" rel="noopener">The mailbox ↗</a>' +
      '<button type="button" class="linkish" id="reset">Reset progress</button></div>';
    h += "</div>";
    rail.innerHTML = localAddresses(h);
    rail.querySelector(".rail-toggle").addEventListener("click", function () {
      railOpen = !railOpen;
      this.setAttribute("aria-expanded", String(railOpen));
      rail.querySelector(".rail-body").classList.toggle("open", railOpen);
    });
    document.getElementById("reset").addEventListener("click", function () {
      if (!window.confirm("Start the course again? This clears every completed step.")) return;
      progress = blank();
      try { window.localStorage.removeItem(KEY); } catch (e) { storageOk = false; }
      var go = function () { window.location.hash = "#/"; route(); };
      if (server && who) api("POST", "/reset", { email: who.email }).then(go, go); else go();
    });
    var ex = document.getElementById("export");
    if (ex) ex.addEventListener("click", exportCsv);
    wirePracticePanel();
    var sw = document.getElementById("switch");
    if (sw) sw.addEventListener("click", function () {
      /* Another person at this browser: forget the last one, and their cached progress. */
      who = null; saveWho(null); progress = blank(); saveLocal();
      practice = null; clearTimeout(practiceTimer);
      window.location.hash = "#/"; route();
    });
  }
  /* Everyone's progress as CSV: email, name, progress. Server-checked email and PIN. */
  function csvCell(v) {
    var t = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; /* keep spreadsheets from running it as a formula */
    return '"' + t.replace(/"/g, '""') + '"';
  }
  function exportCsv() {
    var pin = window.prompt("PIN to download everyone's progress:");
    if (pin === null) return;
    api("POST", "/export", { email: who.email, pin: pin }).then(function (rows) {
      var keys = path.map(function (p) { return k(p.l, p.s); });
      var lines = [["email", "name", "progress"].map(csvCell).join(",")];
      rows.forEach(function (r) {
        var done = {}; r.done.forEach(function (x) { done[x] = true; });
        var n = keys.filter(function (x) { return done[x]; }).length;
        var pct = keys.length ? Math.round(100 * n / keys.length) : 0;
        lines.push([r.email, r.name, n + " of " + keys.length + " steps (" + pct + "%)"].map(csvCell).join(","));
      });
      var blob = new Blob(["\ufeff" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "course-progress-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }, function () { window.alert("Wrong PIN, or the course server didn't answer."); });
  }
  var lastHere = null;
  function renderRailOnly() { renderRail(lastHere);
  }

  /* ---------- about the course ---------- */
  function renderAbout() {
    var cur = current();
    var h = '<p class="eyebrow">Garage Desk · developer course</p><h1>Learn Garage Desk</h1>' +
      '<p class="lede">A guided course for developers new to Garage Desk. It assumes you know nothing about garages or the system. You learn the business first, then follow one car through every role in the practice copy, and finish with the agents.</p>' +
      "<h2>How it works</h2>" +
      '<ol class="howto">' +
      "<li>Each lesson is a few short steps. Read the step, and do the <b>Try it in the app</b> box when there is one.</li>" +
      "<li>Press <b>Continue</b> for a few questions on what you just read. If an answer is wrong, you'll see why and try again. This isn't an exam; the questions are there to make the ideas stick.</li>" +
      "<li>Answering every question opens the next step. The sidebar shows how far you've come; you can go back to any step you've finished.</li>" +
      "</ol>" +
      "<h2>What you need</h2>" +
      "<ul>" +
      '<li>The <b>practice copy</b> at <a href="http://localhost:5182" target="_blank" rel="noopener">localhost:5182</a>. ' +
      (practice && practice.tail
        ? "You have your own company there, <b>" + esc(practice.company) + "</b>: sign in as <code>&lt;name&gt;." + esc(practice.tail) + "@nissan.example</code>"
        : "Sign in as <code>&lt;name&gt;@nissan.example</code>" + (server && who ? ", or create a company of your own from the sidebar first, so your work doesn't mix with other learners'" : "")) +
      ' with the password <code>GarageDesk#2026</code>. It is a separate copy, so nothing you do there touches real data.</li>' +
      '<li>The <a href="http://localhost:8025" target="_blank" rel="noopener">mailbox at localhost:8025</a>, where the app\'s emails land.</li>' +
      '<li>The <a href="../index.html" target="_blank" rel="noopener">manual</a>, the full reference. Steps link the sections worth reading, and <b>Under the hood</b> boxes point to the code.</li>' +
      "</ul>";
    if (!storageOk) h += '<div class="note stop"><b>Progress not saved</b>This browser is not letting the page store anything, so your progress lasts only until you leave.</div>';
    h += '<div class="stepnav"><span></span>' +
      (cur ? '<a class="button primary" href="' + href(cur) + '">' + (progress.started ? "Continue where you left off →" : "Start the course →") + "</a>"
           : '<span class="small">You have finished the course.</span>') + "</div>";
    view.innerHTML = localAddresses(h);
  }

  function renderFinished() {
    view.innerHTML = '<p class="eyebrow">Garage Desk · developer course</p><h1>Course complete</h1>' +
      '<p class="lede">You have finished every lesson: the business, every role in the garage, administration and the agents.</p>' +
      '<div class="note ok"><b>Well done</b>Revisit any step from the sidebar. The <a href="../index.html" target="_blank" rel="noopener">manual</a> and its <a href="../reference.html" target="_blank" rel="noopener">reference</a> stay the place to look things up.</div>';
  }

  /* ---------- who is learning (course server only) ---------- */
  function renderSignIn() {
    view.innerHTML = '<p class="eyebrow">Garage Desk · developer course</p><h1>Who is learning?</h1>' +
      '<p class="lede">The course is long, so it keeps your place on the course server. Tell it who you are, and you can stop and carry on later in any browser.</p>' +
      '<form class="signin" id="whoform" novalidate>' +
      '<label>Your name<input name="name" autocomplete="name" required maxlength="100"></label>' +
      '<label>Your email<input name="email" type="email" autocomplete="email" required maxlength="250"></label>' +
      '<p class="small">No password: this only keeps your place, it is not a login. Use the same email each time.</p>' +
      '<p class="err" id="whoerr" role="alert"></p>' +
      '<div class="stepnav"><span></span><button type="submit" class="button primary">Continue →</button></div></form>';
    var f = document.getElementById("whoform");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = f.elements.name.value.trim(), email = f.elements.email.value.trim();
      var err = document.getElementById("whoerr");
      if (!name || !/^[^@\s]+@[^@\s]+$/.test(email)) { err.textContent = "Please give your name and a valid email."; return; }
      err.textContent = "";
      signIn(name, email).then(function () { route(); }, function () {
        err.textContent = "The course server didn't answer. Check it is running, then try again.";
      });
    });
    f.elements.name.focus();
  }

  /* ---------- team progress (course server only) ---------- */
  /* Everyone's names and emails: asked for with the admin's email and PIN, kept until the page reloads. */
  var teamPin = null;
  function renderTeam() {
    if (teamPin === null) teamPin = window.prompt("PIN to see everyone's progress:");
    if (teamPin === null) { window.location.hash = "#/"; return; }
    view.innerHTML = '<p class="eyebrow">Garage Desk · developer course</p><h1>Team progress</h1><p class="lede">Loading…</p>';
    api("POST", "/team", { email: who.email, pin: teamPin }).then(function (rows) {
      var stepKeys = path.map(function (p) { return k(p.l, p.s); });
      var h = '<p class="eyebrow">Garage Desk · developer course</p><h1>Team progress</h1>' +
        '<p class="lede">Everyone who has used this course server, most recent first.</p>';
      if (!rows.length) { view.innerHTML = h + "<p>Nobody yet.</p>"; return; }
      h += '<div class="tbl"><table><thead><tr><th>Person</th><th>Progress</th><th>Now on</th><th>Practice company</th><th>Last active</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var done = {}; r.done.forEach(function (x) { done[x] = true; });
        var n = stepKeys.filter(function (x) { return done[x]; }).length;
        var at = null;
        for (var i = 0; i < path.length; i++) if (!done[stepKeys[i]]) { at = path[i]; break; }
        var pct = path.length ? Math.round(100 * n / path.length) : 0;
        h += "<tr><td>" + esc(r.name || "") + '<br><span class="small">' + esc(r.email) + "</span></td>" +
          '<td><div class="bar" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' + n + " of " + path.length + " steps</td>" +
          "<td>" + (at ? "Lesson " + at.l.number + ", step " + (at.i + 1) : "Finished") + "</td>" +
          "<td>" + practiceCell(r.practice) + "</td>" +
          "<td>" + (r.updated_at ? esc(new Date(r.updated_at).toLocaleString()) : "") + "</td></tr>";
      });
      view.innerHTML = h + "</tbody></table></div>";
    }, function () {
      teamPin = null;
      view.innerHTML = '<h1>Team progress</h1><div class="note stop"><b>Not available</b>Wrong PIN, or the course server did not answer.</div>';
    });
  }

  function practiceCell(pr) {
    if (!pr || pr.state === "none") return '<span class="small">None yet</span>';
    var note = { queued: "waiting to be made", creating: "being made", failed: "last attempt failed" }[pr.state];
    return (pr.company ? esc(pr.company) + '<br><span class="small">' + esc(pr.tail ? "<name>." + pr.tail + "@" : "") + "</span>" : "") +
      (note ? '<br><span class="small">' + note + "</span>" : "");
  }

  /* ---------- reading ---------- */
  function renderRead(p) {
    var l = p.l, s = p.s, cur = current();
    var reviewing = isDone(l, s);
    var h = '<p class="eyebrow">Lesson ' + l.number + " · " + esc(l.title) + " · Step " + (p.i + 1) + " of " + l.steps.length + "</p>" +
      "<h1>" + esc(s.title) + "</h1>";
    if (reviewing) h += '<div class="note ok review"><b>Completed</b>You finished this step. Re-read it as often as you like.</div>';
    weekMode = !!s.week;
    h += '<div class="content">' + own(s.body) + "</div>";
    if (s.week === "run") h += weekPanel();
    if (s.week === "summary") h += '<section class="box week" id="week-summary"><p class="small">Reading your week…</p></section>';
    if (s.tryIt) {
      /* Every practice account shares one password, so each Try-it box shows it with the sign-in. */
      var emails = s.tryIt.as ? String(s.tryIt.as).split(/,\s*then\s*/).map(function (e) { return own(e.trim()); }) : [];
      var pw = "<code>" + esc(PRACTICE_PASSWORD) + "</code>";
      var open = ' <a href="' + PRACTICE_URL + '" target="_blank" rel="noopener">Open the practice copy ↗</a>';
      var signin;
      if (emails.length > 1) {
        /* Playing several people: one at a time, switching when the steps say so. */
        signin = '<div class="signin-line"><p>You play ' + emails.length + " people here, <b>one at a time</b>. Every account has the password " + pw + "." + open + "</p><ol>" +
          emails.map(function (e, i) {
            return "<li>" + (i === 0 ? "Start as " : "When the steps say so, sign out and sign in as ") + "<code>" + esc(e) + "</code></li>";
          }).join("") +
          '</ol><p class="small">To sign out, click the round button with your initials at the top right, then <b>Sign out</b>. Or keep both open at once: use a private window for the second person.</p></div>';
      } else {
        signin = '<p class="signin-line">' + (emails.length ? "Sign in as <code>" + esc(emails[0]) + "</code> with the password " : "Sign in to the practice copy with the password ") +
          pw + "." + open + "</p>";
      }
      h += '<section class="box try"><h3>Try it in the app</h3>' + signin + own(s.tryIt.do) + "</section>";
    }
    if (s.read && s.read.length) {
      h += '<section class="box read"><h3>Read in the manual</h3><ul>' + s.read.map(function (r) {
        return '<li><a href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(r.label) + " ↗</a></li>";
      }).join("") + "</ul></section>";
    }
    if (s.hood && s.hood.length) {
      h += '<section class="box hood"><h3>Under the hood</h3><dl>' + s.hood.map(function (x) {
        return "<dt>" + esc(x.path) + "</dt><dd>" + esc(x.note) + "</dd>";
      }).join("") + "</dl></section>";
    }
    if (s.keyIdea) h += '<div class="note why key"><b>Key idea</b>' + s.keyIdea + "</div>";

    var n = s.checks.length;
    h += '<div class="stepnav">';
    if (reviewing) {
      h += '<a class="button quiet" href="' + href(p, true) + '">Retake the questions</a>';
      h += cur ? '<a class="button primary" href="' + href(cur) + '">Return to where you are →</a>'
               : '<a class="button primary" href="#/">Back to the course →</a>';
    } else {
      h += '<span class="small">Next: ' + n + (n === 1 ? " question" : " questions") + " on this step.</span>" +
        '<a class="button primary" href="' + href(p, true) + '">Continue →</a>';
    }
    h += "</div>";
    view.innerHTML = localAddresses(h);
    if (s.week) wireWeek(s);
  }

  /* ---------- questions ---------- */
  var quiz = null; // { key, qi, order, picked, state: "ask" | "wrong" | "right", retake }

  function startQuiz(p) {
    quiz = { key: k(p.l, p.s), qi: 0, order: shuffle(p.s.checks[0].options.map(function (_, i) { return i; })),
             picked: null, state: "ask", retake: isDone(p.l, p.s) };
  }

  function renderCheck(p) {
    if (!quiz || quiz.key !== k(p.l, p.s)) startQuiz(p);
    var s = p.s, c = s.checks[quiz.qi], n = s.checks.length;
    var h = '<a class="crumb" href="' + href(p) + '">← Back to the reading</a>' +
      '<p class="eyebrow">Lesson ' + p.l.number + " · Step " + (p.i + 1) + " · Question " + (quiz.qi + 1) + " of " + n + "</p>" +
      "<h1>" + esc(s.title) + "</h1>" +
      '<div class="qdots" aria-hidden="true">' + s.checks.map(function (_, i) {
        return '<span class="' + (i < quiz.qi ? "d" : i === quiz.qi ? "c" : "") + '"></span>';
      }).join("") + "</div>";
    h += '<form class="check" id="qform"><fieldset' + (quiz.state === "ask" ? "" : " disabled") + ">" +
      '<legend class="q">' + esc(c.q) + "</legend>" + '<ul class="opts">';
    quiz.order.forEach(function (oi) {
      var o = c.options[oi];
      var cls = quiz.picked === oi ? (quiz.state === "right" ? " right" : quiz.state === "wrong" ? " wrong" : " picked") : "";
      h += '<li><label class="opt' + cls + '"><input type="radio" name="ans" value="' + oi + '"' +
        (quiz.picked === oi ? " checked" : "") + "> <span>" + esc(o.t) + "</span></label></li>";
    });
    h += "</ul></fieldset>";
    h += '<div class="fbwrap" aria-live="polite">';
    if (quiz.state === "wrong") {
      h += '<div class="fb wrong"><b>Not quite, and that\'s a useful one to get wrong.</b> ' + esc(c.options[quiz.picked].why) +
        '<p class="hint">Hint: have another look at <a href="' + href(p) + '">the reading</a>, then try again. The answers will be shuffled.</p></div>';
    } else if (quiz.state === "right") {
      h += '<div class="fb right"><b>That\'s right.</b> ' + esc(c.options[quiz.picked].why) + "</div>";
    }
    h += "</div>";
    h += '<div class="stepnav"><span></span>';
    if (quiz.state === "ask") {
      h += '<button type="submit" class="button primary" id="confirm"' + (quiz.picked === null ? " disabled" : "") + ">Check my answer</button>";
    } else if (quiz.state === "wrong") {
      h += '<button type="button" class="button primary" id="again">Try again</button>';
    } else if (quiz.qi < n - 1) {
      h += '<button type="button" class="button primary" id="next">Next question →</button>';
    } else {
      var nx = nextAfter(p);
      var cur = current();
      var label = quiz.retake ? (cur ? "Return to where you are →" : "Back to the course →")
        : nx ? (nx.l !== p.l ? "Start lesson " + nx.l.number + " →" : "Next step →")
        : "Finish →";
      h += '<button type="button" class="button primary" id="finish">' + label + "</button>";
    }
    h += "</div></form>";
    view.innerHTML = localAddresses(h);
    wireCheck(p);
  }

  function wireCheck(p) {
    var form = document.getElementById("qform");
    var c = p.s.checks[quiz.qi];
    form.querySelectorAll('input[name="ans"]').forEach(function (r) {
      r.addEventListener("change", function () {
        quiz.picked = +r.value;
        form.querySelectorAll(".opt").forEach(function (lab) { lab.classList.remove("picked"); });
        r.closest(".opt").classList.add("picked");
        var b = document.getElementById("confirm"); if (b) b.disabled = false;
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (quiz.state !== "ask" || quiz.picked === null) return;
      quiz.state = c.options[quiz.picked].ok ? "right" : "wrong";
      renderCheck(p);
      focusFeedback();
    });
    var again = document.getElementById("again");
    if (again) again.addEventListener("click", function () {
      quiz.state = "ask"; quiz.picked = null; quiz.order = shuffle(quiz.order.slice());
      renderCheck(p);
      var first = view.querySelector('input[name="ans"]'); if (first) first.focus();
    });
    var next = document.getElementById("next");
    if (next) next.addEventListener("click", function () {
      quiz.qi += 1; quiz.state = "ask"; quiz.picked = null;
      quiz.order = shuffle(p.s.checks[quiz.qi].options.map(function (_, i) { return i; }));
      renderCheck(p);
      var first = view.querySelector('input[name="ans"]'); if (first) first.focus();
    });
    var fin = document.getElementById("finish");
    if (fin) fin.addEventListener("click", function () {
      var wasRetake = quiz.retake;
      progress.done[k(p.l, p.s)] = true; progress.started = true; save();
      quiz = null;
      var cur = current();
      window.location.hash = wasRetake ? (cur ? href(cur) : "#/") : (cur ? href(cur) : "#/done");
    });
  }

  function focusFeedback() {
    var b = view.querySelector("#again, #next, #finish");
    if (b) b.focus();
  }

  /* ---------- router ---------- */
  function route() {
    var parts = (window.location.hash || "#/").replace(/^#\/?/, "").split("/").filter(Boolean);
    var p = parts.length >= 2 ? find(parts[0], parts[1]) : null;
    var cur = current();
    var title = "Garage Desk Course";
    railOpen = false; /* moving to a new page closes the phone's contents panel */
    weekMode = false; /* only a week step's addresses are the week company's */

    if (server && !who) {
      renderRail(null); renderSignIn(); document.title = "Who is learning? · " + title; return;
    }
    if (parts[0] === "team" && server) {
      renderRail(null); renderTeam(); document.title = "Team progress · " + title; return;
    }
    if (parts[0] === "done") {
      renderRail(null); renderFinished();
    } else if (!parts.length || !p) {
      renderRail(null); renderAbout();
    } else if (!unlocked(p)) {
      /* A locked step can't be opened, even by typing its address: go to where the learner is. */
      window.location.replace(cur ? href(cur) : "#/");
      return;
    } else {
      if (!progress.started) { progress.started = true; save(); }
      renderRail(p);
      if (parts[2] === "check") renderCheck(p); else { quiz = quiz && quiz.key === k(p.l, p.s) ? quiz : null; renderRead(p); }
      title = p.s.title + " · " + title;
    }
    document.title = title;
    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }

  /* Start: find out whether the course server is there, then who is learning. */
  function start() {
    window.addEventListener("hashchange", route);
    setInterval(loadPractice, 4 * 60 * 1000);  /* still here, every 4 minutes while the page is open */
    window.addEventListener("focus", function () { if (syncPending) push(); });
    var timer = new Promise(function (_, no) { setTimeout(function () { no(new Error("timeout")); }, 2500); });
    Promise.race([api("GET", "/ping"), timer]).then(function (ping) {
      server = true;
      if (ping && ping.practice_url) PRACTICE_URL = String(ping.practice_url).replace(/\/$/, "");
      if (ping && ping.mailbox_url) MAILBOX_URL = String(ping.mailbox_url).replace(/\/$/, "");
      who = loadWho();
      return who ? pull().catch(function () { syncPending = true; }).then(loadPractice).then(loadWeek) : null;
    }, function () { server = false; }).then(route, route);
  }
  start();
})();
