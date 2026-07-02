// ====== STORAGE ======
const STORAGE_KEY = "pollhub_polls_v1";
const VOTED_KEY = "pollhub_voted_v1";

function loadPolls() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function savePolls(polls) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(polls));
}
function loadVoted() {
  try { return JSON.parse(localStorage.getItem(VOTED_KEY)) || {}; }
  catch { return {}; }
}
function saveVoted(v) {
  localStorage.setItem(VOTED_KEY, JSON.stringify(v));
}

let polls = loadPolls();
let votedMap = loadVoted(); // { pollId: [optionIndex,...] }

// ====== TABS ======
document.querySelectorAll(".tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "daftar") renderPollList();
    if (btn.dataset.tab === "statistik") renderStats();
  });
});

// ====== TOAST ======
let toastTimer;
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

// ====== BUAT POLING FORM ======
const optionsList = document.getElementById("optionsList");
const pollType = document.getElementById("pollType");
const optionsWrap = document.getElementById("optionsWrap");

function makeOptionRow(value = "") {
  const row = document.createElement("div");
  row.className = "option-row";
  row.innerHTML = `
    <input type="text" class="opt-input" placeholder="Tulis opsi jawaban..." value="${escapeHtml(value)}">
    <button type="button" class="icon-btn remove-opt" title="Hapus opsi">✕</button>
  `;
  row.querySelector(".remove-opt").addEventListener("click", () => {
    if (optionsList.children.length > 2) row.remove();
    else showToast("Minimal harus ada 2 opsi.");
  });
  return row;
}

function resetOptions() {
  optionsList.innerHTML = "";
  optionsList.appendChild(makeOptionRow());
  optionsList.appendChild(makeOptionRow());
}
resetOptions();

document.getElementById("addOptionBtn").addEventListener("click", () => {
  if (optionsList.children.length >= 10) {
    showToast("Maksimal 10 opsi.");
    return;
  }
  optionsList.appendChild(makeOptionRow());
});

pollType.addEventListener("change", () => {
  optionsWrap.style.display = pollType.value === "rating" ? "none" : "block";
});

document.getElementById("resetFormBtn").addEventListener("click", () => {
  document.getElementById("pollQuestion").value = "";
  pollType.value = "single";
  document.getElementById("pollDuration").value = "0";
  optionsWrap.style.display = "block";
  resetOptions();
});

document.getElementById("createPollBtn").addEventListener("click", () => {
  const question = document.getElementById("pollQuestion").value.trim();
  const type = pollType.value;
  const duration = parseInt(document.getElementById("pollDuration").value, 10);

  if (!question) {
    showToast("Judul/pertanyaan poling wajib diisi.");
    return;
  }

  let options = [];
  if (type === "rating") {
    options = ["⭐ 1", "⭐⭐ 2", "⭐⭐⭐ 3", "⭐⭐⭐⭐ 4", "⭐⭐⭐⭐⭐ 5"];
  } else {
    options = Array.from(optionsList.querySelectorAll(".opt-input"))
      .map(i => i.value.trim())
      .filter(Boolean);
    if (options.length < 2) {
      showToast("Minimal isi 2 opsi jawaban.");
      return;
    }
  }

  const now = Date.now();
  const poll = {
    id: "p_" + now + "_" + Math.floor(Math.random() * 10000),
    question,
    type,
    options,
    votes: new Array(options.length).fill(0),
    createdAt: now,
    expiresAt: duration > 0 ? now + duration * 86400000 : null,
    closedManually: false
  };

  polls.unshift(poll);
  savePolls(polls);
  showToast("Poling berhasil dipublikasikan!");
  document.getElementById("resetFormBtn").click();

  document.querySelector('.tabs button[data-tab="daftar"]').click();
});

// ====== HELPERS ======
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function isPollOpen(poll) {
  if (poll.closedManually) return false;
  if (poll.expiresAt && Date.now() > poll.expiresAt) return false;
  return true;
}

function totalVotes(poll) {
  return poll.votes.reduce((a, b) => a + b, 0);
}

function timeLeftLabel(poll) {
  if (poll.closedManually) return "Ditutup manual";
  if (!poll.expiresAt) return "Tanpa batas waktu";
  const diff = poll.expiresAt - Date.now();
  if (diff <= 0) return "Waktu habis";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `Berakhir dalam ${days} hari ${hours} jam`;
  const mins = Math.floor((diff % 3600000) / 60000);
  return `Berakhir dalam ${hours} jam ${mins} menit`;
}

function typeLabel(type) {
  return { single: "Pilihan Tunggal", multi: "Pilihan Ganda", rating: "Rating" }[type] || type;
}

