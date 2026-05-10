import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { TC_THEME } from "./../tc_ui_theme.js";
import {
  TC_MINING_FEATURES,
  TC_ACTIVATION_KEYS,
  TC_PASSIVE_VEINFLOW,
  TC_ICONS,
  TC_UI_SETTING_LIST,
  TC_UNLOCK_REQUIREMENTS
} from "../../tc_registry.js";
import { TC_CONFIG, TC_SaveSettings } from "../../tc_config.js";
import { TC_GetLang } from "../../tc_lang.js";
import * as Factory from "../../tc_ui_factory.js";
import { cleanName } from "./tc_menu_mining_utils.js";
import { TC_BuildDropdownData } from "../../tc_utils.js";
import { TC_RenderFilterAndToolMenu } from "./tc_menu_mining_filters.js";
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
export function TC_RenderMiningManagement(player, stats) {
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ActionFormData().title(
    TC_THEME.menuTitle(lang.mining.title_main),
  );
  Factory.TC_playUISound(player, "open");

  const passiveCount = (stats.passiveVeinFlow || []).length;
  const passiveStatus =
    passiveCount > 0 ? `§a${passiveCount} Active` : "§7None";

  // --- LOGIC XỬ LÝ DỮ LIỆU ---

  let activeModes = null;
  // --- LOGIC XỬ LÝ DỮ LIỆU ---
  if (TC_CONFIG.UNLOCK_MODE == true) {
    activeModes = TC_MINING_FEATURES.filter(
      (f) =>
        !TC_CONFIG.DISABLED_MODES.includes(f.id) &&
        stats.unlockMode.includes(f.id),
    );
  } else {
    activeModes = TC_MINING_FEATURES.filter(
      (f) => !TC_CONFIG.DISABLED_MODES.includes(f.id),
    );
  }
  const activeModesText = activeModes
    .filter((f) => stats[`enable_${f.id}`] ?? true)
    .map((f) => lang.mining[`feat_${f.id}_name`] || f.id)
    .join(", ");

  const hasFeatures = activeModes.length > 0;
  const methodKey = TC_ACTIVATION_KEYS[stats.miningMethod ?? 0];
  const currentMethod = lang.mining[methodKey] || "Unknown";
  const hasTools = Object.values(stats.toolEnabled || {}).some(
    (v) => v === true,
  );

  // --- KHỞI TẠO NỘI DUNG BODY ---
  const bodyContent = [
    TC_THEME.line(
      lang.mining.step_features,
      hasFeatures ? activeModesText : lang.mining.body_all_off,
      TC_THEME.TXT_VALUE,
    ),
    TC_THEME.line(
      lang.mining.step_activation,
      currentMethod,
      TC_THEME.TXT_VALUE,
    ),
  ];

  // KIỂM TRA: Nếu bật yêu cầu vật phẩm tay trái thì mới thêm dòng này vào mảng
  if (stats.requireOffhandActivator) {
    bodyContent.push(
      TC_THEME.line(
        lang.mining.lbl_offhand_activator || "Offhand",
        `§b${stats.offhandActivatorName}`,
        "§f",
      ),
    );
  }

  // Thêm các dòng còn lại
  bodyContent.push(
    TC_THEME.line(
      lang.mining.step_tools,
      hasTools ? lang.mining.state_enabled : lang.mining.state_disabled,
      hasTools ? "§a" : "§c",
    ),
    TC_THEME.line(lang.mining.passive_vein, passiveStatus, "§f"),
    TC_THEME.divider(),
    hasFeatures && hasTools
      ? `§a${lang.mining.status_ok}`
      : `§c${lang.mining.status_warning}`,
  );

  // Gán toàn bộ mảng nội dung vào form (CHỈ GỌI 1 LẦN NÀY)
  form.body(bodyContent.join("\n"));

  // --- NÚT BẤM ---
  form.button(
    TC_THEME.btn(lang.mining.btn_general, lang.mining.btn_general_sub),
    "textures/ui/settings_glyph_color_2x",
  );
  form.button(
    TC_THEME.btnEdit(lang.mining.btn_method, lang.mining.btn_method_sub),
    "textures/ui/gear",
  );
  form.button(
    TC_THEME.btnEdit(
      lang.mining.passive_vein,
      lang.mining.passive_vein_desc || "Upgrade mining skills",
    ),
    "textures/ui/speed_effect",
  );
  form.button(
    TC_THEME.btnEdit(lang.mining.btn_filter, lang.mining.btn_filter_sub),
    "textures/ui/icon_recipe_equipment",
  );
  form.button(
    TC_THEME.btnBack(lang.ui.btn_back, lang.ui.btn_back_desc),
    TC_ICONS.back,
  );

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return;
    }
    if (res.selection === 4) {
      Factory.TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }
    Factory.TC_playUISound(player, "click");
    const menus = [
      TC_RenderGeneralSettings,
      TC_RenderMethodSelection,
      TC_RenderPassiveSettings,
      TC_RenderFilterAndToolMenu,
    ];
    if (menus[res.selection]) menus[res.selection](player, stats);
  });
}
export function TC_RenderGeneralSettings(player, stats, page = 0) {
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();

  Factory.TC_playUISound(player, "open");
  const PER_PAGE = 10;

  // Luôn lấy toàn bộ mode (đã được Admin cho phép) để hiển thị trong bảng cài đặt
  const features = TC_MINING_FEATURES.filter(f => !TC_CONFIG.DISABLED_MODES.includes(f.id));

  const maxPage = Math.ceil(features.length / PER_PAGE) - 1;
  const currentPage = Math.max(0, Math.min(page, maxPage));

  const start = currentPage * PER_PAGE;
  const pageFeatures = features.slice(start, start + PER_PAGE);
  const titleText = `${TC_THEME.menuTitle(lang.mining.title_general)} §8[§f${currentPage + 1}§7/§f${maxPage + 1}§8]`;
  form.title(titleText);

  // --- RENDER TOGGLES ---
  pageFeatures.forEach((feature) => {
    const id = feature.id;
    let name = lang.mining[`feat_${id}_name`] || id;
    let desc = lang.mining[`feat_${id}_desc`] || "";

    // Kiểm tra Unlock
    const reqBlocks = TC_UNLOCK_REQUIREMENTS[id] || 0;
    const isProgressionOn = TC_CONFIG.UNLOCK_MODE === true;
    const currentTotal = stats.totalMined || 0;
    const isUnlocked = !isProgressionOn || currentTotal >= reqBlocks;

    let isEnabled = false;

    if (isProgressionOn) {
      if (isUnlocked) {
        name = `§a ${name}`;
        // Lấy chuỗi lang và thay thế biến {req} và {desc}
        const langStr = lang.mining.req_unlocked || "§e[Required: {req} blocks] §a(Unlocked)\n§7{desc}";
        desc = langStr.replace("{req}", reqBlocks).replace("{desc}", desc);
        isEnabled = stats[`enable_${id}`] !== false;
      } else {
        name = `§8 ${name}`;
        const langStr = lang.mining.req_locked || "§c[Required: {req} blocks] §8(Current: {total})\n§8{desc}";
        desc = langStr.replace("{req}", reqBlocks).replace("{total}", currentTotal).replace("{desc}", desc);
        isEnabled = false;
      }
    } else {
      // Nếu tắt chế độ Cày cuốc
      isEnabled = stats[`enable_${id}`] !== false;
      desc = `§7${desc}`;
    }

    form.toggle(`${TC_THEME.TXT_VALUE}${name}\n${desc}`, {
      defaultValue: isEnabled,
    });
  });

  // --- PAGE NAV ---
  if (maxPage > 0) {
    if (currentPage > 0) {
      form.toggle(`§d« ${lang.ui?.first_page || "Đầu trang"}`, { defaultValue: false });
      form.toggle(`§b◀ ${lang.ui?.prev_page || "Trang trước"}`, { defaultValue: false });
    }
    if (currentPage < maxPage) {
      form.toggle(`§b${lang.ui?.next_page || "Trang sau"} ▶`, { defaultValue: false });
      form.toggle(`§d${lang.ui?.last_page || "Cuối trang"} »`, { defaultValue: false });
    }
  }

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderMiningManagement(player, stats);
    }
    let i = 0;

    // --- LƯU TRẠNG THÁI ---
    pageFeatures.forEach((feature) => {
      const reqBlocks = TC_UNLOCK_REQUIREMENTS[feature.id] || 0;
      const isUnlocked = !TC_CONFIG.UNLOCK_MODE || (stats.totalMined || 0) >= reqBlocks;

      // Nếu người chơi cố tình bật một toggle đang bị khóa, ta ép nó về FALSE
      if (isUnlocked) {
        stats[`enable_${feature.id}`] = res.formValues[i++];
      } else {
        stats[`enable_${feature.id}`] = false;
        i++; // Bỏ qua giá trị res.formValues của toggle này
      }
    });

    // --- HANDLE PAGE BUTTONS ---
    if (maxPage > 0) {
      if (currentPage > 0) {
        const isFirst = res.formValues[i++];
        const isPrev = res.formValues[i++];
        if (isFirst) { Factory.TC_playUISound(player, "click"); return TC_RenderGeneralSettings(player, stats, 0); }
        if (isPrev) { Factory.TC_playUISound(player, "click"); return TC_RenderGeneralSettings(player, stats, currentPage - 1); }
      }
      if (currentPage < maxPage) {
        const isNext = res.formValues[i++];
        const isLast = res.formValues[i++];
        if (isNext) { Factory.TC_playUISound(player, "click"); return TC_RenderGeneralSettings(player, stats, currentPage + 1); }
        if (isLast) { Factory.TC_playUISound(player, "click"); return TC_RenderGeneralSettings(player, stats, maxPage); }
      }
    }

    // --- RESET MODE IF DISABLED ---
    const currentPattern = (stats.miningPattern || "standard").toLowerCase();
    if (stats[`enable_${currentPattern}`] === false && currentPattern !== "standard") {
      stats.miningPattern = "standard";
    }

    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    player.sendMessage(lang.mining.msg_save);
    TC_RenderMiningManagement(player, stats);
  });
}
// Trong tc_menu_mining_main.js

