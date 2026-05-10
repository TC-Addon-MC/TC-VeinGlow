/**
 * @theme TC_VeinFlow Standard UI - Optimized
 *
 * ===================== QUY TẮC CHUNG =====================
 * 1. Nền button Minecraft luôn là TRẮNG  → chữ chính bắt buộc dùng ĐEN (§0)
 * 2. Tuyệt đối KHÔNG viết IN HOA toàn bộ
 *    ❌ THÊM BLOCK
 *    ✅ Thêm block
 * 3. Button chuẩn dùng 2 dòng:
 *    [Hành động]
 *    [Mô tả xám]
 * 4. Màu sắc chỉ dùng để PHÂN LOẠI HÀNH ĐỘNG, không trang trí
 */

export const TC_THEME = {

    /* ===================================================== */
    /* ================= GLOBAL & COLORS =================== */
    /* ===================================================== */

    TITLE: "§l§6",
    DIVIDER: "§8",

    // Text colors
    TXT_LABEL: "§7",
    TXT_VALUE: "§f",
    TXT_INFO: "§b",
    TXT_PLAYER: "§d",
    TXT_GOLD: "§6",
    TXT_SUCCESS: "§a",
    TXT_ERROR: "§c",

    // Button base colors
    BTN_TEXT: "§0",
    BTN_SUB: "§8",

    BTN_OK: "§2",
    BTN_WARN: "§6",
    BTN_DANGER: "§4",
    BTN_BACK: "§c",
    BTN_HELP: "§3",
    BTN_SPECIAL: "§5",

    BTN_LBL_DEFAULT: "§0",
    BTN_LBL_CONFIRM: "§2",
    BTN_LBL_CANCEL: "§4",
    BTN_LBL_LINK: "§1",
    BTN_LBL_LOCKED: "§8",

    /* ===================================================== */
    /* ================= BUTTON SYSTEM ===================== */
    /* ===================================================== */

    btn(label, desc = "") {
        return `${this.BTN_TEXT}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnEdit(label, desc = "") {
        return `§1${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnAdd(label, desc = "") {
        return `${this.BTN_OK}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnDelete(label, desc = "") {
        return `${this.BTN_DANGER}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnWarn(label, desc = "") {
        return `${this.BTN_WARN}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },
    /**
     * @copyright  (c) 2026 ToanCao. All rights reserved.
     * @author     ToanCao
     * @link       https://www.curseforge.com/members/toancao/projects
     * @contact    likavn1919@gmail.com
     * @license    Individual License
     */
    btnHelp(label, desc = "") {
        return `${this.BTN_HELP}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnConfirm(label, desc = "") {
        return `${this.BTN_LBL_CONFIRM}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnCancel(label, desc) {
        return `${this.BTN_LBL_CANCEL}${label}\n${this.BTN_SUB}${desc}`;
    },

    btnBack(label, desc) {
        return `${this.BTN_BACK}« ${this.BTN_LBL_DEFAULT}${label}${desc ? `\n${this.BTN_SUB}${desc}` : ""}`;
    },

    btnNext(label, desc) {
        return `${this.BTN_LBL_DEFAULT}${label} §1»\n${this.BTN_SUB}${desc}`;
    },

    btnLocked(label, reason) {
        return `${this.BTN_LBL_LOCKED}🔒 ${label}\n§c${reason}`;
    },

    btnSearch(label, hint) {
        return `§1🔍 ${this.BTN_LBL_DEFAULT}${label}\n${this.BTN_SUB}${hint}`;
    },

    btnRefresh(label, desc) {
        return `§1↻ ${this.BTN_LBL_DEFAULT}${label}\n${this.BTN_SUB}${desc}`;
    },

    btnPremium(label, desc) {
        return `§5⭐ ${label}\n§d${desc}`;
    },

    btnHome(label, desc) {
        return `§1🏠 ${this.BTN_LBL_DEFAULT}${label}\n${this.BTN_SUB}${desc}`;
    },

    /* ===================================================== */
    /* ================== SPECIAL STATES =================== */
    /* ===================================================== */

    btnCheck(label, checked, txtOn, txtOff) {
        const icon = checked ? "§2[✔]" : "§8[  ]";
        const stateText = checked ? txtOn : txtOff;
        return `${icon} ${this.BTN_TEXT}${label}\n${this.BTN_SUB}${stateText}`;
    },

    btnToggle(label, enabled, txtOn, txtOff) {
        const icon = enabled ? `${this.BTN_OK}●` : `${this.BTN_DANGER}○`;
        const sub = enabled ? txtOn : txtOff;
        return `${icon} ${this.BTN_TEXT}${label}\n${this.BTN_SUB}${sub}`;
    },

    /* ===================================================== */
    /* ================= TEXT FORMATTERS =================== */
    /* ===================================================== */

    pageHeader(title) {
        return `§8--- ${this.TITLE}${title} §8---`;
    },

    menuTitle(title) {
        return `${this.TITLE}${title}`;
    },

    section(title) {
        return `§b§l> ${title}`;
    },

    divider(len = 26) {
        return `§8${"-".repeat(len)}`;
    },

    line(label, value, valueColor = "§f") {
        return `${this.TXT_LABEL}${label}: ${valueColor}${value}`;
    },

    listItem(text) {
        return `§8 • ${this.TXT_LABEL}${text}`;
    },

    progressBar(current, max, length = 10) {
        const progress = Math.min(Math.max(current / max, 0), 1);
        const filled = Math.round(progress * length);
        const empty = length - filled;
        const color = progress > 0.6 ? "§a" : progress > 0.3 ? "§6" : "§c";
        return `${color}${"■".repeat(filled)}§8${"□".repeat(empty)} §7(${Math.round(progress * 100)}%)`;
    },

    /* ===================================================== */
    /* ===================== STATE TEXT ==================== */
    /* ===================================================== */

    state(label, enabled, txtOn, txtOff) {
        const color = enabled ? this.TXT_SUCCESS : this.TXT_ERROR;
        return `${this.TXT_LABEL}${label}: ${color}${enabled ? txtOn : txtOff}`;
    }
};


