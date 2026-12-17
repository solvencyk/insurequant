// InsureQuant — 오류 제보 팝업 (site-wide, 4 페이지 공통).
// 사용: <script src="report-widget.js" data-sheet-hint="K-ICS공시"></script>
// forms-config.js를 먼저 로드해야 함(window.IQ_FORMS).
(function () {
  "use strict";

  // download-survey.js의 SHEETS[].name과 같은 목록으로 유지한다 — 다운로드는 되는데
  // 제보 대상에는 없는 시트가 생기면 그 시트 오류는 신고할 방법이 없다(2026-08-29 3종 추가).
  var SHEETS = ["17BS", "K-ICS공시", "금리민감도", "CSM워터폴", "CSM상각", "신계약CSM배수", "손익분해PL", "배당",
    "기본자본소진율", "보완자본소진율", "자본비율전망"];
  var QUARTERS = ["2023.1Q", "2023.2Q", "2023.3Q", "2023.4Q", "2024.1Q", "2024.2Q", "2024.3Q", "2024.4Q",
    "2025.1Q", "2025.2Q", "2025.3Q", "2025.4Q", "2026.1Q", "2026.2Q", "2026.3Q"];
  var COMPANIES = ["메리츠화재해상보험", "한화손해보험", "롯데손해보험", "예별손해보험", "흥국화재",
    "삼성화재해상보험", "현대해상", "KB손해보험", "DB손해보험", "AIG손해보험", "NH농협손해보험",
    "악사손해보험", "하나손해보험", "신한이지손해보험", "카카오페이손해보험", "서울보증보험", "코리안리재보험",
    "한화생명", "삼성생명보험", "에이비엘생명보험", "흥국생명보험", "케이디비생명보험", "교보생명보험",
    "라이나생명보험", "비엔피파리바카디프생명보험", "아이엠라이프생명보험", "미래에셋생명보험",
    "에이아이에이생명보험", "DB생명보험", "푸본현대생명보험", "동양생명", "신한라이프생명보험",
    "메트라이프생명보험", "하나생명보험", "KB라이프생명", "처브라이프생명보험", "농협생명보험",
    "교보라이프플래닛생명보험", "IBK연금보험"];

  var scriptEl = document.currentScript;
  var sheetHint = scriptEl && scriptEl.dataset ? scriptEl.dataset.sheetHint || "" : "";

  // index.html의 NAME_ABBR과 동일 — 영문을 한글로 풀어쓴 회사명(AIA/ABL/KDB 등)은 접미사
  // 정규식만으론 안 잡혀서 명시 매핑이 꼭 필요함(2026-08-28: 이 매핑이 빠져서 "AIA생명"이
  // 어디에도 안 뜨던 버그가 있었음).
  var NAME_ABBR = {
    '케이비손해보험': 'KB손보', '케이비라이프생명보험': 'KB라이프', '신한이지손해보험': '신한EZ손해',
    '에이비엘생명보험': 'ABL생명', '케이디비생명보험': 'KDB생명', '아이엠라이프생명보험': 'iM라이프',
    '디지비생명보험': 'DGB생명', '엠지손해보험': 'MG손보', '에이아이지손해보험': 'AIG손보',
    '에이아이에이생명보험': 'AIA생명',
    '비엔피파리바카디프생명보험': 'BNP카디프생명', '교보라이프플래닛생명보험': '교보라이프플래닛',
    '처브라이프생명보험': '처브라이프', '메트라이프생명보험': '메트라이프', '악사손해보험': '악사손보',
    '신한라이프생명보험': '신한라이프', '푸본현대생명보험': '푸본현대',
    '스위스리아시아': '스위스리', '알지에이리인슈어런스': 'RGA', '마이브라운반려동물전문보험': '마이브라운'
  };
  function shortName(n) {
    if (!n) return n;
    if (NAME_ABBR[n]) return NAME_ABBR[n];
    return String(n)
      .replace(/화재해상보험$/, "화재").replace(/해상화재보험$/, "해상")
      .replace(/손해보험$/, "손보").replace(/생명보험$/, "생명")
      .replace(/재보험$/, "").replace(/보증보험$/, "보증");
  }

  // 내부 방문은 제보 행을 수집기로 보내지 않는다(owner 2026-10-19, download-survey.js 와 같은 규칙).
  // 판정은 theme.js shInternal() 과 같다: 주소에 iq_internal=1 이거나 이 브라우저 localStorage iq_internal=1.
  // 양식·검증·완료 문구는 그대로 동작한다.
  function isInternalVisit() {
    try { if (new URLSearchParams(location.search).get("iq_internal") === "1") return true; } catch (e) { /* ignore */ }
    try { return localStorage.getItem("iq_internal") === "1"; } catch (e) { /* ignore */ }
    return false;
  }
  // theme.js shLog 와 같은 페이지 이름(index·K-ICS·IFRS17·공시보고서·compare).
  function pageName() {
    var seg = location.pathname.split("/").pop();
    try { seg = decodeURIComponent(seg); } catch (e) { /* ignore */ }
    return seg.replace(/\.html$/, "") || "index";
  }
  function sendReport(values) {
    if (isInternalVisit()) return Promise.resolve({ ok: false, reason: "internal" });
    return window.IQ_FORMS.submit("report", values);
  }

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }

  function checkGrid(name, items, labelFn) {
    var grid = el("div", { class: "iq-check-grid", style: "max-height:160px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--r-sm);padding:8px" });
    items.forEach(function (val) {
      var id = name + "-" + val;
      var label = labelFn ? labelFn(val) : val;
      var cb = el("input", { type: "checkbox", id: id, value: val });
      var row = el("label", { class: "iq-check-row", for: id });
      row.dataset.search = (val + " " + label).toLowerCase();
      row.appendChild(cb);
      row.appendChild(document.createTextNode(label));
      grid.appendChild(row);
    });
    return grid;
  }

  // 검색창 + checkGrid — 39개사처럼 목록이 길 때 스크롤 대신 타이핑으로 좁힌다(원본명·축약명
  // 둘 다 매칭 — "AIA생명"이든 "에이아이에이"든 찾아짐).
  function filterableCheckGrid(name, items, labelFn, placeholder) {
    var grid = checkGrid(name, items, labelFn);
    var filterInput = el("input", { class: "iq-input", type: "text", placeholder: placeholder, autocomplete: "off", style: "margin-bottom:6px" });
    filterInput.addEventListener("input", function () {
      var q = filterInput.value.trim().toLowerCase();
      Array.prototype.forEach.call(grid.children, function (row) {
        row.style.display = (!q || row.dataset.search.indexOf(q) !== -1) ? "" : "none";
      });
    });
    return el("div", {}, [filterInput, grid]);
  }

  function buildModal() {
    var sheetSelect = el("select", { class: "iq-select", id: "iqrep-sheet" },
      SHEETS.map(function (s) { return el("option", { value: s, text: s }); }));
    if (sheetHint && SHEETS.indexOf(sheetHint) !== -1) sheetSelect.value = sheetHint;

    var companyGrid = filterableCheckGrid("iqrep-co", COMPANIES, shortName, "회사명 검색 (예: AIA생명)");
    var quarterGrid = checkGrid("iqrep-q", QUARTERS);
    var detail = el("textarea", { class: "iq-textarea", id: "iqrep-detail", placeholder: "어떤 값이 왜 이상한지 적어주세요 (예: 2025.4Q 지급여력비율이 실제 공시보다 낮게 나옵니다)" });
    var honeypot = el("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", style: "position:absolute;left:-9999px;width:1px;height:1px;opacity:0" });
    var errorMsg = el("div", { class: "iq-form-error", id: "iqrep-error", text: "오류 대상 시트와 오류 사항은 필수입니다." });
    var submitBtn = el("button", { class: "iq-btn", type: "submit", text: "제보 제출" });

    var form = el("form", { id: "iqrep-form" }, [
      el("div", { class: "iq-field" }, [el("label", { text: "오류 대상 시트" }), sheetSelect]),
      el("div", { class: "iq-field" }, [el("label", { text: "오류 대상 회사 " }, [el("span", { class: "iq-hint", text: "(중복 선택 가능)" })]), companyGrid]),
      el("div", { class: "iq-field" }, [el("label", { text: "오류 대상 분기 " }, [el("span", { class: "iq-hint", text: "(중복 선택 가능)" })]), quarterGrid]),
      el("div", { class: "iq-field" }, [el("label", { text: "오류 사항" }), detail]),
      // 개인정보 고지(2026-12-17): 저장 위치(국외)·보유기간·입력 금지·삭제 문의처. 상세는 처리방침 1~3·7항.
      el("div", { class: "iq-hint", style: "margin:-2px 0 12px;line-height:1.5" }, [
        document.createTextNode("오류 확인을 위해 Google Sheets(미국)에 3년간 저장되고 운영자에게 알림 메일(Gmail)로도 전달되며, 이름·연락처 등 개인정보는 입력하지 마세요. 삭제·개인정보 문의는 insurequant@gmail.com으로 보내주세요. "),
        el("a", { href: "privacy.html", target: "_blank", rel: "noopener", text: "개인정보처리방침" })
      ]),
      honeypot, errorMsg, submitBtn
    ]);

    var panel = el("div", {
      class: "iq-modal-panel", role: "dialog", "aria-modal": "true", "aria-labelledby": "iqrep-title"
    }, [
      el("div", { class: "iq-modal-head" }, [
        el("div", { class: "iq-modal-title", id: "iqrep-title", text: "숫자 오류 제보" }),
        el("button", { class: "iq-modal-close", type: "button", "aria-label": "닫기", text: "×" })
      ]),
      el("p", { class: "small-muted", style: "margin-top:0" }, [document.createTextNode("발견하신 오류를 알려주시면 확인 후 반영하겠습니다.")]),
      form
    ]);
    var backdrop = el("div", { class: "iq-modal-backdrop", id: "iqrep-backdrop", style: "display:none" }, [panel]);
    document.body.appendChild(backdrop);

    var closeBtn = panel.querySelector(".iq-modal-close");
    var lastFocused = null;

    // prefill = {sheet, company, period} — 차트/표에서 "이 값 오류 신고"로 열 때 현재 보고
    // 있는 시트·회사·분기를 미리 채운다(2026-08-28 추가요청: 우하단 버튼만
    // 있으면 드롭다운 3개를 다시 채우다 이탈하니, 프리필 진입이 주 경로여야 한다).
    function open(prefill) {
      lastFocused = document.activeElement;
      backdrop.style.display = "flex";
      document.addEventListener("keydown", onKeydown);
      if (!window.IQ_FORMS.isConfigured()) {
        submitBtn.disabled = true;
        submitBtn.textContent = "일시적으로 제출을 받을 수 없습니다";
      }
      if (prefill && prefill.sheet && SHEETS.indexOf(prefill.sheet) !== -1) sheetSelect.value = prefill.sheet;
      if (prefill && prefill.company) {
        var coCb = document.getElementById("iqrep-co-" + prefill.company);
        if (coCb) coCb.checked = true;
      }
      if (prefill && prefill.period) {
        var qCb = document.getElementById("iqrep-q-" + prefill.period);
        if (qCb) qCb.checked = true;
      }
      if (prefill && (prefill.sheet || prefill.company || prefill.period)) detail.focus();
      else sheetSelect.focus();
    }
    function close() {
      backdrop.style.display = "none";
      document.removeEventListener("keydown", onKeydown);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }
    function onKeydown(e) { if (e.key === "Escape") close(); }

    backdrop.addEventListener("click", function (e) { if (e.target === backdrop) close(); });
    closeBtn.addEventListener("click", close);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!window.IQ_FORMS.isConfigured()) return;
      if (honeypot.value) return; // bot
      var sheet = sheetSelect.value;
      var companies = Array.prototype.slice.call(companyGrid.querySelectorAll("input:checked")).map(function (c) { return c.value; });
      var quarters = Array.prototype.slice.call(quarterGrid.querySelectorAll("input:checked")).map(function (c) { return c.value; });
      var detailVal = detail.value.trim();
      if (!sheet || !detailVal) {
        errorMsg.classList.add("show");
        return;
      }
      errorMsg.classList.remove("show");
      submitBtn.disabled = true;
      submitBtn.textContent = "제출 중…";
      sendReport({
        sheet: sheet, company: companies.join(", "), period: quarters.join(", "), detail: detailVal
      }).then(function (res) {
        // GA4 이벤트(2026-11-24, jp 와 같은 이름·params): 제출이 끝났을 때(전송 실패·미설정 제외) 대상 시트명(고정 목록) 1개만. 회사·기간·내용은 보내지 않는다.
        try {
          var failed = res && res.ok === false && (res.reason === "network" || res.reason === "not_configured");
          if (!failed && typeof window.IQ_FORMS.track === "function") window.IQ_FORMS.track("report_data_error", { market: "kr", page: pageName(), sheet: sheet });
        } catch (e) { /* ignore */ }
        submitBtn.textContent = "제출 완료 — 감사합니다";
        setTimeout(function () {
          close();
          form.reset();
          submitBtn.disabled = false;
          submitBtn.textContent = "제보 제출";
        }, 1200);
      });
    });

    return { open: open };
  }

  function init() {
    var modal = buildModal();
    var fab = el("button", { class: "iq-report-fab", type: "button" }, [document.createTextNode("⚑ 오류 제보")]);
    fab.addEventListener("click", function () { modal.open(); });
    document.body.appendChild(fab);
    // 모바일 섹션 바로가기 FAB(theme.js)가 이 버튼 바로 위에 쌓이도록 표시한다(common.css --iq-secfab-b).
    document.documentElement.classList.add("iq-has-report-fab");
    // 페이지 스크립트가 표/차트에서 바로 프리필 호출하는 공개 API(백업 경로=우하단 버튼).
    window.IQreport = { open: modal.open };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