export function TC_RenderMethodSelection(player, stats) {
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();
  Factory.TC_playUISound(player, "open");

  const options = TC_ACTIVATION_KEYS.map((key) => lang.mining[key] || key);
  const currentModeIndex = TC_ACTIVATION_KEYS.indexOf(
    stats.activationMode ?? "act_sneak",
  );

  const dropdown = TC_BuildDropdownData(
    TC_ACTIVATION_KEYS,
    stats.activationMode ?? "act_sneak",
    (id) => lang.mining[id] || id,
  );

  form.title(TC_THEME.menuTitle(lang.mining.title_method || "Activation Mode"));

  // 1. Chọn cách kích hoạt (Sneak, Always...)
  form.dropdown(
    `§7${lang.mining.desc_method || "Choose how to trigger Vein Miner:"}`,
    dropdown.names,
  );

  // 2. PHẦN MỚI: Cài đặt vật phẩm tay trái
  form.toggle(
    `§b${lang.mining.setting_offhand_enable || "Require Offhand Item"}`,
    { defaultValue: stats.requireOffhandActivator ?? false },
  );

  form.textField(
    `§7${lang.mining.setting_offhand_name || "Item Name Required:"}`,
    lang.mining.setting_offhand_placeholder || "Switch",
    { defaultValue: stats.offhandActivatorName ?? "Switch" },
  );

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderMiningManagement(player, stats);
    }

    // Lưu dữ liệu
    stats.activationMode = TC_ACTIVATION_KEYS[res.formValues[0]];
    stats.requireOffhandActivator = res.formValues[1];
    stats.offhandActivatorName = res.formValues[2];

    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    player.sendMessage(`§a${lang.mining.msg_save || "Settings saved!"}`);

    TC_RenderMiningManagement(player, stats);
  });
}

