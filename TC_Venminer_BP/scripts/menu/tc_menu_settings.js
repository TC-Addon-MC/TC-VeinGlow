import {
  ActionFormData,
  ModalFormData,
  MessageFormData,
} from "@minecraft/server-ui";
import { TC_THEME } from "./tc_ui_theme.js";
import {
  TC_ICONS,
  TC_OUTLINE_STYLES,
  TC_COLORS_LIST_KEY,
  TC_PARTICLE_EFFECTS,
} from "../tc_registry.js";
import { TC_SaveSettings, TC_CONFIG } from "../tc_config.js";
import { TC_GetLang } from "../tc_lang.js";
import * as Factory from "../tc_ui_factory.js";
import { highlightManager } from "../tc_highlight.js";
import { TC_ResetPlayerData } from "../tc_player_manager.js";
import { TC_UpdateHUD, TC_ClearHUD } from "../hud/tc_hud.js";
import { TC_BuildDropdownData } from "../tc_utils.js";
export function TC_RenderSettingsMenu(player, stats) {
  if (!player || !player.isValid) return;

  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();

  Factory.TC_playUISound(player, "open");
  form.title(TC_THEME.menuTitle(L.ui.settings_title));

  form.button(
    TC_THEME.btn(L.ui.outline_config_title, L.ui.outline_config_desc),
    TC_ICONS.outline,
  );

  // Index 1: Interface Settings (Dùng key interface mới)
  form.button(
    TC_THEME.btnEdit(L.ui.btn_interface_title, L.ui.btn_interface_desc),
    TC_ICONS.outlineMenu,
  );
  // Index 2: Sound
  form.button(
    TC_THEME.btn(L.ui.btn_sound_title, L.ui.btn_sound_desc),
    "textures/ui/sound_glyph",
  );

  // Index 3: Reset
  form.button(
    TC_THEME.btnDelete(L.ui.btn_reset_title, L.ui.btn_reset_desc),
    "textures/ui/refresh_light",
  );

  // Index 4: Back
  form.button(TC_THEME.btnBack(L.ui.btn_back), TC_ICONS.back);

  form.show(player).then((res) => {
    if (res.canceled || res.selection === 4) {
      Factory.TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    Factory.TC_playUISound(player, "click");
    switch (res.selection) {
      case 0:
        TC_RenderOutlineSettingsMenu(player, stats);
        break;
      case 1:
        TC_RenderInterfaceMenu(player, stats);
        break; // Gọi menu giao diện mới
      case 2:
        TC_RenderSoundMenu(player, stats);
        break;
      case 3:
        TC_RenderResetConfirmation(player, stats);
        break;
    }
  });
}

export function TC_RenderInterfaceMenu(player, stats) {
  const L = TC_GetLang(stats.language);
  const ui = L.ui;
  const form = new ModalFormData();

  // Khởi tạo mặc định nếu chưa có
  if (!stats.actionBarSettings) {
    stats.actionBarSettings = { percent: true, bar: true, count: true };
  }
  if (!stats.hudSettings) {
    stats.hudSettings = {
      show: true,
      status: true,
      pattern: true,
      activation: true,
      tools: true,
      total: true,
      tips: true,
      name: true,
    };
  }

  Factory.TC_playUISound(player, "open");
  form.title(TC_THEME.menuTitle(ui.interface_config_title));

  // --- PHẦN 1: ACTION BAR ---
  form.toggle(`§l§6> ${ui.outline_show_count}`, {
    defaultValue: stats.actionBarEnabled ?? true,
  });
  form.toggle(`  §7↳ ${ui.show_percent || "Show Percentage"}`, {
    defaultValue: stats.actionBarSettings.percent,
  });
  form.toggle(`  §7↳ ${ui.show_bar || "Show Progress Bar"}`, {
    defaultValue: stats.actionBarSettings.bar,
  });
  form.toggle(`  §7↳ ${ui.show_count || "Show Block Count"}`, {
    defaultValue: stats.actionBarSettings.count,
  });

  form.toggle(`§8--------------------------`, { defaultValue: false });

  // --- PHẦN 2: HUD SIDEBAR ---
  form.toggle(`§l§b${ui.hud_config_show}`, {
    defaultValue: stats.hudSettings.show ?? true,
  });
  // ... (giữ nguyên các toggle HUD bên dưới)
  form.toggle(ui.hud_config_status, { defaultValue: stats.hudSettings.status });
  form.toggle(ui.hud_config_pattern, {
    defaultValue: stats.hudSettings.pattern,
  });
  form.toggle(ui.hud_config_activation, {
    defaultValue: stats.hudSettings.activation,
  });
  form.toggle(ui.hud_config_tools, { defaultValue: stats.hudSettings.tools });
  form.toggle(ui.hud_config_total, { defaultValue: stats.hudSettings.total });
  form.toggle(ui.hud_config_tips, { defaultValue: stats.hudSettings.tips });
  form.toggle(ui.hud_config_name, { defaultValue: stats.hudSettings.name });

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderSettingsMenu(player, stats);
    }

    // Cập nhật Action Bar Settings
    stats.actionBarEnabled = res.formValues[0];
    stats.actionBarSettings = {
      percent: res.formValues[1],
      bar: res.formValues[2],
      count: res.formValues[3],
    };

    // Cập nhật HUD Settings (Index bắt đầu từ 5 do thêm 3 toggle ở trên)
    stats.hudSettings = {
      show: res.formValues[5],
      status: res.formValues[6],
      pattern: res.formValues[7],
      activation: res.formValues[8],
      tools: res.formValues[9],
      total: res.formValues[10],
      tips: res.formValues[11],
      name: res.formValues[12],
    };

    TC_SaveSettings(player, stats);
    player.sendMessage(ui.msg_interface_updated);
    Factory.TC_playUISound(player, "confirm");

    if (!stats.hudSettings.show) TC_ClearHUD(player);
    else TC_UpdateHUD(player, stats);

    TC_RenderSettingsMenu(player, stats);
  });
}
/**
 * MENU OUTLINE: Chỉ còn cài đặt về hình dáng và màu sắc
 */
