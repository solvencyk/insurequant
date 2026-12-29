// InsureQuant /jp/ - xlsx download and the new year card.
// The workbook is a public file next to this script, so the form is a guestbook, not access control (the same idea as the
// Korean site's download-survey.js). First download in a browser: industry + purpose + consent, then the file is saved inside
// that click and jp_dl_request is sent as the record. Later downloads skip the form and send the record again with the stored
// answers, so every download is counted. No e-mail and no affiliation is collected, and no server answer can block a download.
// New year card: a bottom card on pages with the download button, shown once per browser, never from 2027-01-16 JST.
// Spec: docs/domains/jp_download_gate_ui.md. Backend: the collector (scripts/appsscript/insurequant_collector.gs), reached
// through window.IQ_FORMS.submit (../forms-config.js).
// Usage: <script src="../forms-config.js"></script><script src="jp-download.js"></script>
// The page must contain <button id="downloadMasterBtn" class="download-cta">; this script adds the modals and the card.
// All text is written with textContent (no HTML string sinks).
(function () {
  "use strict";

  var SCRIPT_URL = (document.currentScript && document.currentScript.src) || "";
  var FILE = "insurequant_jp_tables.xlsx";   // written by J-ESR/build_jesr_master_xlsx.py
  var FILE_URL = (function () {
    try { return new URL(FILE, SCRIPT_URL || location.href).href; } catch (e) { return FILE; }
  })();

  var ANSWERS_KEY = "iqJpDlAnswers_v1";
  var OLD_KEYS = ["iqJpDlCode_v1", "iqJpDlSeen_v1"];   // request number of the approval flow that ended 2026-12-25
  var GATE_TIMEOUT_MS = 30000;    // a record that takes longer is counted as failed
  var PROBE_TIMEOUT_MS = 15000;   // how long to wait for the "is the file there" check
  var FAIL_REASONS = ["busy", "not_configured", "invalid", "network"];   // the only values sent with "dl_request_fail"

  var CARD_KEY = "iqJpNewYearCard_v1";
  var CARD_END = Date.parse("2027-01-16T00:00:00+09:00");   // the card is never shown from this moment on
  var CARD_DELAY_MS = 600;

  // ---- copy (source of truth: UI spec) ----
  var T = {
    btnTitle: "データのダウンロード(.xlsx)",
    close: "閉じる",
    intro: "業種と利用目的を選ぶだけで、すぐにダウンロードできます。会員登録は不要です。",
    sectorLabel: "業種", required: "(必須)", choose: "選択してください",
    purposeLabel: "利用目的",
    disclaimer: "本データは各社の開示資料を自動的に収集・加工したもので、誤りを含む場合があります。投資判断の根拠としてご利用いただけません。誤りを見つけた場合は、画面右下の「誤りを報告」ボタンからお知らせください。",
    privacyA: "ご入力いただいた業種・利用目的は、利用状況の把握にのみ使用し、第三者には提供しません。氏名・メールアドレス等の連絡先はお尋ねしません。次回の入力を省くため、この端末のブラウザに保存します(詳しくは",
    privacyLink: "プライバシーポリシー",
    privacyB: "をご覧ください)。",
    termsLink: "利用規約",
    consentTail: "(データの利用条件)を確認し、同意します。",
    submit: "ダウンロードする",
    errValidate: "業種と利用目的を選択し、利用規約への同意にチェックを入れてください。",
    errMissing: "ファイルを更新中です。しばらくしてから、もう一度お試しください。",
    errDlNet: "ダウンロードに失敗しました。通信環境をご確認のうえ、もう一度お試しください。",
    readyBody: "下のボタンからダウンロードできます。",
    recordNote: function (sector, purpose) { return "ダウンロードのたびに、ご選択の内容(業種: " + sector + " / 利用目的: " + purpose + ")を記録します。"; },
    change: "業種・利用目的を変更する",
    fileInfo: function (name) { return "ファイル: " + name + "(Excel ブック1ファイル)"; },
    termsTail: "利用条件は",
    termsTail2: "に従います。",
    dl: "ダウンロード(.xlsx)", dlBusy: "準備中…", dlStarted: "ダウンロードを開始しました。",
    // new year card
    cardTitle: "Merry Christmas & Happy New Year",
    cardBody: "ESRデータ(Excel)を申請・承認の待ち時間なしで公開しました。業種と利用目的を選ぶだけでダウンロードできます。",
    cardDl: "ダウンロードする"
  };
  var SECTORS = [
    ["life", "生命保険会社"], ["nonlife", "損害保険会社"], ["reinsurer", "再保険会社"], ["securities", "証券・資産運用"],
    ["consulting", "コンサルティング・会計"], ["academia", "学術・研究"], ["media", "報道"], ["regulator", "監督当局"], ["other", "その他"]
  ];
  var PURPOSES = [
    ["trend", "業界動向・課題の把握"], ["benchmark", "競合比較・社内報告"], ["sourcing", "取引先の探索・選別"], ["investment", "投資判断の参考"],
    ["research", "学術研究・論文"], ["article", "記事・レポートの作成"], ["personal", "個人的な関心"], ["other", "その他"]
  ];

  // ---- small helpers ----
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  // GA4 custom event (gtag is loaded in each page <head>; missing/blocked gtag or any error is silently ignored).
  // Events: dl_open, dl_request_fail, download_xlsx. Params stay anonymous: never a company or any free text. The head's
  // gtag('config') already carries traffic_type=internal for the owner's browser, so internal visits are excluded here too.
  function gaEvent(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) { /* ignore */ }
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fileName() { var d = new Date(); return "insurequant_jp_tables_" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + ".xlsx"; }
  function pageName() { return location.pathname.split("/").filter(Boolean).slice(-2).join("/"); }
  // page sent with a record; "#internal" marks the owner's own tests (same flag the page <head> uses for analytics)
  function recordPage() {
    var p = pageName();
    try { if (window.localStorage.getItem("iq_internal") === "1") p += "#internal"; } catch (e) { /* ignore */ }
    return p;
  }
  function labelOf(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === value) return list[i][1];
    return "";
  }

  // ---- storage: localStorage with an in-memory fallback (private mode etc.) ----
  var mem = {};
  function sGet(k) {
    var v = null;
    try { v = window.localStorage.getItem(k); } catch (e) { v = null; }
    if (v === null || v === undefined) v = Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
    return v;
  }
  function sSet(k, v) {
    mem[k] = v;
    try { window.localStorage.setItem(k, v); return window.localStorage.getItem(k) === v; }
    catch (e) { return false; }
  }
  function sDel(k) {
    delete mem[k];
    try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ }
  }
  function readAnswers() {
    try {
      var o = JSON.parse(sGet(ANSWERS_KEY) || "null");
      if (o && labelOf(SECTORS, o.sector) && labelOf(PURPOSES, o.purpose)) return { sector: o.sector, purpose: o.purpose };
    } catch (e) { /* ignore */ }
    return null;
  }

  // ---- the record (window.IQ_FORMS.submit never rejects, but answers {ok:true} for non-JSON bodies) ----
  function callCollector(values) {
    var F = window.IQ_FORMS;
    if (!F || typeof F.submit !== "function") return Promise.resolve({ ok: false, reason: "not_configured" });
    var p;
    try { p = Promise.resolve(F.submit("jp_dl_request", values)); } catch (e) { return Promise.resolve({ ok: false, reason: "network" }); }
    var timer = null;
    var late = new Promise(function (resolve) { timer = setTimeout(function () { resolve({ ok: false, reason: "network" }); }, GATE_TIMEOUT_MS); });
    var settled = p.then(function (r) { return (r && typeof r === "object") ? r : { ok: false, reason: "network" }; },
                         function () { return { ok: false, reason: "network" }; });
    return Promise.race([settled, late]).then(function (r) { clearTimeout(timer); return r; });
  }
  // One row per download. Whatever it answers, the download is not affected and nothing is shown.
  function record(answers, trap) {
    callCollector({ sector: answers.sector, purpose: answers.purpose, page: recordPage(), consent: "1", _hp: trap || "" }).then(function (r) {
      if (r.ok === true && r.code) return;
      var reason = r.ok === true ? "no_code" : (FAIL_REASONS.indexOf(r.reason) >= 0 ? r.reason : "other");
      gaEvent("dl_request_fail", { market: "jp", reason: reason });
    });
  }

  // ---- the file ----
  var fileSeen = "";   // answer of the last check: "ok" | "missing" | "net" ("" = not checked yet)
  function probeFile() {
    var ctl = (typeof AbortController === "function") ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, PROBE_TIMEOUT_MS) : null;
    var opt = { method: "HEAD", cache: "no-cache" };
    if (ctl) opt.signal = ctl.signal;
    return fetch(FILE_URL, opt).then(function (r) {
      return r.ok ? "ok" : (r.status === 404 || r.status === 410) ? "missing" : "net";
    }, function () { return "net"; }).then(function (res) {
      if (timer) clearTimeout(timer);
      fileSeen = res;
      return res;
    });
  }
  function saveFile() {
    var a = el("a", { href: FILE_URL, download: fileName() });
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ---- dialog ----
  var btn = null, backdrop = null, opener = null;
  var viewTok = 0;           // bumped on every view change and on close; late async results compare against it
  var dlBusy = false, dlBtnLive = null;   // dlBtnLive = the download button of the view that is on screen now

  // Saves the file and sends the record. Nothing is awaited before saveFile(), so it runs inside the visitor's click
  // (iOS Safari needs that). Resolves with the answer of the file check.
  function download(answers, trap) {
    dlBusy = true;
    saveFile();
    record(answers, trap);
    return probeFile().then(function (res) {
      dlBusy = false;
      if (res === "ok") gaEvent("download_xlsx", { market: "jp", file_type: "xlsx" });   // GA4 key event; anonymous
      // a download that outlived its view still frees the button of the view that replaced it
      if (dlBtnLive && dlBtnLive.isConnected) { dlBtnLive.disabled = false; dlBtnLive.textContent = T.dl; }
      return res;
    });
  }

  function isOpen() { return !!backdrop && backdrop.style.display === "flex"; }
  function ensureBackdrop() {
    if (backdrop) return;
    backdrop = el("div", { class: "iq-modal-backdrop iqjp-modal", id: "iqjpdl-backdrop", style: "display:none" });
    backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeModal(); });
    document.body.appendChild(backdrop);
  }
  function closeModal() {
    viewTok++;
    if (backdrop) { backdrop.style.display = "none"; backdrop.textContent = ""; }
    if (opener && opener.focus) opener.focus();
  }
  function focusables() {
    if (!backdrop) return [];
    var list = backdrop.querySelectorAll('a[href],button,input,select,textarea,[tabindex]');
    return Array.prototype.filter.call(list, function (n) {
      return !n.disabled && n.getAttribute("tabindex") !== "-1" && n.type !== "hidden" && (n.offsetWidth || n.offsetHeight || n.getClientRects().length);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (!isOpen()) return;
    if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
    if (e.key === "Tab") {
      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!backdrop.contains(a)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Replace the panel; returns after moving focus to opts.focus (or the first control).
  function mount(panelChildren, opts) {
    ensureBackdrop();
    opts = opts || {};
    var wasOpen = isOpen();
    // a disabled control (a button just pressed) drops focus to <body>; treat that as "focus was in the dialog"
    var active = document.activeElement;
    var hadFocus = wasOpen && (!active || active === document.body || backdrop.contains(active));
    var panel = el("div", {
      class: "iq-modal-panel" + (opts.split ? " iq-modal-split" : ""), role: "dialog", "aria-modal": "true", "aria-labelledby": "iqjpdl-title"
    }, [
      el("div", { class: "iq-modal-head" }, [
        el("div", { class: "iq-modal-title", id: "iqjpdl-title", text: T.btnTitle }),
        el("button", { class: "iq-modal-close", type: "button", "aria-label": T.close, text: "×" })
      ])
    ].concat(panelChildren));
    panel.querySelector(".iq-modal-close").addEventListener("click", closeModal);
    backdrop.textContent = "";
    backdrop.appendChild(panel);
    backdrop.style.display = "flex";
    if (!wasOpen || hadFocus) {
      var target = opts.focus || focusables()[1] || focusables()[0];
      if (target && target.focus) target.focus();
    }
    return panel;
  }

  function alertBox() { return el("div", { class: "iq-form-error", role: "alert" }); }
  function showMsg(box, text) { box.textContent = text; box.classList.add("show"); }
  function hideMsg(box) { box.textContent = ""; box.classList.remove("show"); }
  function termsLink(text) { return el("a", { href: "terms.html", target: "_blank", rel: "noopener", text: text }); }
  function privacyLink() { return el("a", { href: "terms.html#privacy", target: "_blank", rel: "noopener", text: T.privacyLink }); }

  // ===== view: the form (first download, or "change my answers") =====
  function showForm(prefill) {
    viewTok++;
    var sectorSel = el("select", { class: "iq-select", id: "iqjpdl-sector", required: "required" },
      [el("option", { value: "", text: T.choose })].concat(SECTORS.map(function (o) { return el("option", { value: o[0], text: o[1] }); })));
    var purposeSel = el("select", { class: "iq-select", id: "iqjpdl-purpose", required: "required" },
      [el("option", { value: "", text: T.choose })].concat(PURPOSES.map(function (o) { return el("option", { value: o[0], text: o[1] }); })));
    if (prefill) { sectorSel.value = prefill.sector; purposeSel.value = prefill.purpose; }
    var consent = el("input", { type: "checkbox", id: "iqjpdl-consent" });
    var honeypot = el("input", { type: "text", name: "iqjp_trap", tabindex: "-1", autocomplete: "off", "aria-hidden": "true", class: "iqjp-hp" });
    var err = alertBox(); err.id = "iqjpdl-error";
    var submitBtn = el("button", { class: "iq-btn", type: "submit", text: T.submit });

    var scroll = el("div", { class: "iq-modal-scroll" }, [
      // the privacy notice comes first so it is visible on narrow screens without scrolling inside the box
      el("div", { class: "iq-disclaimer" }, [T.privacyA, privacyLink(), T.privacyB]),
      el("div", { class: "iq-field" }, [el("label", { for: "iqjpdl-sector", text: T.sectorLabel }, [el("span", { class: "iq-hint", text: T.required })]), sectorSel]),
      el("div", { class: "iq-field" }, [el("label", { for: "iqjpdl-purpose", text: T.purposeLabel }, [el("span", { class: "iq-hint", text: T.required })]), purposeSel]),
      el("div", { class: "iq-disclaimer", text: T.disclaimer })
    ]);
    // the consent row sits in the fixed footer so it is always visible next to the submit button
    var consentRow = el("div", { class: "iqjp-consent" }, [
      el("label", { class: "iq-check-row", for: "iqjpdl-consent" }, [consent, el("span", {}, [termsLink(T.termsLink), T.consentTail])])
    ]);
    var form = el("form", { id: "iqjpdl-form", novalidate: "novalidate" }, [scroll, el("div", { class: "iq-modal-footer" }, [consentRow, honeypot, err, submitBtn])]);

    mount([el("p", { class: "small-muted", style: "margin-top:0", text: T.intro }), form], { split: true, focus: sectorSel });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      hideMsg(err);
      sectorSel.removeAttribute("aria-invalid"); purposeSel.removeAttribute("aria-invalid"); consent.removeAttribute("aria-invalid");
      var bad = [];
      if (!sectorSel.value) bad.push(sectorSel);
      if (!purposeSel.value) bad.push(purposeSel);
      if (!consent.checked) bad.push(consent);
      if (bad.length) {
        bad.forEach(function (n) { n.setAttribute("aria-invalid", "true"); });
        showMsg(err, T.errValidate);
        bad[0].focus();
        return;
      }
      if (fileSeen === "missing") { showMsg(err, T.errMissing); probeFile(); return; }
      var answers = { sector: sectorSel.value, purpose: purposeSel.value };
      sSet(ANSWERS_KEY, JSON.stringify(answers));
      if (dlBusy) return;
      var tok = viewTok;
      submitBtn.disabled = true;
      submitBtn.textContent = T.dlBusy;
      // one click: the file is saved and the dialog closes. It stays open only if the file check fails.
      download(answers, honeypot.value).then(function (res) {
        if (tok !== viewTok || !isOpen()) return;
        if (res === "ok") { closeModal(); return; }
        submitBtn.disabled = false;
        submitBtn.textContent = T.submit;
        // disabling the button dropped focus to <body>; hand it back
        if (document.activeElement === document.body) submitBtn.focus();
        showMsg(err, res === "missing" ? T.errMissing : T.errDlNet);
      });
    });
  }

  // ===== view: ready to download (a returning visitor: answers already stored) =====
  function showReady(answers) {
    var tok = ++viewTok;
    var note = el("p", { class: "small-muted iqjp-note-line" });
    var err = alertBox();
    var dlBtn = el("button", { class: "iq-btn", type: "button", id: "iqjpdl-download", text: T.dl });
    var closeBtn = el("button", { class: "iq-btn iq-btn-ghost", type: "button", text: T.close });
    var changeBtn = el("button", { class: "iq-anon-link iqjp-link", type: "button", text: T.change });
    mount([
      el("div", { class: "iqjp-status", role: "status", "aria-live": "polite" }, [note]),
      el("p", { class: "iqjp-body", text: T.readyBody }),
      el("p", { class: "small-muted", text: T.fileInfo(fileName()) }),
      el("div", { class: "iq-disclaimer" }, [T.disclaimer + " ", T.termsTail, termsLink(T.termsLink), T.termsTail2]),
      el("p", { class: "small-muted" }, [T.recordNote(labelOf(SECTORS, answers.sector), labelOf(PURPOSES, answers.purpose)) + " ", privacyLink()]),
      err,
      el("div", { class: "iqjp-actions" }, [dlBtn, closeBtn]),
      el("div", { class: "iqjp-change" }, [changeBtn])
    ], { focus: dlBtn });
    closeBtn.addEventListener("click", closeModal);
    changeBtn.addEventListener("click", function () { showForm(answers); });
    dlBtnLive = dlBtn;
    if (dlBusy) { dlBtn.disabled = true; dlBtn.textContent = T.dlBusy; }   // a download started in an earlier view is still running

    // "started" is only shown after the check has found the file, so a missing file is never announced as started.
    function startDownload() {
      if (dlBusy) return;
      hideMsg(err);
      note.textContent = "";
      if (fileSeen === "missing") { showMsg(err, T.errMissing); probeFile(); return; }
      dlBtn.disabled = true;
      dlBtn.textContent = T.dlBusy;
      download(answers, "").then(function (res) {
        if (tok !== viewTok || !isOpen()) return;
        // disabling the button dropped focus to <body>; hand it back
        if (document.activeElement === document.body) dlBtn.focus();
        if (res === "ok") note.textContent = T.dlStarted;
        else showMsg(err, res === "missing" ? T.errMissing : T.errDlNet);
      });
    }
    dlBtn.addEventListener("click", startDownload);
  }

  // ===== new year card: not an overlay, never takes focus, sits below the dialog and the floating buttons =====
  var card = null;
  function dismissCard() {
    if (!card) return;
    var hadFocus = card.contains(document.activeElement);
    card.remove();
    card = null;
    if (hadFocus && btn) btn.focus({ preventScroll: true });
  }
  function showCard() {
    if (card || isOpen() || Date.now() >= CARD_END || sGet(CARD_KEY)) return;
    if (!sSet(CARD_KEY, "1")) return;   // a browser that cannot remember it would see it on every page: skip
    var dlBtn = el("button", { class: "iq-btn", type: "button", text: T.cardDl });
    var closeBtn = el("button", { class: "iq-btn iq-btn-ghost", type: "button", text: T.close });
    card = el("section", { class: "iqjp-card", id: "iqjp-card", "aria-labelledby": "iqjp-card-title" }, [
      el("p", { class: "iqjp-card-title", id: "iqjp-card-title", lang: "en", text: T.cardTitle }),
      el("p", { class: "iqjp-card-body", text: T.cardBody }),
      el("div", { class: "iqjp-card-actions" }, [dlBtn, closeBtn])
    ]);
    dlBtn.addEventListener("click", function () { dismissCard(); openDialog("card"); });
    closeBtn.addEventListener("click", dismissCard);
    card.addEventListener("keydown", function (e) { if (e.key === "Escape") dismissCard(); });
    document.body.appendChild(card);
  }

  // ===== opening the dialog (source: "button" = header button, "card" = new year card) =====
  function openDialog(source) {
    dismissCard();
    opener = btn;
    gaEvent("dl_open", { market: "jp", source: source });
    probeFile();   // so that a missing file is usually known before a button is pressed
    var answers = readAnswers();
    if (answers) showReady(answers); else showForm(null);
  }

  // ===== init =====
  function injectFallbackCss() {
    // pages that do not load jp.css (index.html) get the same few rules from here; the marker below is defined in jp.css
    var marker = "";
    try { marker = getComputedStyle(document.documentElement).getPropertyValue("--iqjp-css").trim(); } catch (e) { /* ignore */ }
    if (marker === "2") return;   // 2 = the jp.css that has the card rules (an older cached copy says 1)
    var css = ".iqjp-modal #iqjpdl-form{display:flex;flex-direction:column;flex:1;min-height:0}.iqjp-modal a{color:var(--primary)}.iqjp-consent{margin-bottom:var(--sp-3)}.iqjp-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}.iqjp-note-line{margin:0 0 var(--sp-3)}.iqjp-note-line:empty{display:none}.iqjp-body{margin:0 0 var(--sp-3);font-size:14px;line-height:1.7;color:var(--text)}.iqjp-actions{display:flex;gap:var(--sp-2);flex-wrap:wrap}.iqjp-actions .iq-btn{flex:1 1 120px;width:auto}.iqjp-actions .iq-btn:first-child{flex:2 1 170px}.iqjp-change{margin-top:var(--sp-3);text-align:center}@media (max-width:640px){#downloadMasterBtn{min-height:44px}.iqjp-modal .iq-btn,.iqjp-modal .iq-select{min-height:44px}.iqjp-modal .iq-modal-close{min-width:44px;min-height:44px}.iqjp-modal .iq-check-row{min-height:44px;align-items:center}.iqjp-modal .iqjp-link{min-height:44px;display:inline-flex;align-items:center}}";
    // new year card (same rules as the .iqjp-card block in jp.css)
    css += ".iqjp-card{position:fixed;right:var(--sp-4);bottom:calc(var(--sp-4) + 56px);z-index:1880;box-sizing:border-box;width:360px;max-width:calc(100vw - 32px);padding:var(--sp-4);background:var(--bg);color:var(--text);border:1px solid var(--control-border);border-radius:var(--r-lg);box-shadow:0 8px 28px rgba(0,0,0,.22)}.iqjp-card-title{margin:0 0 var(--sp-2);font-size:15px;font-weight:700;line-height:1.4;text-wrap:balance}.iqjp-card-body{margin:0 0 var(--sp-3);font-size:13px;line-height:1.7;word-break:auto-phrase}.iqjp-card-actions{display:flex;flex-wrap:wrap;gap:var(--sp-2)}.iqjp-card-actions .iq-btn{flex:1 1 auto;width:auto;min-height:44px;padding-left:12px;padding-right:12px}.iqjp-card-actions .iq-btn:first-child{flex:2 1 auto}@media (max-width:640px){.iqjp-card{left:var(--sp-3);right:calc(var(--sp-3) + 44px + var(--sp-2));bottom:calc(var(--iq-fab-base) + 52px);width:auto;max-width:420px;padding:var(--sp-3)}}";
    var s = document.createElement("style");
    s.id = "iqjp-fallback-css";
    s.textContent = css;
    document.head.appendChild(s);
  }

  function init() {
    btn = document.getElementById("downloadMasterBtn");
    if (!btn) return;
    injectFallbackCss();
    OLD_KEYS.forEach(sDel);
    btn.setAttribute("aria-haspopup", "dialog");
    btn.addEventListener("click", function () { openDialog("button"); });
    setTimeout(showCard, CARD_DELAY_MS);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
