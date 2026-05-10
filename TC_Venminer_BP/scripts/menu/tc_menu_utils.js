import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { TC_GetLang } from "../tc_lang.js";
import {
  TC_ICONS,
  TC_MODE_ORDER,
  TC_MINING_FEATURES,
  TC_PASSIVE_VEINFLOW,
  TC_PARTICLE_EFFECTS,
} from "../tc_registry.js";
import {
  TC_CONFIG,
  TC_SaveGlobalConfig,
  TC_SaveSettings,
} from "../tc_config.js";
import { TC_THEME } from "./tc_ui_theme.js";
import * as Factory from "../tc_ui_factory.js";
import { TC_GetPlayerSettings } from "../tc_player_manager.js";
import { TC_GetAvailableModes } from "./MenuMining/tc_menu_mining_utils.js";
// ===== MENU ADMIN (PHIÊN BẢN ĐÃ XÓA MAX_DISTANCE) =====
export function TC_RenderAdminMenu(player, stats) {
  const settings = TC_GetPlayerSettings(player);
  const lang = TC_GetLang(stats.language);
  const ui = lang.ui;
  const form = new ModalFormData();
  TC_playUISound(player, "open");
  form.title(TC_THEME.menuTitle(ui.admin_title));

  // 1. Số lượng khối tối đa
  form.textField(
    `${TC_THEME.TXT_LABEL}${ui.admin_max_blocks}\n${TC_THEME.TXT_INFO}Now: ${TC_CONFIG.MAX_VEIN_SIZE}`,
    "16 - 99999",
    { defaultValue: String(TC_CONFIG.MAX_VEIN_SIZE) },
  );

  // 2. Độ tiêu hao thức ăn
  form.textField(
    `${TC_THEME.TXT_LABEL}${ui.admin_exhaustion}\n${TC_THEME.TXT_INFO}Now: ${TC_CONFIG.EXHAUSTION_PER_BLOCK}`,
    "0.0 - 2.0",
    { defaultValue: String(TC_CONFIG.EXHAUSTION_PER_BLOCK) },
  );

  // 3. Độ đói tối thiểu
  form.textField(
    `${TC_THEME.TXT_LABEL}${ui.admin_min_hunger}\n${TC_THEME.TXT_INFO}Now: ${TC_CONFIG.MIN_HUNGER_VALUE}`,
    "-1 - 20",
    { defaultValue: String(TC_CONFIG.MIN_HUNGER_VALUE) },
  );

  // 4. Độ trễ phá khối
  form.textField(
    `${TC_THEME.TXT_LABEL}${ui.admin_break_delay}\n${TC_THEME.TXT_INFO}Now: ${TC_CONFIG.BREAK_DELAY}`,
    "0 - 10",
    { defaultValue: String(TC_CONFIG.BREAK_DELAY) },
  );

  // 5. Nam châm hút vật phẩm
  form.toggle(
    `${TC_THEME.TXT_GOLD}${ui.admin_magnet || "Magnet Items"}\n${TC_THEME.TXT_INFO}${ui.desc_magnet || "Hút vật phẩm về vị trí ban đầu"}`,
    { defaultValue: TC_CONFIG.MAGNET_TO_ORIGIN },
  );

  // 6. BẬT/TẮT BẢO VỆ ĐỘ BỀN (MỚI)
  form.toggle(
    `${TC_THEME.TXT_GOLD}${ui.admin_dura_prot || "Protect durability"}\n${TC_THEME.TXT_INFO}${ui.desc_dura_prot || "Prevent tools from breaking due to low durability."}`,
    { defaultValue: TC_CONFIG.DURABILITY_PROTECTION ?? true },
  );

  // 7. NGƯỠNG ĐỘ BỀN TỐI THIỂU (MỚI)
  form.textField(
    `${TC_THEME.TXT_LABEL}${ui.admin_min_dura || "Endurance threshold"}\n${TC_THEME.TXT_INFO}Now: ${TC_CONFIG.MIN_DURABILITY || 5}`,
    "0 - 100",
    { defaultValue: String(TC_CONFIG.MIN_DURABILITY || 5) },
  );

  // --- Toggles cho Mining Modes ---
  TC_MINING_FEATURES.forEach((feature) => {
    const isEnabled = !TC_CONFIG.DISABLED_MODES.includes(feature.id);
    const modeDisplayName = lang.modes?.[feature.id] || feature.id;
    form.toggle(`${TC_THEME.TXT_GOLD}${modeDisplayName}`, {
      defaultValue: isEnabled,
    });
  });

  // --- Toggles cho Passive Features ---
  TC_PASSIVE_VEINFLOW.forEach((p) => {
    const isEnabled = !TC_CONFIG.DISABLED_PASSIVES.includes(p.id);
    const name = lang.ui[p.langKey] || p.id;
    form.toggle(`${TC_THEME.TXT_INFO}${name}`, { defaultValue: isEnabled });
  });

  form.toggle(`§8--------------------------`, { defaultValue: false });
  form.toggle(`§l§b--- Particles (Admin) ---`, { defaultValue: false });

  // --- Toggles cho Particle Effects (MỚI) ---
  TC_PARTICLE_EFFECTS.forEach((p) => {
    if (p.id === "none") return;
    const isEnabled = !TC_CONFIG.DISABLED_PARTICLES?.includes(p.id);
    const name = lang.ui[p.langKey] || p.id;
    form.toggle(
      `${TC_THEME.TXT_GOLD}${name}\n${TC_THEME.TXT_INFO}${lang.ui.admin_allow_particle || "Cho phép sử dụng hiệu ứng này"}`,
      { defaultValue: isEnabled },
    );
  });
  form.show(player).then((res) => {
    if (res.canceled) {
      TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    // Cập nhật destructuring để lấy thêm 2 giá trị mới
    const [maxB, exh, hung, delay, magnet, duraProt, minDura, ...allToggles] =
      res.formValues;

    TC_CONFIG.MAX_VEIN_SIZE = Number(maxB);
    TC_CONFIG.EXHAUSTION_PER_BLOCK = Number(exh);
    TC_CONFIG.MIN_HUNGER_VALUE = Number(hung);
    TC_CONFIG.BREAK_DELAY = Number(delay);
    TC_CONFIG.MAGNET_TO_ORIGIN = magnet;

    // Lưu cấu hình độ bền mới (MỚI)
    TC_CONFIG.DURABILITY_PROTECTION = duraProt;
    TC_CONFIG.MIN_DURABILITY = Number(minDura);

    // Tính toán cắt mảng allToggles để không bị lệch index do các thanh trang trí
    let currentIndex = 0;

    // 1. Mining Modes
    const miningToggles = allToggles.slice(
      currentIndex,
      currentIndex + TC_MINING_FEATURES.length,
    );
    currentIndex += TC_MINING_FEATURES.length;

    // 2. Passives
    const passiveToggles = allToggles.slice(
      currentIndex,
      currentIndex + TC_PASSIVE_VEINFLOW.length,
    );
    currentIndex += TC_PASSIVE_VEINFLOW.length;

    // 3. Bỏ qua 2 toggle trang trí (separator & header)
    currentIndex += 2;

    // 4. Particle Toggles
    const particleEffectsOnly = TC_PARTICLE_EFFECTS.filter(
      (p) => p.id !== "none",
    );
    const particleToggles = allToggles.slice(
      currentIndex,
      currentIndex + particleEffectsOnly.length,
    );

    // Lưu dữ liệu bị khóa
    TC_CONFIG.DISABLED_MODES = TC_MINING_FEATURES.filter(
      (_, i) => !miningToggles[i],
    ).map((f) => f.id);
    TC_CONFIG.DISABLED_PASSIVES = TC_PASSIVE_VEINFLOW.filter(
      (_, i) => !passiveToggles[i],
    ).map((p) => p.id);
    TC_CONFIG.DISABLED_PARTICLES = particleEffectsOnly
      .filter((_, i) => !particleToggles[i])
      .map((p) => p.id);

    TC_SaveGlobalConfig();
    TC_playUISound(player, "save");
    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${ui.admin_msg_saved}`);
    Factory.TC_RenderMenu(player, stats);
  });
}

// ===== MENU CHỌN NGÔN NGỮ =====
export function TC_ShowLanguageMenu(player, stats) {
  const ui = TC_GetLang(stats.language).ui;
  const form = new ActionFormData();
  TC_playUISound(player, "open");

  // Cập nhật danh sách kèm theo key icon tương ứng trong TC_ICONS
  const langs = [
    { c: "vi_VN", n: "Tiếng Việt", i: TC_ICONS.vn },
    { c: "en_US", n: "English", i: TC_ICONS.us }, // Giả định bạn có icon 'us' hoặc 'uk'
    { c: "zh_CN", n: "简体中文", i: TC_ICONS.cn },
    { c: "ja_JP", n: "日本語", i: TC_ICONS.jp },
    { c: "ko_KR", n: "한국어", i: TC_ICONS.kr },
    { c: "fr_FR", n: "Français", i: TC_ICONS.fr },
    { c: "de_DE", n: "Deutsch", i: TC_ICONS.de },
    { c: "it_IT", n: "Italiano", i: TC_ICONS.it },
    { c: "es_MX", n: "Español", i: TC_ICONS.mx },
    { c: "pt_BR", n: "Português", i: TC_ICONS.br },
    { c: "ru_RU", n: "Русский", i: TC_ICONS.ru },
    { c: "tr_TR", n: "Türkçe", i: TC_ICONS.tr },
    { c: "pl_PL", n: "Polski", i: TC_ICONS.pl },
    { c: "th_TH", n: "ไทย", i: TC_ICONS.th },
    { c: "id_ID", n: "Indonesia", i: TC_ICONS.id },
  ];

  form.title(TC_THEME.menuTitle(ui.btn_lang_title));

  // Đổ dữ liệu vào button, sử dụng icon tương ứng (l.i)
  langs.forEach((l) => {
    form.button(TC_THEME.btn(l.n), l.i);
  });

  form.button(TC_THEME.btnBack(ui.btn_back), TC_ICONS.back);

  form.show(player).then((res) => {
    if (res.canceled || res.selection === langs.length) {
      TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    stats.language = langs[res.selection].c;
    stats.isManualLanguage = true;
    TC_SaveSettings(player, stats);
    TC_playUISound(player, "confirm");

    const newLang = TC_GetLang(stats.language);
    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${newLang.ui.msg_saved}`);
    Factory.TC_RenderMenu(player, stats);
  });
}