/**
 * MENU OUTLINE: Quản lý hình dáng, màu sắc và hiệu ứng hạt khi đào
 */

export function TC_RenderOutlineSettingsMenu(player, stats) {
  const L = TC_GetLang(stats.language);
  const ui = L.ui;
  const form = new ModalFormData();

  Factory.TC_playUISound(player, "open");
  form.title(TC_THEME.menuTitle(ui.outline_config_title));

  // ================= PARTICLE =================
  const availableParticles = TC_PARTICLE_EFFECTS.filter(
    (p) => p.id === "none" || !TC_CONFIG.DISABLED_PARTICLES?.includes(p.id),
  );

  const particleDropdown = TC_BuildDropdownData(
    availableParticles,
    stats.particleEffect || "none",
    (id) => {
      const p = availableParticles.find((x) => x.id === id);
      return ui[p?.langKey] || id;
    },
  );

  // ================= STYLE =================
  const styleList = TC_OUTLINE_STYLES.map((s, index) => ({
    id: String(index),
    name: ui[s.langKey]?.[index]?.name || `Style ${index}`,
  }));

  const styleDropdown = TC_BuildDropdownData(
    styleList,
    String(stats.outlineSettings?.styleIndex ?? 0),
    (id) => styleList.find((s) => s.id === id)?.name || id,
  );

  // ================= COLOR =================
  const colorEntries = Object.entries(ui[TC_COLORS_LIST_KEY] || {});
  const colorList = colorEntries.map(([key, value]) => ({
    id: key,
    name: value,
  }));

  const currentColorId = colorList[stats.outlineSettings?.colorIndex ?? 0]?.id;

  const colorDropdown = TC_BuildDropdownData(
    colorList,
    currentColorId,
    (id) => colorList.find((c) => c.id === id)?.name || id,
  );

  // ================= FORM =================

  form.toggle(`${TC_THEME.TXT_LABEL}${ui.outline_enable}`, {
    defaultValue: stats.enableOutline,
  });

  form.dropdown(
    `${TC_THEME.TXT_LABEL}${ui.outline_shape}`,
    styleDropdown.names,
  );

  form.dropdown(`${TC_THEME.TXT_LABEL}${ui.color_select}`, colorDropdown.names);

  form.dropdown(
    `${TC_THEME.TXT_LABEL}${ui.particle_select || "Hiệu ứng khi đào"}`,
    particleDropdown.names,
  );

  form.slider(`${TC_THEME.TXT_LABEL}${ui.color_opacity}`, 10, 100, {
    step: 10,
    defaultValue: stats.outlineSettings?.opacity ?? 100,
  });

  // ================= HANDLE =================

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderSettingsMenu(player, stats);
    }

    const [enabled, styleIdx, colorIdx, particleIdx, opacity] = res.formValues;

    stats.enableOutline = enabled;

    // ===== STYLE =====
    const newStyleId = styleDropdown.data[styleIdx].id;
    const newStyleIndex = parseInt(newStyleId);

    // ===== COLOR =====
    const newColorId = colorDropdown.data[colorIdx].id;
    const newColorIndex = colorList.findIndex((c) => c.id === newColorId);

    // ===== PARTICLE =====
    const newParticleId = particleDropdown.data[particleIdx].id;

    stats.outlineSettings = {
      styleIndex: isNaN(newStyleIndex) ? 0 : newStyleIndex,
      colorIndex: newColorIndex >= 0 ? newColorIndex : 0,
      opacity: opacity,
    };

    stats.particleEffect = newParticleId;

    // ================= SAVE =================
    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");

    if (!enabled) highlightManager.clearHighlights(player);

    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${ui.msg_saved}`);
    TC_RenderSettingsMenu(player, stats);
  });
}

export function TC_RenderResetConfirmation(player, stats) {
  const lang = TC_GetLang(stats.language);
  const ui = lang.ui;
  const confirm = new MessageFormData();
  Factory.TC_playUISound(player, "warning");
  confirm.title("§4⚠ " + (ui.reset_confirm_title || "Reset Confirmation"));
  confirm.body(
    ui.reset_confirm_body ||
      "This will restore all mining settings to default. Total mined stats will be kept. Are you sure?",
  );

  confirm.button2(ui.btn_confirm || "§lConfirm Reset");
  confirm.button1(ui.btn_back || "Cancel");

  confirm.show(player).then((res) => {
    if (res.canceled || res.selection === 0) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderSettingsMenu(player, stats);
    }
    Factory.TC_playUISound(player, "save");
    highlightManager.clearHighlights(player);

    const newStats = TC_ResetPlayerData(player);

    TC_RenderSettingsMenu(player, newStats);
  });
}

/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */

export function TC_RenderSoundMenu(player, stats) {
  const lang = TC_GetLang(stats.language);
  const ui = lang.ui;
  const form = new ModalFormData();
  Factory.TC_playUISound(player, "open");
  form.title(TC_THEME.menuTitle(ui.btn_sound_title));

  form.toggle(`${TC_THEME.TXT_LABEL}${ui.sound_enable}`, {
    defaultValue: stats.soundEnabled ?? true,
  });
  form.slider(`${TC_THEME.TXT_LABEL}${ui.sound_volume}`, 0, 100, {
    step: 10,
    defaultValue: stats.soundVolume ?? 100,
  });

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderSettingsMenu(player, stats);
    }
    const [enabled, volume] = res.formValues;

    stats.soundEnabled = enabled;
    stats.soundVolume = volume;

    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    TC_RenderSettingsMenu(player, stats);
  });
}