// Thêm vào tc_menu_mining_main.js

export function TC_RenderPassiveSettings(player, stats, page = 0) {
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();
  form.title(TC_THEME.menuTitle(lang.ui.passive_vein || "Passive Skills"));
  Factory.TC_playUISound(player, "open");
  const PER_PAGE = 8; // Số lượng skill mỗi trang

  // Lọc danh sách passive được phép từ Admin
  const allowedPassives = TC_PASSIVE_VEINFLOW.filter(
    (p) => !TC_CONFIG.DISABLED_PASSIVES.includes(p.id),
  );

  const maxPage = Math.ceil(allowedPassives.length / PER_PAGE) - 1;
  const currentPage = Math.max(0, Math.min(page, maxPage));
  const start = currentPage * PER_PAGE;
  const pageItems = allowedPassives.slice(start, start + PER_PAGE);

  // --- RENDER TOGGLES ---
  pageItems.forEach((skill) => {
    const isEnabled = (stats.passiveVeinFlow || []).includes(skill.id);
    const name = lang.mining[skill.langKey] || skill.id;
    const desc = lang.mining[skill.descKey] || "";

    form.toggle(`§b${name}\n§7${desc}`, { defaultValue: isEnabled });
  });

  // --- PHÂN TRANG (Nếu có nhiều hơn 1 trang) ---
  if (maxPage > 0) {
    if (currentPage > 0)
      form.toggle(`§b◀ ${lang.ui?.prev_page || "Previous"}`, {
        defaultValue: false,
      });
    if (currentPage < maxPage)
      form.toggle(`§b${lang.ui?.next_page || "Next"} ▶`, {
        defaultValue: false,
      });
  }

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderMiningManagement(player, stats);
    }
    // Khởi tạo mảng nếu chưa có
    if (!stats.passiveVeinFlow) stats.passiveVeinFlow = [];

    // Tạo bản sao danh sách hiện tại để xử lý logic lưu trữ
    let currentList = [...stats.passiveVeinFlow];
    let i = 0;

    // Cập nhật trạng thái các skill trong trang hiện tại
    pageItems.forEach((skill) => {
      const isChecked = res.formValues[i++];
      const exists = currentList.includes(skill.id);

      if (isChecked && !exists) currentList.push(skill.id);
      else if (!isChecked && exists) {
        currentList = currentList.filter((id) => id !== skill.id);
      }
    });

    stats.passiveVeinFlow = currentList;

    // Xử lý nút chuyển trang
    if (maxPage > 0) {
      if (currentPage > 0 && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderPassiveSettings(player, stats, currentPage - 1);
      }
      if (currentPage < maxPage && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderPassiveSettings(player, stats, currentPage + 1);
      }
    }
    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    player.sendMessage(lang.mining.msg_save);
    TC_RenderMiningManagement(player, stats);
  });
}