// ====== RENDER DAFTAR POLING ======
const pollGrid = document.getElementById("pollGrid");
const searchInput = document.getElementById("searchInput");
const filterStatus = document.getElementById("filterStatus");

searchInput.addEventListener("input", renderPollList);
filterStatus.addEventListener("change", renderPollList);

function renderPollList() {
  polls = loadPolls();
  const q = searchInput.value.trim().toLowerCase();
  const status = filterStatus.value;

  let filtered = polls.filter(p => {
    const matchesQuery = p.question.toLowerCase().includes(q);
    const open = isPollOpen(p);
    const matchesStatus = status === "all" || (status === "open" && open) || (status === "closed" && !open);
    return matchesQuery && matchesStatus;
  });

  if (filtered.length === 0) {
    pollGrid.innerHTML = `
      <div class="empty-state">
        <div class="big">📭</div>
        <div>Belum ada poling yang cocok. Yuk buat poling baru di tab "Buat Poling"!</div>
      </div>`;
    return;
  }

  pollGrid.innerHTML = filtered.map(p => renderPollCard(p)).join("");
  attachPollCardEvents();
}

function renderPollCard(poll) {
  const open = isPollOpen(poll);
  const total = totalVotes(poll);
  const userVotes = votedMap[poll.id] || [];
  const hasVoted = userVotes.length > 0;

  const optionsHtml = poll.options.map((opt, i) => {
    const count = poll.votes[i] || 0;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    const votedThis = userVotes.includes(i);
    return `
      <div class="opt-item ${votedThis ? "voted" : ""}" data-poll="${poll.id}" data-opt="${i}">
        <div class="fill" style="width:${pct}%"></div>
        <div class="opt-content">
          <span class="opt-label">${votedThis ? "✅" : ""} ${escapeHtml(opt)}</span>
          <span class="opt-stats">${count} suara · ${pct}%</span>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="poll-card" data-id="${poll.id}">
      <div class="poll-card-head">
        <div>
          <h3>${escapeHtml(poll.question)}</h3>
          <div class="poll-meta">
            <span class="pill ${open ? "open" : "closed"}">${open ? "Berlangsung" : "Ditutup"}</span>
            <span class="pill type">${typeLabel(poll.type)}</span>
            <span>${timeLeftLabel(poll)}</span>
          </div>
          ${poll.type === "multi" ? '<div class="tag-multi">Bisa pilih lebih dari satu opsi</div>' : ""}
        </div>
      </div>
      <div class="opt-list">${optionsHtml}</div>
      <div class="poll-card-foot">
        <span class="total-votes">Total: <strong>${total}</strong> suara</span>
        <div class="foot-actions">
          ${hasVoted && poll.type !== "multi" ? `<button class="btn btn-ghost btn-small revote-btn" data-id="${poll.id}">Ubah pilihan</button>` : ""}
          ${open ? `<button class="btn btn-ghost btn-small close-btn" data-id="${poll.id}">Tutup Poling</button>` : ""}
          <button class="btn btn-danger btn-small delete-btn" data-id="${poll.id}">Hapus</button>
        </div>
      </div>
    </div>`;
}

function attachPollCardEvents() {
  document.querySelectorAll(".opt-item").forEach(el => {
    el.addEventListener("click", () => {
      const pollId = el.dataset.poll;
      const optIdx = parseInt(el.dataset.opt, 10);
      handleVote(pollId, optIdx);
    });
  });

  document.querySelectorAll(".close-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const poll = polls.find(p => p.id === id);
      if (poll) {
        poll.closedManually = true;
        savePolls(polls);
        showToast("Poling ditutup.");
        renderPollList();
      }
    });
  });

  document.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      polls = polls.filter(p => p.id !== id);
      savePolls(polls);
      delete votedMap[id];
      saveVoted(votedMap);
      showToast("Poling dihapus.");
      renderPollList();
    });
  });

  document.querySelectorAll(".revote-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const poll = polls.find(p => p.id === id);
      const prevVotes = votedMap[id] || [];
      prevVotes.forEach(i => { poll.votes[i] = Math.max(0, poll.votes[i] - 1); });
      delete votedMap[id];
      saveVoted(votedMap);
      savePolls(polls);
      showToast("Silakan pilih ulang.");
      renderPollList();
    });
  });
}

