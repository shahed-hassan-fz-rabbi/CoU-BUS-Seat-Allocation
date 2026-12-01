// =====================================================================
// File 2: seatMapService.js  —  Member 2 (Business Logic)
// FR-G3-01 create, FR-G3-02 edit, FR-G3-03 apply template,
// FR-G3-04 edit guard, FR-G3-05 delete guard, FR-G3-07 trip override
// =====================================================================

const db = require("./seatData");

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  throw err;
}

function hasConfirmedBookings(seatMapId) {
  return false;
}

function isUsedByActiveTrip(seatMapId) {
  return db.sampleTrips.some((t) => db.busSeatMaps[t.busId] === seatMapId);
}

function relabel(map) {
  const seatCols = [...new Set(map.cells.filter((c) => c.type === "SEAT").map((c) => c.col))].sort((a, b) => a - b);
  map.cells.forEach((cell) => {
    if (cell.type === "SEAT") cell.label = String.fromCharCode(65 + seatCols.indexOf(cell.col)) + cell.row;
  });
  map.cells.forEach((c) => {
    if (c.type !== "SEAT") { delete c.label; delete c.category; }
    else if (!c.category) c.category = "GENERAL";
  });
  map.totalSeats = map.cells.filter((c) => c.type === "SEAT").length;
  return map;
}

function findMap(id) {
  const map = db.seatMaps.find((m) => m.id === Number(id));
  if (!map) fail(404, "Seat map টা খুঁজে পাওয়া যায়নি।");
  return map;
}

// ---------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------
function listSeatMaps() {
  return db.seatMaps.map((m) => {
    relabel(m);
    const buses = Object.keys(db.busSeatMaps)
      .filter((b) => db.busSeatMaps[b] === m.id).map(Number);
    return { id: m.id, name: m.name, busColor: m.busColor, rows: m.rows, cols: m.cols,
      isTemplate: m.isTemplate, totalSeats: m.totalSeats, buses };
  });
}

function getSeatMap(id) {
  return relabel(findMap(id));
}

function createSeatMap({ name, rows, cols, aisleCol, isTemplate }) {
  rows = Number(rows); cols = Number(cols);
  if (!name || !name.trim()) fail(400, "Seat map এর একটা নাম দিন।");
  if (!(rows >= 2 && rows <= 20)) fail(400, "Rows 2 থেকে 20 এর মধ্যে হতে হবে।");
  if (!(cols >= 2 && cols <= 8)) fail(400, "Columns 2 থেকে 8 এর মধ্যে হতে হবে।");

  const aisle = aisleCol === "" || aisleCol == null ? -1 : Number(aisleCol);
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let type = "SEAT";
      if (r === 0) type = c === 0 ? "DOOR" : c === cols - 1 ? "DRIVER" : "EMPTY";
      else if (c === aisle) type = "AISLE";
      cells.push({ id: db.newCellId(), row: r, col: c, type });
    }
  }
  const map = { id: db.newSeatMapId(), name: name.trim(), rows, cols,
    isTemplate: !!isTemplate, cells };
  db.seatMaps.push(map);
  return relabel(map);
}

// ---------------------------------------------------------------------
// body: { name?, isTemplate?, cells: [{ id, type, category }] }
// ---------------------------------------------------------------------
function updateSeatMap(id, { name, isTemplate, cells }) {
  const map = findMap(id);

  if (hasConfirmedBookings(map.id)) {
    fail(409, "এই seat map এর trip এ booking আছে, তাই এখন edit করা যাবে না।");
  }

  if (name !== undefined) map.name = String(name).trim() || map.name;
  if (isTemplate !== undefined) map.isTemplate = !!isTemplate;

  (cells || []).forEach((incoming) => {
    const cell = map.cells.find((c) => c.id === incoming.id);
    if (!cell) return;
    if (db.CELL_TYPES.includes(incoming.type)) cell.type = incoming.type;
    if (cell.type === "SEAT" && db.CATEGORIES.includes(incoming.category)) {
      cell.category = incoming.category;
    }
  });
  return relabel(map);
}

function deleteSeatMap(id) {
  const map = findMap(id);
  if (isUsedByActiveTrip(map.id)) {
    fail(409, "এই seat map এখন trip এ ব্যবহার হচ্ছে, তাই delete করা যাবে না।");
  }
  db.seatMaps.splice(db.seatMaps.indexOf(map), 1);
  Object.keys(db.busSeatMaps).forEach((b) => {
    if (db.busSeatMaps[b] === map.id) delete db.busSeatMaps[b];
  });
  return { deleted: map.id };
}

function applyTemplate(id, busIds) {
  const map = findMap(id);
  if (!map.isTemplate) fail(400, "শুধু template হিসেবে save করা seat map apply করা যাবে।");
  if (!Array.isArray(busIds) || busIds.length === 0) fail(400, "অন্তত একটা bus select করুন।");
  busIds.forEach((b) => { db.busSeatMaps[Number(b)] = map.id; });
  return { seatMapId: map.id, appliedTo: busIds.map(Number) };
}

function listBuses() {
  return db.sampleBuses.map((b) => ({ ...b, seatMapId: db.busSeatMaps[b.id] || null }));
}

function getBusSeatMap(busId) {
  const mapId = db.busSeatMaps[Number(busId)];
  if (!mapId) fail(404, "এই bus এ এখনো কোনো seat map দেওয়া হয়নি।");
  return getSeatMap(mapId);
}

function listTrips() {
  return db.sampleTrips.map((t) => ({ ...t, seatMapId: db.busSeatMaps[t.busId] || null }));
}

function findTrip(tripId) {
  const trip = db.sampleTrips.find((t) => t.id === Number(tripId));
  if (!trip) fail(404, "Trip টা খুঁজে পাওয়া যায়নি।");
  return trip;
}

function addOverride(tripId, cellId, reason) {
  findTrip(tripId);
  const exists = db.tripOverrides.find(
    (o) => o.tripId === Number(tripId) && o.cellId === Number(cellId));
  if (!exists) {
    db.tripOverrides.push({ tripId: Number(tripId), cellId: Number(cellId),
      reason: reason || "Out of Service" });
  }
  return getTripSeatMap(tripId);
}

function removeOverride(tripId, cellId) {
  const i = db.tripOverrides.findIndex(
    (o) => o.tripId === Number(tripId) && o.cellId === Number(cellId));
  if (i >= 0) db.tripOverrides.splice(i, 1);
  return getTripSeatMap(tripId);
}

function getTripSeatMap(tripId) {
  const trip = findTrip(tripId);
  const base = getBusSeatMap(trip.busId);
  const overrides = db.tripOverrides.filter((o) => o.tripId === trip.id);

  const cells = base.cells.map((c) => {
    const o = overrides.find((x) => x.cellId === c.id);
    return o ? { ...c, category: "OUT_OF_SERVICE", overridden: true, reason: o.reason } : { ...c };
  });
  return { tripId: trip.id, tripTitle: trip.title, busId: trip.busId,
    seatMapId: base.id, name: base.name, busColor: base.busColor, rows: base.rows, cols: base.cols,
    totalSeats: base.totalSeats, cells };
}

module.exports = {
  hasConfirmedBookings, isUsedByActiveTrip,
  listSeatMaps, getSeatMap, createSeatMap, updateSeatMap, deleteSeatMap,
  applyTemplate, listBuses, getBusSeatMap,
  listTrips, addOverride, removeOverride, getTripSeatMap,
};
