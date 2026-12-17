// InsureQuant — 마스터 데이터 다운로드 방명록 (4페이지 공통, 2026-08-28부터).
// GitHub Pages는 서버 없는 정적 호스팅이라 마스터 데이터 자체는 접근 제한이 없다(다른 페이지들도
// 이미 fetch로 그대로 공개). 그래서 이 폼은 접근 통제가 아니라 방명록이다 — 정직하게 그렇게
// 안내한다(2026-08-28, orchestrator+owner).
// 짧은 방명록(소속/업권/데이터 목록) 남기면 선택 시트 + 출처 표지가 담긴 xlsx 1개를 바로 받는다.
// 사용: <script src="download-survey.js" data-default-sheet="KICS"></script>
// data-default-sheet(선택) = 팝업 열릴 때 미리 체크해둘 SHEETS[].code — 화면별 대표 데이터셋.
(function () {
  "use strict";

  var _scriptEl = document.currentScript;
  var DEFAULT_SHEET = (_scriptEl && _scriptEl.dataset) ? (_scriptEl.dataset.defaultSheet || "") : "";

  // name = 화면 표시·설문 응답용 라벨. file = public_exports/ 스냅샷(루트 마스터 JSON을 그대로
  // 읽지 않음 — 공유 워킹트리에서 다른 세션이 그 파일을 수정 중일 수 있어, 커밋된 상태로 미리
  // 떠둔 스냅샷만 공개한다. 내보내기 스크립트 참조).
  // code = 파일명에 박는 축약(예: insurequant_20260828_KICS_PL.xlsx).
  var SHEETS = [
    { name: "17BS", file: "public_exports/17BS.json", code: "BS", label: "재무상태표 (17BS)" },
    { name: "K-ICS공시", file: "public_exports/K-ICS공시.json", code: "KICS", label: "K-ICS 지급여력 공시" },
    { name: "금리민감도", file: "public_exports/금리민감도.json", code: "RATE", label: "K-ICS 금리민감도" },
    // 2026-11-08(owner): fold = 이 시트 한 장에 합계 행(포트폴리오 「전체」)과 아래 숨김 시트의 구분 행을 이어 붙여 낸다
    // (downloadSheets 의 composeFold). 구분 표는 2024.4Q 부터·28사뿐이라 합계 행은 그대로 둔다.
    { name: "CSM워터폴", file: "public_exports/CSM워터폴.json", code: "CSMWF", label: "CSM 워터폴 (유배당·무배당·변액 구분 포함)", fold: "CSM워터폴포트폴리오" },
    { name: "CSM상각", file: "public_exports/CSM상각.json", code: "CSMAM", label: "CSM 상각 스케줄" },
    // 2026-08-30 신설. IFRS17.html "7) 민감도(ΔCSM)" 패널의 원천 — 위 "금리민감도"(K-ICS
    // 지급여력비율의 금리 ±bp 민감도)와 이름이 비슷하지만 다른 표다(보험가정 충격의 ΔCSM).
    { name: "가정민감도", file: "public_exports/가정민감도.json", code: "SENS", label: "IFRS17 가정민감도 (ΔCSM)" },
    { name: "신계약CSM배수", file: "public_exports/신계약CSM배수.json", code: "NBCSM", label: "신계약 CSM 배수" },
    { name: "손익분해PL", file: "public_exports/손익분해PL.json", code: "PL", label: "손익분해 (PL)" },
    { name: "배당", file: "public_exports/배당.json", code: "DIV", label: "배당에 관한 사항" },
    // 2026-08-29 신설 3종. 다른 8시트와 달리 "비고" 열이 하나 더 있다 — 셀별 known limitation
    // (tier1 발행잔액이 BS 대체값인 행, 소진율 100% 초과가 정상인 이유, 폐기된 tier2 구 산식,
    //  forward 콜일자 추정)이 그 열에 실려 나간다. 화면에는 hover로 맥락이 있지만 xlsx만 받아 간
    //  사람에게는 이 열이 유일한 맥락이라 컬럼을 임의로 추리면 안 된다(coerceRow는 모든 키를 보존,
    //  SheetJS json_to_sheet는 전 행의 키 합집합으로 헤더를 만든다 — 실측 확인 2026-08-29).
    { name: "기본자본소진율", file: "public_exports/기본자본소진율.json", code: "T1", label: "기본자본 소진율 (신종자본증권)" },
    { name: "보완자본소진율", file: "public_exports/보완자본소진율.json", code: "T2", label: "보완자본 소진율 (후순위채)" },
    // 2026-10-11 추가 3종. 순서는 내보내기 스크립트의 MASTERS 와 같다. 자본성증권발행현황·
    // 금리듀레이션갭은 스냅샷·manifest 에 이미 있었는데 이 목록에서만 빠져 있었다(의도된 비공개 아님 —
    // 둘 다 공개 시트로 검증 게이트를 통과한다). 보험계약부채는 IFRS17.html 섹션 3 의 원천.
    { name: "자본성증권발행현황", file: "public_exports/자본성증권발행현황.json", code: "CAPSEC", label: "자본성증권 발행현황 (증권별)" },
    { name: "자본비율전망", file: "public_exports/자본비율전망.json", code: "FWD", label: "자본비율 5년 전망 (2026~2030)" },
    { name: "금리듀레이션갭", file: "public_exports/금리듀레이션갭.json", code: "DGAP", label: "K-ICS 금리 듀레이션 갭" },
    // 2026-12-10 추가. K-ICS.html 듀레이션 패널 「참고 금리」(국고채, 분기말)의 원천 — 듀레이션 산식과 별개인 참고 자료.
    { name: "참고금리", file: "public_exports/참고금리.json", code: "REFRATE", label: "K-ICS 참고 금리 (국고채, 분기말)" },
    { name: "보험계약부채", file: "public_exports/보험계약부채.json", code: "ILP", label: "보험계약부채 (잔여보장·발생사고요소)" },
    { name: "보험금예실차비율", file: "public_exports/보험금예실차비율.json", code: "AE", label: "보험금 예실차비율 (연말 공시)" },
    // 2026-11-07 추가. IFRS17.html 섹션 2 구분 보기(유배당·무배당·변액)의 원천. 순서는 MASTERS 와 같다.
    // 값_당분기 는 CSM워터폴과 같은 텍스트 열이라 NUMERIC_COLS 에 넣지 않는다.
    // 2026-11-08: hidden = 체크리스트에 안 그린다. 위 「CSM워터폴」 시트에 합쳐 나간다(별도 시트로는 안 낸다).
    { name: "CSM워터폴포트폴리오", file: "public_exports/CSM워터폴포트폴리오.json", code: "CSMP", label: "CSM 워터폴 (유배당·무배당·변액 구분)", hidden: true }
  ];
  var MANIFEST_FILE = "public_exports/manifest.json";
  // 마스터 xlsx 빌더 coerce()의 NUMERIC_COLS와 동일 — 공식 마스터 xlsx와 같은 컬럼만
  // 숫자 셀로, 나머지(티커 등)는 텍스트 유지(안 그러면 "000060"의 앞자리 0이 날아감).
  var NUMERIC_COLS = { "값": 1, "-100bp": 1, "-50bp": 1, "base": 1, "+50bp": 1, "+100bp": 1,
    "상각액": 1, "신계약CSM_연누계": 1, "월납월초보험료_연누계": 1, "신계약CSM배수_연누계": 1 };

  function shortName(n) {
    if (!n) return n;
    return String(n)
      .replace(/화재해상보험$/, "화재").replace(/해상화재보험$/, "해상")
      .replace(/손해보험$/, "손보").replace(/생명보험$/, "생명")
      .replace(/재보험$/, "").replace(/보증보험$/, "보증");
  }
  var NAME_ABBR_EXTRA = {
    "신한이지손해보험": "신한EZ손해", "에이비엘생명보험": "ABL생명", "케이디비생명보험": "KDB생명",
    "아이엠라이프생명보험": "iM라이프", "에이아이에이생명보험": "AIA생명",
    "비엔피파리바카디프생명보험": "BNP카디프생명", "교보라이프플래닛생명보험": "교보라이프플래닛",
    "처브라이프생명보험": "처브라이프", "메트라이프생명보험": "메트라이프", "악사손해보험": "악사손보",
    "신한라이프생명보험": "신한라이프", "푸본현대생명보험": "푸본현대"
  };
  var AFFIL_OPTIONS = [
    "메리츠화재해상보험", "한화손해보험", "롯데손해보험", "예별손해보험", "흥국화재",
    "삼성화재해상보험", "현대해상", "KB손해보험", "DB손해보험", "AIG손해보험", "NH농협손해보험",
    "악사손해보험", "하나손해보험", "신한이지손해보험", "카카오페이손해보험", "서울보증보험", "코리안리재보험",
    "한화생명", "삼성생명보험", "에이비엘생명보험", "흥국생명보험", "케이디비생명보험", "교보생명보험",
    "라이나생명보험", "비엔피파리바카디프생명보험", "아이엠라이프생명보험", "미래에셋생명보험",
    "에이아이에이생명보험", "DB생명보험", "푸본현대생명보험", "동양생명", "신한라이프생명보험",
    "메트라이프생명보험", "하나생명보험", "KB라이프생명", "처브라이프생명보험", "농협생명보험",
    "교보라이프플래닛생명보험", "IBK연금보험"
  ].map(function (n) { return NAME_ABBR_EXTRA[n] || shortName(n); });
  // 익명이어도 쓸모 있는 정보가 남게(오케스트레이터 결정 — 익명에 마찰을 주면 사람들이 익명을
  // 포기하는 게 아니라 아무 회사나 골라 소속 통계가 오염된다). 소속을 밝히든 안 밝히든 공통.
  var SECTORS = ["보험사", "재보험사", "증권·운용", "컨설팅·회계", "학계", "언론", "감독기관", "기타"];
  // 주 타겟층(계리사) 감안 — 보험사 내 부서 구분. 선택 항목(필수 아님).
  var DEPARTMENTS = ["계리(Valuation)", "리스크관리(RM)", "기획", "상품개발", "자산운용", "언더라이팅", "재무/회계", "기타"];
  var PURPOSES = ["업계 동향·현안 파악", "경쟁사 비교·내부 보고", "거래처 발굴·선별", "시장·업계 동향 참고", "학술논문 작성", "기사·리포트 작성", "개인 관심"];
  // v2(2026-12-17): 개인정보 고지·동의 문구가 바뀌어(보유기간 3년·Google 미국 저장·동의 거부권) 이미 v1 로 완료한 방문자도
  // 한 번은 전체 양식(동의 체크 포함)을 다시 거치게 한다. 회사명·부서 프리필(AFFIL_KEY 등)은 그대로라 체크만 다시 하면 된다.
  var DONE_KEY = "iqSurveyDone_v2";
  var AFFIL_KEY = "iqSurveyAffil_v1";
  // 내부 방문은 방명록 행을 수집기로 보내지 않는다(owner 2026-10-19). 판정은 theme.js shInternal() 과 같다:
  // 주소에 iq_internal=1 이거나 이 브라우저 localStorage iq_internal=1. 다운로드와 설문 화면은 그대로 동작한다.
  function isInternalVisit() {
    try { if (new URLSearchParams(location.search).get("iq_internal") === "1") return true; } catch (e) { /* ignore */ }
    try { return localStorage.getItem("iq_internal") === "1"; } catch (e) { /* ignore */ }
    return false;
  }
  function logDownload(values) {
    if (isInternalVisit()) return Promise.resolve({ ok: false, reason: "internal" });
    return window.IQ_FORMS.submit("download", values);
  }
  var SECTOR_KEY = "iqSurveySector_v1";
  var DEPT_KEY = "iqSurveyDept_v1";
  var DISCLAIMER_TEXT = "본 데이터는 공시자료를 자동으로 수집·가공한 것으로 오류가 있을 수 있으며, 투자 판단의 근거로 사용할 수 없습니다. 오류 발견 시 화면의 우측 하단 버튼을 통해 제보 부탁드립니다.";
  var SOURCE_URL = "https://www.insurequant.com";
  var CSM_FOLD_HOST = "CSM워터폴";
  var CSM_FOLD_NOTE = "합계와 구분을 함께 더하면 이중으로 계상됩니다. 포트폴리오 열이 「전체」인 행은 회사 합계이고, 유배당·무배당·변액·유배당 외·기타 행은 발행사가 배당유형별 CSM 롤포워드 표에 인쇄한 구분입니다(2024.4Q 부터, 구분 공시가 있는 회사만). 발행사가 비교 기간을 재작성한 경우 구분 합이 합계와 다를 수 있습니다.";
  // 합성 시트 열 순서·포트폴리오 정렬 순서(합계 행의 포트폴리오 값은 「전체」).
  var FOLD_COLS = ["원수사명", "티커", "생손보여부", "포트폴리오", "항목번호", "항목명", "공시분기", "값", "값_당분기"];
  var FOLD_RANK = ["전체", "유배당", "무배당", "변액", "유배당 외", "기타"];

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

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
  }

  function sheetChecklist() {
    var grid = el("div", { class: "iq-check-grid" });
    SHEETS.forEach(function (s) {
      if (s.hidden) return; // 다른 시트에 합쳐 나가는 짝(fold) — 단독 선택 불가
      var id = "iqdl-sheet-" + s.name;
      var cb = el("input", { type: "checkbox", id: id, value: s.name });
      if (DEFAULT_SHEET && s.code === DEFAULT_SHEET) cb.checked = true;
      grid.appendChild(el("label", { class: "iq-check-row", for: id }, [cb, document.createTextNode(s.label)]));
    });
    return grid;
  }

  function optionSelect(id, options) {
    return el("select", { class: "iq-select", id: id },
      [el("option", { value: "", text: "선택 안 함" })].concat(options.map(function (s) { return el("option", { value: s, text: s }); })));
  }

  function selectedSheets(grid) {
    return Array.prototype.slice.call(grid.querySelectorAll("input:checked")).map(function (c) { return c.value; });
  }

  // 커스텀 콤보박스 — 네이티브 <datalist>를 대체(owner 실측 지적: 부분일치가 브라우저마다
  // 제멋대로고("코리안" 다 쳐야 겨우 나오거나 아예 안 나옴), 값이 있는 상태에서 다시 클릭해도
  // 목록이 안 열림). 부분(substring) 매칭 + 값 유무 상관없이 focus/click마다 항상 재오픈,
  // 화살표/Enter로도 고를 수 있게. 목록에 없으면 입력한 텍스트 그대로 값으로 쓴다(자유입력 유지).
  function buildAffilCombo() {
    var wrap = el("div", { class: "iq-combo" });
    var input = el("input", {
      class: "iq-input", id: "iqdl-affil", placeholder: "회사명을 입력하세요 (예: 코리안리)", autocomplete: "off",
      role: "combobox", "aria-expanded": "false", "aria-autocomplete": "list"
    });
    var list = el("div", { class: "iq-combo-list", role: "listbox" });
    wrap.appendChild(input);
    wrap.appendChild(list);
    var activeIdx = -1;
    var currentMatches = [];

    function close() { list.classList.remove("open"); input.setAttribute("aria-expanded", "false"); activeIdx = -1; }
    function openList() { list.classList.add("open"); input.setAttribute("aria-expanded", "true"); }
    function highlight(idx) {
      Array.prototype.forEach.call(list.querySelectorAll(".iq-combo-opt"), function (o, i) { o.classList.toggle("active", i === idx); });
      activeIdx = idx;
    }
    function render(query) {
      var q = (query || "").trim().toLowerCase();
      currentMatches = q ? AFFIL_OPTIONS.filter(function (n) { return n.toLowerCase().indexOf(q) !== -1; }) : AFFIL_OPTIONS.slice();
      list.innerHTML = "";
      activeIdx = -1;
      if (!currentMatches.length) {
        list.appendChild(el("div", { class: "iq-combo-empty", text: "일치하는 회사가 없습니다 — 입력하신 값 그대로 사용됩니다" }));
        return;
      }
      currentMatches.forEach(function (n) {
        var opt = el("div", { class: "iq-combo-opt", text: n, role: "option" });
        opt.addEventListener("mousedown", function (e) { e.preventDefault(); input.value = n; close(); });
        list.appendChild(opt);
      });
    }

    input.addEventListener("input", function () { render(input.value); openList(); });
    // focus는 검색이 아니라 "다시 고르고 싶다"는 의도로 본다 — 현재 값으로 필터링하지 않고
    // 전체 목록을 보여주고 텍스트를 전체 선택해서, 바로 타이핑하면 새로 필터링되게.
    input.addEventListener("focus", function () { if (!input.disabled) { render(""); openList(); input.select(); } });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!list.classList.contains("open")) { render(input.value); openList(); return; }
        highlight(Math.min(activeIdx + 1, currentMatches.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        highlight(Math.max(activeIdx - 1, 0));
      } else if (e.key === "Enter") {
        if (activeIdx >= 0 && currentMatches[activeIdx]) { e.preventDefault(); input.value = currentMatches[activeIdx]; close(); }
      } else if (e.key === "Escape") {
        close();
      }
    });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) close(); });

    return { wrap: wrap, input: input, close: close };
  }

  function coerceRow(row) {
    var out = {};
    for (var k in row) {
      var v = row[k];
      if (v != null && NUMERIC_COLS[k]) {
        var n = Number(v);
        out[k] = Number.isFinite(n) ? n : v;
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function buildCoverSheet(names, manifest) {
    var metas = names.map(function (n) { return manifest && manifest.sheets ? manifest.sheets[n] : null; }).filter(Boolean);
    var mins = metas.map(function (m) { return m.quarter_min; }).filter(Boolean).sort();
    var maxs = metas.map(function (m) { return m.quarter_max; }).filter(Boolean).sort();
    var rows = [
      { 항목: "출처", 내용: SOURCE_URL },
      { 항목: "스냅샷 생성일시(UTC)", 내용: manifest ? manifest.generated_at_utc : "" },
      { 항목: "다운로드 생성일시(로컬)", 내용: new Date().toLocaleString("ko-KR") },
      { 항목: "포함 시트", 내용: names.join(", ") },
      { 항목: "커버 분기 범위", 내용: (mins[0] && maxs[maxs.length - 1]) ? (mins[0] + " ~ " + maxs[maxs.length - 1]) : "" },
      { 항목: "안내", 내용: DISCLAIMER_TEXT },
      // 지문(fingerprint) 행 — 파일이 돌아다닐 때 출처·이용조건이 같이 간다(2026-09-11).
      { 항목: "이용 조건", 내용: "출처 표시 인용·사내 분석 가능, 자동수집·재배포·재판매 금지. " + SOURCE_URL + "/privacy.html#terms" }
    ];
    // build_id 는 내보내기 스크립트가 manifest 에 넣는다 — 구 스냅샷엔 없으므로 있을 때만.
    if (manifest && manifest.build_id) rows.push({ 항목: "빌드 ID", 내용: String(manifest.build_id) });
    // 합계 행과 구분 행이 한 시트에 같이 나가므로 이중 계상 경고는 필수(owner 2026-11-08). 경고가 첫 문장이다.
    if (names.indexOf(CSM_FOLD_HOST) !== -1) rows.push({ 항목: "CSM워터폴 안내", 내용: CSM_FOLD_NOTE });
    var ws = XLSX.utils.json_to_sheet(rows, { skipHeader: true });
    ws["!cols"] = [{ wch: 20 }, { wch: 70 }];
    return ws;
  }

  function fetchJsonStrict(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + " HTTP " + r.status);
      return r.json();
    });
  }

  // 합계 스냅샷 + 구분 스냅샷의 단순 연결(값은 건드리지 않는다). 정렬 = 회사(합계 스냅샷의 첫 등장 순, 합계에 없는
  // 회사는 구분 스냅샷 첫 등장 순으로 뒤) -> 공시분기 -> 포트폴리오(FOLD_RANK) -> 항목번호. 합계 행이 없는 구분 행도 버리지 않는다.
  function composeFold(totalRows, splitRows) {
    var co = {}, n = 0;
    totalRows.concat(splitRows).forEach(function (r) {
      if (!Object.prototype.hasOwnProperty.call(co, r["원수사명"])) co[r["원수사명"]] = n++;
    });
    var rows = totalRows.map(function (r) { return foldRow(r, "전체"); })
      .concat(splitRows.map(function (r) { return foldRow(r, r["포트폴리오"]); }));
    function rank(p) { var i = FOLD_RANK.indexOf(p); return i < 0 ? FOLD_RANK.length : i; }
    rows.sort(function (a, b) {
      return (co[a["원수사명"]] - co[b["원수사명"]]) ||
        (a["공시분기"] < b["공시분기"] ? -1 : a["공시분기"] > b["공시분기"] ? 1 : 0) ||
        (rank(a["포트폴리오"]) - rank(b["포트폴리오"])) ||
        (a["포트폴리오"] < b["포트폴리오"] ? -1 : a["포트폴리오"] > b["포트폴리오"] ? 1 : 0) ||
        (a["항목번호"] - b["항목번호"]);
    });
    return rows;
  }
  function foldRow(r, portfolio) {
    var out = {};
    FOLD_COLS.forEach(function (k) { out[k] = (k === "포트폴리오") ? portfolio : r[k]; });
    return out;
  }

  // 선택 시트 + 표지("요약")를 시트 탭 여러 개짜리 xlsx 1개로 묶어 다운로드(zip 아님).
  // public_exports/ 스냅샷을 fetch — 클라이언트에서 새로 만드는 값-스냅샷이라
  // insurequant_master_tables.xlsx(수식 캐시 있는 원본)는 전혀 건드리지 않는다.
  async function downloadSheets(names) {
    var manifest = await fetch(MANIFEST_FILE).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, buildCoverSheet(names, manifest), "요약");
    var dataList = await Promise.all(names.map(function (name) {
      var meta = SHEETS.filter(function (s) { return s.name === name; })[0];
      if (meta.fold) {
        // 두 스냅샷 중 하나라도 못 불러오면 reject -> 다운로드 실패(반쪽 시트를 조용히 내려주지 않는다).
        var other = SHEETS.filter(function (s) { return s.name === meta.fold; })[0];
        return Promise.all([fetchJsonStrict(meta.file), fetchJsonStrict(other.file)]).then(function (two) {
          return composeFold(two[0], two[1]);
        });
      }
      return fetch(meta.file).then(function (r) { return r.json(); });
    }));
    names.forEach(function (name, i) {
      var rows = dataList[i].map(coerceRow);
      var ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, name);
    });
    var codes = names.map(function (name) { return SHEETS.filter(function (s) { return s.name === name; })[0].code; });
    XLSX.writeFile(wb, "insurequant_" + todayStr() + "_" + codes.join("_") + ".xlsx", { compression: true });
    // GA4 이벤트(2026-11-24, jp 와 같은 이름·params): 파일 저장 성공 뒤에만, 시트 개수만(시트 목록 문자열은 보내지 않는다).
    try { if (window.IQ_FORMS && typeof window.IQ_FORMS.track === "function") window.IQ_FORMS.track("download_xlsx", { market: "kr", file_type: "xlsx", sheet_count: names.length }); } catch (e) { /* ignore */ }
  }

  function buildBackdrop() {
    var backdrop = el("div", { class: "iq-modal-backdrop", id: "iqdl-backdrop", style: "display:none" });
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function closeModal(backdrop, opener) {
    backdrop.style.display = "none";
    backdrop.innerHTML = "";
    if (opener && opener.focus) opener.focus();
  }

  function openFullSurvey(backdrop, opener) {
    var affilCombo = buildAffilCombo();
    var affilInput = affilCombo.input;
    // 익명은 다른 선택지와 동등한 정상 옵션 — 확인 절차 없음(오케스트레이터 결정, 2026-08-28:
    // 마찰을 주면 사람들이 진짜 소속을 숨기는 대신 아무 회사나 골라버려 통계가 더 나빠진다).
    // 그 결정은 유지한다. 2026-09-01(owner)에 바꾼 것은 **마찰이 아니라 위계**다.
    //
    // 종전 체크박스 하나가 성격이 다른 둘을 합쳐놨다 —
    //   "회사명은 비공개로 할게요 / 보험사 소속이 아니에요"
    //         ↑ 숨기고 싶다            ↑ 해당이 없다
    // 증권·컨설팅·학계 이용자는 숨기고 싶은 게 아니라 목록에 자기가 없어서 이걸 눌렀다.
    // SECTORS 에 이미 그 업권들이 다 있는데도 비보험 이용자를 전부 "익명" 으로 몰아넣던
    // 셈이라 옵트아웃 비율이 높을 수밖에 없었다. 둘로 가르면 비보험 이용자는 회사명을
    // 그대로 남길 수 있고("보험업계가 아니에요" 는 숨김이 아니다), 집계도 익명 덩어리가
    // 아니라 업권별로 갈린다.
    var nonInsCb = el("input", { type: "checkbox", id: "iqdl-noninsurance" });
    var nonInsLabel = el("label", { class: "iq-check-row", for: "iqdl-noninsurance", style: "margin-top:8px" },
      [nonInsCb, document.createTextNode("보험업계가 아니에요 "),
       el("span", { class: "iq-hint", text: "(회사명은 그대로 남겨주세요)" })]);
    var anonCb = el("input", { type: "checkbox", id: "iqdl-anon" });
    // 옵트아웃은 정상 선택지로 남기되 시각 위계를 낮춘다(owner 2026-09-01). 막지 않는다.
    var anonLabel = el("label", { class: "iq-check-row", for: "iqdl-anon", style: "margin-top:4px;opacity:.62;font-size:12px" },
      [anonCb, document.createTextNode("회사명은 밝히지 않을게요")]);
    var deptSel = optionSelect("iqdl-dept", DEPARTMENTS);
    var sectorSel = optionSelect("iqdl-sector", SECTORS);
    // 업권은 비공개(익명) 체크했을 때만 필수라, 그 전까진 숨겨서 "이게 왜 있지" 헷갈림을 없앤다.
    var sectorField = el("div", { class: "iq-field" }, [el("label", { text: "업권 " }, [el("span", { class: "iq-hint", text: "(필수)" })]), sectorSel]);
    sectorField.style.display = "none";

    function syncAffilState() {
      // 업권은 "보험업계 아님" 이거나 "회사명 비공개" 일 때 필수 — 그 전까진 숨긴다.
      sectorField.style.display = (anonCb.checked || nonInsCb.checked) ? "" : "none";
      // 회사명 입력을 막는 것은 **비공개를 택했을 때뿐**이다. 보험업계가 아니어도 회사명은
      // 받는다(그게 이 분리의 요점이다).
      affilInput.disabled = anonCb.checked;
      if (anonCb.checked) { affilInput.value = ""; affilCombo.close(); }
      affilInput.placeholder = nonInsCb.checked
        ? "회사·기관명을 입력하세요 (예: 삼정KPMG, 서울대학교)"
        : "회사명을 입력하세요 (예: 코리안리)";
    }
    anonCb.addEventListener("change", function () {
      if (anonCb.checked) { nonInsCb.checked = false; }   // 비공개가 이기게 — 이름을 안 받으므로
      syncAffilState();
    });
    nonInsCb.addEventListener("change", function () {
      if (nonInsCb.checked) { anonCb.checked = false; }
      syncAffilState();
    });

    var sheetGrid = sheetChecklist();
    var purposeSelect = el("select", { class: "iq-select", id: "iqdl-purpose" },
      [el("option", { value: "", text: "선택 안 함" })].concat(PURPOSES.map(function (p) { return el("option", { value: p, text: p }); })));
    var consentCb = el("input", { type: "checkbox", id: "iqdl-consent" });
    // 개인정보 수집·이용·국외 이전 동의(consentCb)와 이용안내 확인(termsCb)은 성격이 달라 체크를 나눈다(2026-12-17).
    var termsCb = el("input", { type: "checkbox", id: "iqdl-terms" });
    var errorMsg = el("div", { class: "iq-form-error", id: "iqdl-error", text: "회사명(또는 비공개 체크), 시트 1개 이상, 개인정보 수집·이용 동의와 이용안내 확인이 필요합니다. 보험업계가 아니거나 비공개를 택하셨다면 업권도 알려주세요." });
    var submitBtn = el("button", { class: "iq-btn", type: "submit", text: "다운로드" });
    var honeypot = el("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", style: "position:absolute;left:-9999px;width:1px;height:1px;opacity:0" });

    var scrollWrap = el("div", { class: "iq-modal-scroll" }, [
      el("div", { class: "iq-field" }, [
        el("label", { text: "회사명 " }, [el("span", { class: "iq-hint", text: "(목록에 없어도 자유롭게 입력하세요)" })]),
        affilCombo.wrap,
        // ③ 왜 받는지 한 줄 — 옵트아웃의 실제 동력은 프라이버시 불안이다.
        el("div", { class: "iq-hint", style: "margin-top:6px;line-height:1.5" },
          [document.createTextNode("어느 업계에서 많이 보시는지만 집계합니다. 이름·연락처는 받지 않습니다.")]),
        nonInsLabel, anonLabel]),
      el("div", { class: "iq-field" }, [el("label", { text: "부서 " }, [el("span", { class: "iq-hint", text: "(선택)" })]), deptSel]),
      sectorField,
      el("div", { class: "iq-field" }, [el("label", { text: "다운로드할 데이터 " }, [el("span", { class: "iq-hint", text: "(중복 선택 가능)" })]), sheetGrid]),
      el("div", { class: "iq-field" }, [el("label", { text: "사용 목적 " }, [el("span", { class: "iq-hint", text: "(선택)" })]), purposeSelect]),
      el("div", { class: "iq-disclaimer" }, [document.createTextNode(DISCLAIMER_TEXT)]),
      // 개인정보 고지(2026-12-17): 항목·목적·보관 위치(국외)·보유기간·동의 거부권과 불이익. 상세는 처리방침 1~3항.
      el("div", { class: "iq-disclaimer" }, [document.createTextNode("제출 정보(회사명·업권·부서·선택한 데이터·사용 목적)는 이용 현황 파악과 데이터 품질 개선 용도로만 사용합니다. Google LLC(미국)의 Google Sheets·Apps Script에 수집일로부터 3년간 저장되며, 그 외 외부 제3자에게 제공하지 않습니다.")]),
      el("div", { class: "iq-disclaimer" }, [document.createTextNode("개인정보 수집·이용과 국외 이전에 동의하지 않으실 수 있으며, 동의하지 않으시면 .xlsx 다운로드를 이용하실 수 없습니다(화면 열람은 가능합니다).")]),
      el("div", { class: "iq-field", style: "margin-bottom:0" }, [
        // 체크 2개(2026-12-17): ① 개인정보 수집·이용·국외 이전 동의(처리방침 링크) ② 이용안내 확인. 성격이 다른 둘을 한 칸에 묶지 않는다.
        // <a> 는 label 안의 interactive content 라 클릭해도 체크박스가 토글되지 않고 링크만 열린다.
        el("label", { class: "iq-check-row", for: "iqdl-consent" }, [
          consentCb,
          document.createTextNode("(필수) "),
          el("a", { href: "privacy.html", target: "_blank", rel: "noopener", text: "개인정보처리방침" }),
          document.createTextNode("에 따른 개인정보 수집·이용 및 국외 이전(Google LLC, 미국)에 동의합니다")
        ]),
        el("label", { class: "iq-check-row", for: "iqdl-terms", style: "margin-top:6px" }, [
          termsCb,
          document.createTextNode("(필수) 위 안내사항과 "),
          el("a", { href: "privacy.html#terms", target: "_blank", rel: "noopener", text: "이용안내" }),
          document.createTextNode("(데이터 이용 조건)를 확인했습니다")
        ])
      ])
    ]);
    var footer = el("div", { class: "iq-modal-footer" }, [honeypot, errorMsg, submitBtn]);

    var form = el("form", { id: "iqdl-form" }, [scrollWrap, footer]);

    var panel = el("div", { class: "iq-modal-panel iq-modal-split", role: "dialog", "aria-modal": "true", "aria-labelledby": "iqdl-title" }, [
      el("div", { class: "iq-modal-head" }, [
        el("div", { class: "iq-modal-title", id: "iqdl-title", text: "테이블 다운로드(.xlsx)" }),
        el("button", { class: "iq-modal-close", type: "button", "aria-label": "닫기", text: "×" })
      ]),
      el("p", { class: "small-muted", style: "margin-top:0" }, [document.createTextNode("데이터 품질 향상을 위해 여러분의 소중한 협조를 부탁드립니다. 아래 몇 가지만 남겨주시면 바로 다운로드가 시작됩니다.")]),
      form
    ]);
    // ⑤ 재방문이면 지난번 입력을 채워둔다(owner 2026-09-01). 매번 처음부터 치게 하면
    // 그 귀찮음이 옵트아웃으로 샌다. 값은 이 브라우저의 localStorage 에만 있고 서버로
    // 미리 보내지 않는다 — 사용자가 그대로 두면 그때 제출된다.
    try {
      var prevAffil = localStorage.getItem(AFFIL_KEY) || "";
      var prevSector = localStorage.getItem(SECTOR_KEY) || "";
      var prevDept = localStorage.getItem(DEPT_KEY) || "";
      if (prevAffil && prevAffil !== "익명") {
        affilInput.value = prevAffil;
        // 보험사 목록에 없던 이름이었다면 지난번에 "보험업계 아님" 을 택한 것이다.
        if (prevSector && prevSector !== "보험사" && prevSector !== "재보험사") {
          nonInsCb.checked = true;
        }
      } else if (prevAffil === "익명") {
        anonCb.checked = true;
      }
      if (prevSector) sectorSel.value = prevSector;
      if (prevDept) deptSel.value = prevDept;
      syncAffilState();
    } catch (e0) { /* private mode — 프리필 없이 진행 */ }

    backdrop.appendChild(panel);
    backdrop.style.display = "flex";
    affilInput.focus();
    if (affilInput.value) affilInput.select();   // 프리필이면 바로 덮어쓸 수 있게

    if (!window.IQ_FORMS.isConfigured()) {
      submitBtn.disabled = true;
      submitBtn.textContent = "일시적으로 제출을 받을 수 없습니다";
    }

    panel.querySelector(".iq-modal-close").addEventListener("click", function () { closeModal(backdrop, opener); });
    backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeModal(backdrop, opener); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!window.IQ_FORMS.isConfigured()) return;
      if (honeypot.value) return; // bot
      var isAnon = anonCb.checked;
      var isNonIns = nonInsCb.checked;
      var affilVal = isAnon ? "익명" : affilInput.value.trim();
      var sheets = selectedSheets(sheetGrid);
      // 업권은 둘 중 하나라도 켜지면 필수(보험사면 자명하므로 안 묻는다).
      var needSector = isAnon || isNonIns;
      var ok = (affilVal !== "") && sheets.length > 0 && consentCb.checked && termsCb.checked && (!needSector || sectorSel.value !== "");
      if (!ok) { errorMsg.classList.add("show"); return; }
      errorMsg.classList.remove("show");
      submitBtn.disabled = true;
      submitBtn.textContent = "처리 중…";
      logDownload({
        affiliation: affilVal, department: deptSel.value, sector: sectorSel.value, sheets: sheets.join(", "), purpose: purposeSelect.value, consent: "동의함"
      }).then(function () {
        try {
          localStorage.setItem(DONE_KEY, "1");
          localStorage.setItem(AFFIL_KEY, affilVal);
          localStorage.setItem(SECTOR_KEY, sectorSel.value || "");
          localStorage.setItem(DEPT_KEY, deptSel.value || "");
        } catch (e2) { /* private mode 등 — 다음에 다시 물어봄, 무시 */ }
        return downloadSheets(sheets);
      }).then(function () {
        closeModal(backdrop, opener);
      }).catch(function (err) {
        console.error("[download-survey] 다운로드 실패:", err);
        submitBtn.disabled = false;
        submitBtn.textContent = "다운로드";
        errorMsg.textContent = "다운로드 중 문제가 발생했습니다. 다시 시도해 주세요.";
        errorMsg.classList.add("show");
      });
    });
  }

  function openSlimPicker(backdrop, opener) {
    var sheetGrid = sheetChecklist();
    var errorMsg = el("div", { class: "iq-form-error", text: "시트를 1개 이상 선택해 주세요." });
    var submitBtn = el("button", { class: "iq-btn", type: "submit", text: "다운로드" });
    var again = el("button", { type: "button", class: "iq-anon-link", text: "방명록 다시 작성" });
    var form = el("form", {}, [
      el("p", { class: "small-muted", style: "margin-top:0" }, [
        document.createTextNode("이전에 남겨주신 정보로 진행합니다. 매번 기록되며 Google Sheets(미국)에 3년간 저장됩니다. 자세한 내용은 "),
        el("a", { href: "privacy.html", target: "_blank", rel: "noopener", text: "개인정보처리방침" }),
        document.createTextNode("을 확인해 주세요.")
      ]),
      el("div", { class: "iq-field" }, [el("label", { text: "다운로드할 데이터 " }, [el("span", { class: "iq-hint", text: "(중복 선택 가능)" })]), sheetGrid]),
      errorMsg, submitBtn,
      el("div", { style: "text-align:center;margin-top:10px" }, [again])
    ]);
    var panel = el("div", { class: "iq-modal-panel", role: "dialog", "aria-modal": "true", "aria-labelledby": "iqdl-title2" }, [
      el("div", { class: "iq-modal-head" }, [
        el("div", { class: "iq-modal-title", id: "iqdl-title2", text: "테이블 다운로드(.xlsx)" }),
        el("button", { class: "iq-modal-close", type: "button", "aria-label": "닫기", text: "×" })
      ]),
      form
    ]);
    backdrop.appendChild(panel);
    backdrop.style.display = "flex";

    panel.querySelector(".iq-modal-close").addEventListener("click", function () { closeModal(backdrop, opener); });
    backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeModal(backdrop, opener); });
    again.addEventListener("click", function () {
      try { localStorage.removeItem(DONE_KEY); } catch (e) { /* ignore */ }
      backdrop.innerHTML = "";
      openFullSurvey(backdrop, opener);
    });

    // localStorage로 방명록을 스킵해도 다운로드 이벤트 자체는 매번 기록한다(재방문자 다운로드가
    // 통째로 안 잡히는 걸 막기 위해 — 2026-08-28 추가요청) — 이전 응답을
    // 조용히 재전송, 다운로드를 막지는 않음(fire-and-forget).
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var sheets = selectedSheets(sheetGrid);
      if (!sheets.length) { errorMsg.classList.add("show"); return; }
      errorMsg.classList.remove("show");
      submitBtn.disabled = true;
      submitBtn.textContent = "처리 중…";
      var affilVal = "익명", sectorVal = "", deptVal = "";
      try {
        affilVal = localStorage.getItem(AFFIL_KEY) || "익명";
        sectorVal = localStorage.getItem(SECTOR_KEY) || "";
        deptVal = localStorage.getItem(DEPT_KEY) || "";
      } catch (e3) { /* ignore */ }
      logDownload({ affiliation: affilVal, department: deptVal, sector: sectorVal, sheets: sheets.join(", "), purpose: "", consent: "재방문(방명록 생략)" });
      downloadSheets(sheets).then(function () {
        closeModal(backdrop, opener);
      }).catch(function (err) {
        console.error("[download-survey] 다운로드 실패:", err);
        submitBtn.disabled = false;
        submitBtn.textContent = "다운로드";
      });
    });
  }

  function init() {
    var btn = document.getElementById("downloadMasterBtn");
    if (!btn) return;
    var backdrop = buildBackdrop();
    btn.addEventListener("click", function () {
      backdrop.innerHTML = "";
      var done = false;
      try { done = localStorage.getItem(DONE_KEY) === "1"; } catch (e) { /* ignore */ }
      if (done) openSlimPicker(backdrop, btn);
      else openFullSurvey(backdrop, btn);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && backdrop.style.display === "flex") closeModal(backdrop, btn);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
