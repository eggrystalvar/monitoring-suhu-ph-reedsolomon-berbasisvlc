import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// 1. GANTI DENGAN KONFIGURASI FIREBASE KAMU
const firebaseConfig = {
  apiKey: "AIzaSyCkMnHU9SeUEvAEVW20Gojd-JCOu4YeWqg",
  databaseURL: "https://eggry-suhu-ph-rs-vlc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "eggry-suhu-ph-rs-vlc"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// 2. FUNGSI PEMBUAT GAUGE (Doughnut Setengah Lingkaran)
function createGauge(ctx, maxVal, color) {
  return new Chart(ctx, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: [0, maxVal],
        backgroundColor: [color, '#e2e8f0'],
        borderWidth: 0
      }]
    },
    options: {
      rotation: -90,
      circumference: 180,
      cutout: '75%',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { tooltip: { enabled: false }, legend: { display: false } }
    }
  });
}

const gaugeSuhu = createGauge(document.getElementById('gaugeSuhu'), 50, '#f97316'); // Maks 50°C
const gaugePh = createGauge(document.getElementById('gaugePh'), 14, '#0ea5e9');     // Maks pH 14

// 3. FUNGSI PEMBUAT LINE CHART
function createLineChart(ctx, label, color) {
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: label,
        data: [],
        borderColor: color,
        backgroundColor: color + '20',
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true } }
    }
  });
}

const chartSuhu = createLineChart(document.getElementById('chartSuhu'), 'Suhu (°C)', '#f97316');
const chartPh = createLineChart(document.getElementById('chartPh'), 'pH Air', '#0ea5e9');
const chartError = createLineChart(document.getElementById('chartError'), 'Error (Byte)', '#ef4444');

function updateLineChart(chart, timeLabel, value) {
  if (chart.data.labels.length >= 15) {
    chart.data.labels.shift();
    chart.data.datasets[0].data.shift();
  }
  chart.data.labels.push(timeLabel);
  chart.data.datasets[0].data.push(value);
  chart.update();
}

// 4. LOGIKA EVALUASI 3 KONDISI STATUS AIR LELE
function updateStatusAir(suhu, ph) {
  const el = document.getElementById('status-air');
  el.className = 'status-indicator';

  // Kondisi 1: Normal / Optimal (Suhu 25-30°C & pH 6.5-8.0)
  if (suhu >= 25 && suhu <= 30 && ph >= 6.5 && ph <= 8.0) {
    el.innerText = "1. NORMAL (Optimal)";
    el.classList.add('status-aman');
  } 
  // Kondisi 3: Bahaya / Kritis (Suhu < 22 atau > 33, atau pH < 5.5 atau > 9.0)
  else if (suhu < 22 || suhu > 33 || ph < 5.5 || ph > 9.0) {
    el.innerText = "3. BAHAYA (Kritis)";
    el.classList.add('status-bahaya');
  } 
  // Kondisi 2: Waspada (Di luar batas optimal tapi belum kritis)
  else {
    el.innerText = "2. WASPADA (Perlu Pantauan)";
    el.classList.add('status-waspada');
  }
}

// 5. LOGIKA EVALUASI 3 KONDISI REED-SOLOMON
function updateStatusRS(rsCode) {
  const el = document.getElementById('status-rs');
  el.className = 'status-indicator';

  if (rsCode === 0) {
    el.innerText = "1. NORMAL (0 Error)";
    el.classList.add('status-aman');
  } else if (rsCode === 1) {
    el.innerText = "2. TERKOREKSI (Error Berhasil Diperbaiki)";
    el.classList.add('status-waspada');
  } else {
    el.innerText = "3. GAGAL DEKODING (Error Melebihi Kapasitas)";
    el.classList.add('status-bahaya');
  }
}

// 6. MENDENGARKAN DATA REAL-TIME DARI FIREBASE
const monitoringRef = ref(db, 'monitoring');
onValue(monitoringRef, (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  // Update status koneksi header
  const connEl = document.getElementById('conn-status');
  connEl.innerText = "Terhubung (Live)";
  connEl.className = "badge status-aman";

  const suhu = parseFloat(data.suhu) || 0;
  const ph = parseFloat(data.ph) || 0;
  const errBytes = parseInt(data.error_bytes) || 0;
  const rsStatus = parseInt(data.rs_status) || 0;
  const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // Update Angka & Gauge
  document.getElementById('val-suhu').innerText = `${suhu.toFixed(1)} °C`;
  gaugeSuhu.data.datasets[0].data = [suhu, Math.max(0, 50 - suhu)];
  gaugeSuhu.update();

  document.getElementById('val-ph').innerText = ph.toFixed(2);
  gaugePh.data.datasets[0].data = [ph, Math.max(0, 14 - ph)];
  gaugePh.update();

  document.getElementById('val-error').innerText = errBytes;

  // Update 3 Kondisi Status
  updateStatusAir(suhu, ph);
  updateStatusRS(rsStatus);

  // Update Grafik Historis
  updateLineChart(chartSuhu, now, suhu);
  updateLineChart(chartPh, now, ph);
  updateLineChart(chartError, now, errBytes);
});