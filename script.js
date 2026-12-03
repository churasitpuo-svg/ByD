/* ==========================================================
   Body Scent — script.js (ใช้ร่วมทุกหน้า)
   ตรวจจาก element ที่มีในหน้านั้น แล้วรันเฉพาะฟังก์ชันที่เกี่ยวข้อง
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */

  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbxjAvq_NjoBhwAx0Aavut-zV1p0rR5pPsnFHkgmY6zrWVi3sWr876jFL55Z_AloPv8j/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSj0ovpL7uIQAHaStndPrh94SHSFHvpTrjcvnfGzrQNmShwCgFT3HhhfebXXWq8SgRECXXMEvS8thO/pub?gid=0&single=true&output=csv";

  var MOOD_FILTERS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var VALID_MOODS = ["fresh", "sweet", "confident", "romance"];

  var TYPE_LABELS = {
    spray: "สเปรย์ฉีดตัว",
    rollon: "โรลออน"
  };

  /* ---------- Helpers ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatNumber(value) {
    var n = Number(value);
    return isNaN(n) ? String(value) : n.toLocaleString("th-TH");
  }

  /* ==========================================================
     1) product.html
     ========================================================== */

  function initProductPage() {
    var list = document.getElementById("product-list");
    if (!list) return;

    var filterBar = document.getElementById("filter-bar");
    var products = [];
    var currentMood = "all";

    function getMoodFromUrl() {
      var mood = new URLSearchParams(window.location.search).get("mood");
      mood = mood ? mood.toLowerCase() : "all";
      return VALID_MOODS.indexOf(mood) !== -1 ? mood : "all";
    }

    function buildCard(p) {
      var card = el("article", "card");
      card.setAttribute("data-mood", p.mood);

      var media = el("div", "card-media");
      var img = el("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      media.appendChild(img);

      var body = el("div", "card-body");

      var title = el("h3", "card-title");
      var dot = el("span", "mood-dot");
      dot.setAttribute("aria-hidden", "true");
      title.appendChild(dot);
      title.appendChild(document.createTextNode(p.name));

      var metaParts = [TYPE_LABELS[p.type] || p.type];
      if (p.size) metaParts.push(p.size);
      var meta = el("p", "card-meta", metaParts.join(" • "));

      var foot = el("div", "card-foot");
      var price = el("span", "price", formatNumber(p.price));
      price.appendChild(el("small", null, " บาท"));

      // ชื่อสินค้าที่ส่งไปหน้า order (ไม่ต่อไซส์ซ้ำถ้าชื่อมีไซส์อยู่แล้ว)
      var itemName = p.name;
      if (p.size && p.name.indexOf(p.size) === -1) {
        itemName = p.name + " " + p.size;
      }

      var buy = el("a", "btn btn--gold", "สั่งซื้อ");
      buy.href =
        "order.html?item=" + encodeURIComponent(itemName) +
        "&price=" + encodeURIComponent(p.price);

      foot.appendChild(price);
      foot.appendChild(buy);

      body.appendChild(title);
      body.appendChild(meta);
      if (p.description) {
        body.appendChild(el("p", "card-desc", p.description));
      }
      body.appendChild(foot);

      card.appendChild(media);
      card.appendChild(body);
      return card;
    }

    function render() {
      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      list.innerHTML = "";
      list.classList.add("product-grid");

      if (shown.length === 0) {
        list.appendChild(el("p", null, "ไม่พบสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    function updateFilterState() {
      if (!filterBar) return;
      var buttons = filterBar.querySelectorAll(".filter-btn");
      Array.prototype.forEach.call(buttons, function (btn) {
        var active = btn.getAttribute("data-mood") === currentMood;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function buildFilterBar() {
      if (!filterBar) return;
      filterBar.classList.add("filters");
      filterBar.innerHTML = "";

      MOOD_FILTERS.forEach(function (f) {
        var btn = el("button", "filter-btn");
        btn.type = "button";
        btn.setAttribute("data-mood", f.key);

        if (f.key !== "all") {
          var dot = el("span", "mood-dot");
          dot.style.setProperty("--mood", "var(--" + f.key + ")");
          dot.setAttribute("aria-hidden", "true");
          btn.appendChild(dot);
        }
        btn.appendChild(document.createTextNode(f.label));

        btn.addEventListener("click", function () {
          currentMood = f.key;
          updateFilterState();
          render();
        });
        filterBar.appendChild(btn);
      });
    }

    currentMood = getMoodFromUrl();
    buildFilterBar();
    updateFilterState();

    list.appendChild(el("p", null, "กำลังโหลดสินค้า..."));

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        render();
      })
      .catch(function (err) {
        console.error("โหลด products.json ไม่สำเร็จ:", err);
        list.innerHTML = "";
        list.appendChild(
          el(
            "p",
            null,
            "โหลดข้อมูลสินค้าไม่สำเร็จ กรุณาเปิดผ่านเว็บเซิร์ฟเวอร์ (เช่น Live Server) แล้วลองใหม่"
          )
        );
      });
  }

  /* ==========================================================
     2) order.html
     ========================================================== */

  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    // เติม item -> #items และ price -> #total ทันทีที่โหลดหน้า
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    var itemsField = document.getElementById("items");
    var totalField = document.getElementById("total");

    if (itemsField && item !== null) itemsField.value = item;
    if (totalField && price !== null) totalField.value = price;

    function val(id) {
      var node = document.getElementById(id);
      return node ? node.value.trim() : "";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var payload = {
        customerName: val("customerName"),
        contact: val("contact"),
        items: val("items"),
        total: val("total"),
        note: val("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(function () {
          window.location.href = "thankyou.html";
        })
        .catch(function (error) {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================
     3) admin.html
     ========================================================== */

  // parse CSV เอง: รองรับ "..." , "" แทนเครื่องหมายคำพูด และขึ้นบรรทัดใหม่ในช่อง
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    text = text.replace(/^\uFEFF/, "");

    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);

      if (inQuotes) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text.charAt(i + 1) === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function initAdminPage() {
    var table = document.getElementById("ordersTable");
    if (!table) return;

    var tbody = table.querySelector("tbody");
    if (!tbody) {
      tbody = el("tbody");
      table.appendChild(tbody);
    }

    var COLUMNS = 6;

    function showMessage(text) {
      tbody.innerHTML = "";
      var tr = el("tr");
      var td = el("td", null, text);
      td.colSpan = COLUMNS;
      td.style.textAlign = "center";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    function render(rows) {
      // ตัดแถวว่าง
      rows = rows.filter(function (r) {
        return r.some(function (cell) { return cell.trim() !== ""; });
      });

      // ถ้าแถวแรกเป็นหัวคอลัมน์ (ช่องวันเวลาไม่ขึ้นต้นด้วยตัวเลข) ให้ข้าม
      if (rows.length > 0 && !/^\s*\d/.test(rows[0][0] || "")) {
        rows = rows.slice(1);
      }

      if (rows.length === 0) {
        showMessage("ยังไม่มีคำสั่งซื้อ");
        return;
      }

      // Apps Script ต่อแถวใหม่ท้ายชีตเสมอ -> กลับลำดับให้ล่าสุดขึ้นก่อน
      rows.reverse();

      tbody.innerHTML = "";
      rows.forEach(function (r) {
        var tr = el("tr");
        for (var i = 0; i < COLUMNS; i++) {
          var text = r[i] !== undefined && r[i] !== "" ? r[i] : "-";
          if (i === 4 && text !== "-") {
            text = isNaN(Number(text)) ? text : formatNumber(text) + " บาท";
          }
          tr.appendChild(el("td", null, text));
        }
        tbody.appendChild(tr);
      });
    }

    showMessage("กำลังโหลดข้อมูล...");

    // ใส่ตัวเลขท้าย URL กันเบราว์เซอร์ใช้ข้อมูลเก่าจาก cache
    fetch(SHEET_CSV_URL + "&_=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        render(parseCSV(text));
      })
      .catch(function (err) {
        console.error("โหลดข้อมูลคำสั่งซื้อไม่สำเร็จ:", err);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      });
  }

  /* ---------- Init ---------- */

  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
