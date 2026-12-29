/**
 * Limits this script to the one Google Sheet it is attached to.
 * @OnlyCurrentDoc
 */

// Saves website applications to this Google Sheet. Setup steps are in README.md.

const SHEET_NAME = "Applications";
const STATUSES = ["New", "Shortlisted", "Contacted", "Accepted", "Declined"];
const ROLES = { reel: "Reel creator", face: "Brand face and voice" };

// [column heading, form field, longest value accepted]
const FIELDS = [
  ["Name", "name", 120],
  ["Email", "email", 200],
  ["WhatsApp", "phone", 30],
  ["City", "city", 120],
  ["Social profile", "social", 300],
  ["Followers", "followers", 40],
  ["Sample reels", "samples", 1500],
  ["Usually makes", "niche", 200],
  ["Rate per reel", "rate", 100],
  ["Video of them speaking", "video", 300],
  ["Languages", "languages", 200],
  ["Monthly pay wanted (trial)", "pay", 100],
  ["Marketing experience", "experience", 2000],
  ["Why this role", "why", 2000]
];
const COMMON = ["name", "email", "phone", "city", "social", "followers"];
const REQUIRED = {
  reel: COMMON.concat(["samples", "niche", "rate"]),
  face: COMMON.concat(["video", "languages", "pay", "experience", "why"])
};
const HEADINGS = ["Application ID", "Received", "Status", "Role"].concat(FIELDS.map((field) => field[0]));

// Run this once from the editor.
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADINGS);
  sheet.getRange(1, 1, 1, HEADINGS.length).setFontWeight("bold").setBackground("#FFBE0B");
  sheet.setFrozenRows(1);
  sheet.hideColumns(1);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sheet.getRange(2, 3, sheet.getMaxRows() - 1, 1).setDataValidation(rule);
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(event.postData.contents);
    if (data.company_fax) return reply({ ok: true }); // hidden field that only bots fill in

    const required = Object.prototype.hasOwnProperty.call(REQUIRED, data.role) && REQUIRED[data.role];
    if (!required) return reply({ ok: false, error: "Unknown role" });
    const missing = required.filter((key) => !String(data[key] || "").trim());
    if (missing.length) return reply({ ok: false, error: "Missing: " + missing.join(", ") });
    const id = String(data.applicationId || "");
    if (!/^[a-z0-9]{8,40}$/.test(id)) return reply({ ok: false, error: "Invalid application ID" });

    lock.waitLock(20000);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) return reply({ ok: false, error: "Run setup first" });

    const rows = sheet.getLastRow() - 1;
    const alreadySaved = rows > 0 && sheet.getRange(2, 1, rows, 1).getValues().some((row) => String(row[0]) === "id-" + id);
    if (!alreadySaved) {
      const answers = FIELDS.map(([, key, limit]) => asText(required.includes(key) ? data[key] : "", limit));
      sheet.appendRow(["id-" + id, new Date(), STATUSES[0], ROLES[data.role]].concat(answers));
      SpreadsheetApp.flush();
    }
    return reply({ ok: true });
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: "Could not save" });
  } finally {
    lock.releaseLock();
  }
}

// The leading apostrophe makes Sheets store the answer as plain text, never as a formula.
function asText(value, limit) {
  const text = String(value || "").trim().slice(0, limit);
  return text ? "'" + text : "";
}

function reply(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