export function TC_RenderPatternSelectMenu(player, stats) {
  if (!player?.isValid) return;

  const lang = TC_GetLang(stats.language);
  const ui = lang.ui;
  const form = new ActionFormData();

  const availableModes = TC_GetAvailableModes(stats);

  form.title(TC_THEME.menuTitle(ui.btn_select_pattern_title ?? "Select Mining Mode"));

  availableModes.forEach((modeId) => {
    const isCurrent = stats.miningPattern === modeId;
    const modeName = lang.modes?.[modeId] || modeId;
    const modeData = TC_MINING_FEATURES.find((m) => m.id === modeId);
    let iconPath = (modeData && modeData.hasTexture && modeData.icon) ? modeData.icon : TC_ICONS.cycle;

    // Chỉ render nút bình thường vì chắc chắn nó đã được mở khóa
    const btnLabel = isCurrent ? `§d> ${modeName} <` : modeName;
    const btnDesc = isCurrent ? "§a(Selected)" : "";

    form.button(TC_THEME.btn(btnLabel, btnDesc), iconPath);
  });
  // Nút quay lại
  form.button(TC_THEME.btnBack(ui.btn_back), TC_ICONS.back);

  form.show(player).then((res) => {
    if (res.canceled) {
      TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    // Nếu bấm vào nút Back (nút cuối cùng)
    if (res.selection === availableModes.length) {
      TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    // 3. Xử lý khi chọn một mode
    const newMode = availableModes[res.selection];

    stats.miningPattern = newMode;
    TC_SaveSettings(player, stats);

    TC_playUISound(player, "confirm");

    const modeDisplayName = lang.modes?.[newMode] || newMode;
    player.sendMessage(
      `${TC_THEME.TXT_SUCCESS}[VeinFlow] ${ui.lbl_mode}: ${TC_THEME.TXT_VALUE}${modeDisplayName}`,
    );

    // Quay về menu chính sau khi chọn
    Factory.TC_RenderMenu(player, stats);
  });
}
// Trong tc_menu_utils.js
export function TC_CyclePattern(player, stats) {
  if (!player?.isValid) return;

  const lang = TC_GetLang(stats.language);

  // Bước 1: Lấy danh sách đã được lọc qua cả Admin và cá nhân
  const availableModes = TC_GetAvailableModes(stats);

  // Bước 2: Xác định mode hiện tại
  let currentMode = (stats.miningPattern || "standard").toLowerCase();

  // Bước 3: KIỂM TRA QUAN TRỌNG
  // Nếu mode hiện tại KHÔNG còn nằm trong danh sách được phép (do Admin mới khóa)
  // thì ép buộc người chơi về mode đầu tiên (thường là standard)
  if (!availableModes.includes(currentMode)) {
    currentMode = "standard";
  }

  // Bước 4: Tính toán mode tiếp theo trong danh sách rút gọn
  let currentIdx = availableModes.indexOf(currentMode);
  const nextIdx = (currentIdx + 1) % availableModes.length;
  const newMode = availableModes[nextIdx];

  // Bước 5: Cập nhật và lưu
  stats.miningPattern = newMode;
  TC_SaveSettings(player, stats);
  TC_playUISound(player, "tick");
  // Thông báo hiển thị
  const modeDisplayName = lang.modes?.[newMode] || newMode;
  player.sendMessage(
    `${TC_THEME.TXT_INFO}[VeinFlow] ${TC_THEME.TXT_LABEL}${lang.ui.lbl_mode}: ${TC_THEME.TXT_VALUE}${modeDisplayName}`,
  );

  Factory.TC_RenderMenu(player, stats);
}
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */

// ===== HIỂN THỊ THÔNG SỐ (STATS) =====
export function TC_ShowStats(player, stats) {
  TC_playUISound(player, "notify");
  const lang = TC_GetLang(stats.language);
  const ui = lang.ui;

  const msg = [
    TC_THEME.divider(),
    `${TC_THEME.TITLE}${ui.btn_stats_title.toUpperCase()}`, // Giữ tiêu đề hoa cho Style, nhưng nút thì không
    TC_THEME.divider(),
    TC_THEME.line(ui.lbl_user, player.name, TC_THEME.TXT_PLAYER),
    TC_THEME.line(ui.btn_stats_title, stats.totalMined || 0, TC_THEME.TXT_INFO),
    TC_THEME.divider(),
  ].join("\n");

  player.sendMessage(msg);
  Factory.TC_RenderMenu(player, stats);
}
export function TC_playUISound(player, type = "click") {
  const stats = TC_GetPlayerSettings(player);

  // Nếu người chơi tắt âm thanh, thoát hàm luôn
  if (stats && stats.soundEnabled === false) return;
  const sounds = {
    click: { id: "random.click", pitch: 1.0 },
    save: { id: "random.orb", pitch: 1.4 },
    back: { id: "random.pop", pitch: 0.6 },
    error: { id: "note.bass", pitch: 0.5 },

    open: { id: "note.harp", pitch: 1.0 },
    close: { id: "random.pop", pitch: 1.2 },
    hover: { id: "random.click", pitch: 1.8 },
    confirm: { id: "note.pling", pitch: 2.0 },

    enchant: { id: "random.orb", pitch: 1.2 },
    forge: { id: "random.anvil_break", pitch: 0.8 },
    repair: { id: "random.anvil_break", pitch: 1.2 },
    fail: { id: "mob.endermen.hit", pitch: 0.5 },

    levelup: { id: "random.levelup", pitch: 1.0 },
    reward: { id: "random.levelup", pitch: 1.3 },
    equip: { id: "random.pop", pitch: 1.0 },
    deny: { id: "note.snare", pitch: 0.5 },

    notify: { id: "random.orb", pitch: 1.1 },
    warning: { id: "note.pling", pitch: 0.5 },

    tick: { id: "random.click", pitch: 2.0 },
    finish: { id: "random.levelup", pitch: 1.5 },
  };

  const s = sounds[type] || sounds.click;

  const userVolume =
    stats?.soundVolume !== undefined ? stats.soundVolume / 100 : 1.0;

  player.playSound(s.id, {
    pitch: s.pitch,
    volume: 0.5 * userVolume, // Áp dụng âm lượng đã cấu hình
  });
}