function handleVote(pollId, optIdx) {
  const poll = polls.find(p => p.id === pollId);
  if (!poll) return;
  if (!isPollOpen(poll)) {
    showToast("Poling ini sudah ditutup.");
    return;
  }

  const userVotes = votedMap[pollId] || [];

  if (poll.type === "multi") {
    const idx = userVotes.indexOf(optIdx);
    if (idx > -1) {
      userVotes.splice(idx, 1);
      poll.votes[optIdx] = Math.max(0, poll.votes[optIdx] - 1);
    } else {
      userVotes.push(optIdx);
      poll.votes[optIdx] = (poll.votes[optIdx] || 0) + 1;
    }
    votedMap[pollId] = userVotes;
  } else {
    if (userVotes.length > 0) {
      showToast("Kamu sudah memilih. Klik 'Ubah pilihan' untuk mengganti.");
      return;
    }
    poll.votes[optIdx] = (poll.votes[optIdx] || 0) + 1;
    votedMap[pollId] = [optIdx];
    showToast("Suara kamu tercatat, terima kasih!");
  }

  savePolls(polls);
  saveVoted(votedMap);
  renderPollList();
}

// ====== STATISTIK ======
function renderStats() {
  polls = loadPolls();
  const totalPolls = polls.length;
  const openPolls = polls.filter(isPollOpen).length;
  const totalAllVotes = polls.reduce((sum, p) => sum + totalVotes(p), 0);
  const multiCount = polls.filter(p => p.type === "multi").length;

  document.getElementById("statsGrid").innerHTML = `
    <div class="stat-box"><div class="num">${totalPolls}</div><div class="label">Total Poling</div></div>
    <div class="stat-box"><div class="num">${openPolls}</div><div class="label">Sedang Berlangsung</div></div>
    <div class="stat-box"><div class="num">${totalAllVotes}</div><div class="label">Total Suara Masuk</div></div>
    <div class="stat-box"><div class="num">${multiCount}</div><div class="label">Poling Pilihan Ganda</div></div>
  `;

  const popular = [...polls].sort((a, b) => totalVotes(b) - totalVotes(a)).slice(0, 5);
  const popularList = document.getElementById("popularList");
  if (popular.length === 0) {
    popularList.innerHTML = `<div class="empty-state"><div class="big">📊</div>Belum ada data poling.</div>`;
    return;
  }
  popularList.innerHTML = popular.map((p, i) => `
    <div class="opt-item" style="cursor:default">
      <div class="opt-content">
        <span class="opt-label">#${i + 1} ${escapeHtml(p.question)}</span>
        <span class="opt-stats">${totalVotes(p)} suara</span>
      </div>
    </div>
  `).join("");
}

document.getElementById("clearAllBtn").addEventListener("click", () => {
  if (confirm("Yakin ingin menghapus SEMUA data poling? Tindakan ini tidak bisa dibatalkan.")) {
    polls = [];
    votedMap = {};
    savePolls(polls);
    saveVoted(votedMap);
    renderPollList();
    renderStats();
    showToast("Semua data poling telah dihapus.");
  }
});

document.getElementById("exportBtn").addEventListener("click", () => {
  const dataStr = JSON.stringify(loadPolls(), null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "pollhub-data.json";
  a.click();
  URL.revokeObjectURL(url);
  showToast("Data poling diexport.");
});

// ====== SEED CONTOH (hanya jika belum ada data) ======
if (polls.length === 0) {
  const now = Date.now();
  polls = [
    {
      id: "p_seed_1",
      question: "Metode pembelajaran mana yang paling kamu sukai?",
      type: "single",
      options: ["Ceramah", "Diskusi Kelompok", "Praktikum Langsung", "Video Pembelajaran"],
      votes: [4, 9, 15, 7],
      createdAt: now - 3 * 86400000,
      expiresAt: now + 4 * 86400000,
      closedManually: false
    },
    {
      id: "p_seed_2",
      question: "Fitur apa saja yang ingin ditambahkan pada aplikasi kelas?",
      type: "multi",
      options: ["Kuis Interaktif", "Forum Diskusi", "Live Chat", "Rekaman Video"],
      votes: [12, 6, 10, 14],
      createdAt: now - 1 * 86400000,
      expiresAt: null,
      closedManually: false
    },
    {
      id: "p_seed_3",
      question: "Beri rating untuk sesi kelas hari ini",
      type: "rating",
      options: ["⭐ 1", "⭐⭐ 2", "⭐⭐⭐ 3", "⭐⭐⭐⭐ 4", "⭐⭐⭐⭐⭐ 5"],
      votes: [0, 1, 3, 8, 13],
      createdAt: now - 6 * 3600000,
      expiresAt: now + 1 * 86400000,
      closedManually: false
    }
  ];
  savePolls(polls);
}

// ====== INIT ======
renderPollList();
renderStats();
