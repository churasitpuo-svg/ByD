/* ==========================================================
   Body Scent — script.js (ใช้ร่วมทุกหน้า)
   ตรวจจาก element ที่มีในหน้านั้น แล้วรันเฉพาะฟังก์ชันที่เกี่ยวข้อง
   - product.html : #product-list (+ #filter-bar)
   - order.html   : #orderForm, #items, #total
   - admin.html   : #ordersTable
   ========================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "bodyScentOrders";

  var MOOD_FILTERS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var MOOD_LABELS = {
    fresh: "Fresh",
    sweet: "Sweet",
    confident: "Confident",
    romance: "Romance"
  };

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

  function formatPrice(value) {
    var n = Number(value);
    return isNaN(n) ? String(value) : n.toLocaleString("th-TH");
  }

  // เติมค่าลง element ได้ทั้ง input/textarea (value) และ element ทั่วไป (textContent)
  function setFieldValue(node, value) {
    if (!node) return;
    if ("value" in node) {
      node.value = value;
    } else {
      node.textContent = value;
    }
  }

  /* ==========================================================
     product.html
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
      return MOOD_LABELS[mood] ? mood : "all";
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

      var desc = el("p", "card-desc", p.description);

      var foot = el("div", "card-foot");
      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", null, " บาท"));

      var itemName = p.size ? p.name + " " + p.size : p.name;
      var buy = el("a", "btn btn--gold", "สั่งซื้อ");
      buy.href =
        "order.html?item=" + encodeURIComponent(itemName) +
        "&price=" + encodeURIComponent(p.price);

      foot.appendChild(price);
      foot.appendChild(buy);

      body.appendChild(title);
      body.appendChild(meta);
      body.appendChild(desc);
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
        if (f.key !== "all") btn.setAttribute("data-mood-color", f.key);

        if (f.key !== "all") {
          var dot = el("span", "mood-dot");
          dot.setAttribute("data-mood", f.key);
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
     order.html
     ========================================================== */

  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsField = document.getElementById("items");
    var totalField = document.getElementById("total");

    // เติม item / price จาก URL ลงทั้งสองช่องเสมอ
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    if (item !== null) setFieldValue(itemsField, item);
    if (price !== null) setFieldValue(totalField, price);

    function readField(name) {
      var field = form.elements[name];
      return field && typeof field.value === "string" ? field.value.trim() : "";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var payload = {
        customerName: readField("customerName"),
        contact: readField("contact"),
        items: readField("items"),
        total: readField("total"),
        note: readField("note"),
        timestamp: new Date().toISOString()
      };

      try {
        var orders = [];
        try {
          var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
          if (Array.isArray(parsed)) orders = parsed;
        } catch (parseErr) {
          orders = [];
        }
        orders.push(payload);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
      } catch (err) {
        console.error("บันทึกคำสั่งซื้อไม่สำเร็จ:", err);
        alert("ไม่สามารถบันทึกคำสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง");
        return;
      }

      window.location.href = "thankyou.html";
    });
  }

  /* ==========================================================
     admin.html
     ========================================================== */

  function initAdminPage() {
    var table = document.getElementById("ordersTable");
    if (!table) return;

    var tbody = table.querySelector("tbody") || table.appendChild(el("tbody"));
    var COLUMNS = 6;

    var orders = [];
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(parsed)) orders = parsed;
    } catch (err) {
      console.error("อ่านข้อมูลคำสั่งซื้อไม่สำเร็จ:", err);
    }

    tbody.innerHTML = "";

    if (orders.length === 0) {
      var emptyRow = el("tr");
      var emptyCell = el("td", null, "ยังไม่มีคำสั่งซื้อ");
      emptyCell.colSpan = COLUMNS;
      emptyCell.style.textAlign = "center";
      emptyRow.appendChild(emptyCell);
      tbody.appendChild(emptyRow);
      return;
    }

    function time(o) {
      var t = new Date(o && o.timestamp).getTime();
      return isNaN(t) ? 0 : t;
    }

    // ล่าสุดขึ้นก่อน
    orders
      .slice()
      .sort(function (a, b) { return time(b) - time(a); })
      .forEach(function (o) {
        var d = new Date(o.timestamp);
        var dateText = isNaN(d.getTime()) ? "-" : d.toLocaleString("th-TH");

        var totalNum = Number(o.total);
        var totalText =
          o.total === "" || o.total === undefined || o.total === null
            ? "-"
            : isNaN(totalNum)
              ? String(o.total)
              : totalNum.toLocaleString("th-TH") + " บาท";

        var cells = [
          dateText,
          o.customerName || "-",
          o.contact || "-",
          o.items || "-",
          totalText,
          o.note || "-"
        ];

        var row = el("tr");
        cells.forEach(function (text) {
          row.appendChild(el("td", null, text));
        });
        tbody.appendChild(row);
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
