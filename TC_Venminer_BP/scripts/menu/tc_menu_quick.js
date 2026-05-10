import { ModalFormData } from "@minecraft/server-ui";
import { TC_THEME } from "./tc_ui_theme.js";
import {
  TC_COLORS_LIST_KEY,
  TC_MINING_FEATURES,
  TC_PASSIVE_VEINFLOW,
  TC_ACTIVATION_KEYS, // Import registry phím kích hoạt
} from "../tc_registry.js";
import { TC_CONFIG, TC_SaveSettings } from "../tc_config.js";
import { TC_GetLang } from "../tc_lang.js";
import { TC_GetAvailableModes } from "./MenuMining/tc_menu_mining_utils.js";
import * as Factory from "../tc_ui_factory.js";
import { EquipmentSlot } from "@minecraft/server";
import { TC_BuildDropdownData } from "../tc_utils.js";
import { TC_PARTICLE_EFFECTS, TC_UNLOCK_REQUIREMENTS } from "../tc_registry.js"; // nhớ import

export function TC_RenderQuickMenu(player, stats) {
  Factory.TC_playUISound(player, "open");

  const lang = TC_GetLang(stats.language || "en_US");
  const ui = lang.ui;
  const m = lang.mining;

  if (!stats.outlineSettings) {
    stats.outlineSettings = { colorIndex: 0, opacity: 100 };
  }

  // ================= MODE =================
  const availableModes = TC_GetAvailableModes(stats);

  const modeDropdown = TC_BuildDropdownData(
    availableModes,
    stats.miningPattern || "standard",
    (id) => lang.modes?.[id] || id,
  );

  // ================= COLOR =================
  const colorEntries = Object.entries(ui[TC_COLORS_LIST_KEY] || {});
  const colorList = colorEntries.map(([key, value]) => ({
    id: key,
    name: value,
  }));

  const currentColorId = colorList[stats.outlineSettings.colorIndex ?? 0]?.id;

  const colorDropdown = TC_BuildDropdownData(
    colorList,
    currentColorId,
    (id) => colorList.find((c) => c.id === id)?.name || id,
  );

  // ================= ACTIVATION =================
  const actDropdown = TC_BuildDropdownData(
    TC_ACTIVATION_KEYS,
    stats.activationMode ?? "act_sneak",
    (id) => m[id] || id,
  );

  // ================= QUICK MENU MODE =================
  const quickList = [
    { id: "sneak", name: ui.quick_act_sneak || "Sneak Only" },
    { id: "interact", name: ui.quick_act_interact || "Right Click Only" },
    { id: "both", name: ui.quick_act_both || "Sneak & Right Click" },
  ];

  const quickMap = ["sneak", "interact", "both"];

  const quickDropdown = TC_BuildDropdownData(
    quickList,
    quickMap[stats.quickMenuMode ?? 0],
    (id) => quickList.find((q) => q.id === id)?.name || id,
  );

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
  // ================= UI =================
  const form = new ModalFormData();
  form.title(TC_THEME.menuTitle(ui.quick_title || "Quick Access"));

  form.dropdown(
    `${TC_THEME.TXT_INFO}${ui.quick_mode_select}`,
    modeDropdown.names,
  ); // 0

  form.toggle(`${TC_THEME.TXT_LABEL}${ui.outline_enable}`, {
    defaultValue: stats.enableOutline,
  }); // 1

  form.dropdown(`${TC_THEME.TXT_LABEL}${ui.color_select}`, colorDropdown.names); // 2
  form.dropdown(
    `${TC_THEME.TXT_LABEL}${ui.particle_select || "Hiệu ứng khi đào"}`,
    particleDropdown.names,
  ); // NEW
  form.dropdown(
    `${TC_THEME.TXT_LABEL}${m.title_method || "Mining Method"}`,
    actDropdown.names,
  ); // 3

  form.dropdown(
    `${TC_THEME.TXT_LABEL}${ui.quick_act_title || "Menu Activation"}`,
    quickDropdown.names,
  ); // 4

  // ===== SUB MENU =====
  form.toggle(`§b${m.btn_manage_passive}`, { defaultValue: false }); // 5
  form.toggle(`§6${m.btn_general || "Mining Behaviors"}`, {
    defaultValue: false,
  }); // 6
  form.toggle(`§d${ui.quick_manage_names}`, { defaultValue: false }); // 7
  form.toggle(`§e${ui.quick_open_main}`, { defaultValue: false }); // 8

  // ================= HANDLE =================
  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return;
    }

    const [
      modeIdx, // 0
      outlineOn, // 1
      colorIdx, // 2
      particleIdx, // 3 ✅
      actIdx, // 4 ✅
      quickMenuIdx, // 5 ✅
      goToPassive, // 6
      goToBehaviors, // 7
      goToNames, // 8
      goToMain, // 9
    ] = res.formValues;
    // ===== SAVE =====
    stats.miningPattern = modeDropdown.data[modeIdx].id;
    stats.enableOutline = outlineOn;

    // color index convert lại
    const newColorId = colorDropdown.data[colorIdx].id;
    stats.outlineSettings.colorIndex = colorList.findIndex(
      (c) => c.id === newColorId,
    );

    stats.activationMode = actDropdown.data[actIdx].id;

    stats.quickMenuMode = quickMap.indexOf(quickDropdown.data[quickMenuIdx].id);

    // ================= UPDATE LORE =================
    const equipment = player.getComponent("minecraft:equippable");
    const item = equipment?.getEquipment(EquipmentSlot.Mainhand);

    if (item?.nameTag?.includes("§e[Quick Menu]")) {
      const currentLore = item.getLore();

      const cleanLore = currentLore.filter(
        (line) =>
          !line.includes("§7Open Quick Menu via:") &&
          !line.includes("§8> ") &&
          line !== "§r",
      );

      const instructions = ["§r", "§7Open Quick Menu via:"];

      if (stats.quickMenuMode === 0) {
        instructions.push("§8> §eSneak");
      } else if (stats.quickMenuMode === 1) {
        instructions.push("§8> §aRight Click");
      } else {
        instructions.push("§8> §eSneak §7+ §aRight Click");
      }

      item.setLore([...cleanLore, ...instructions]);
      equipment.setEquipment(EquipmentSlot.Mainhand, item);
    }

    // ================= SAVE =================
    const newParticleId = particleDropdown.data[particleIdx].id;
    stats.particleEffect = newParticleId;
    TC_SaveSettings(player, stats);

    if (goToPassive) {
      Factory.TC_playUISound(player, "click");
      return TC_RenderPassiveSelectMenu(player, stats);
    }

    if (goToBehaviors) {
      Factory.TC_playUISound(player, "click");
      return TC_RenderBehaviorSelectMenu(player, stats);
    }

    if (goToNames) {
      Factory.TC_playUISound(player, "click");
      return TC_RenderNameManager(player, stats);
    }

    if (goToMain) {
      Factory.TC_playUISound(player, "open");
      return Factory.TC_RenderMenu(player, stats);
    }

    Factory.TC_playUISound(player, "save");
    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${ui.msg_saved}`);
  });
}

/**
 * Menu quản lý các tính năng (Behaviors) - Đã đồng bộ Unlock Mode
 */
export function TC_RenderBehaviorSelectMenu(player, stats, page = 0) {
  Factory.TC_playUISound(player, "open");
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();

  const PER_PAGE = 10;
  const features = TC_MINING_FEATURES.filter(
    (f) => !TC_CONFIG.DISABLED_MODES.includes(f.id),
  );

  const maxPage = Math.ceil(features.length / PER_PAGE) - 1;
  const currentPage = Math.max(0, Math.min(page, maxPage));
  const start = currentPage * PER_PAGE;
  const pageFeatures = features.slice(start, start + PER_PAGE);

  const titleText = `${TC_THEME.menuTitle(lang.mining.title_general)} §8[§f${currentPage + 1}§7/§f${maxPage + 1}§8]`;
  form.title(titleText);

  // Render danh sách Toggle cho từng mode (Tích hợp Unlock System)
  pageFeatures.forEach((feature) => {
    const id = feature.id;
    let name = lang.mining[`feat_${id}_name`] || id;
    let desc = lang.mining[`feat_${id}_desc`] || "";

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
      isEnabled = stats[`enable_${id}`] !== false;
      desc = `§7${desc}`;
    }

    form.toggle(`${TC_THEME.TXT_VALUE}${name}\n${desc}`, { defaultValue: isEnabled });
  });

  if (maxPage > 0) {
    if (currentPage > 0)
      form.toggle(`§b◀ ${lang.ui.prev_page || "Trang trước"}`, { defaultValue: false });
    if (currentPage < maxPage)
      form.toggle(`§b${lang.ui.next_page || "Trang sau"} ▶`, { defaultValue: false });
  }

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderQuickMenu(player, stats);
    }

    let i = 0;

    // Lưu cấu hình có kiểm tra Unlock
    pageFeatures.forEach((feature) => {
      const reqBlocks = TC_UNLOCK_REQUIREMENTS[feature.id] || 0;
      const isUnlocked = !TC_CONFIG.UNLOCK_MODE || (stats.totalMined || 0) >= reqBlocks;

      // Không cho phép bật chế độ đang bị khóa
      if (isUnlocked) {
        stats[`enable_${feature.id}`] = res.formValues[i++];
      } else {
        stats[`enable_${feature.id}`] = false;
        i++;
      }
    });

    // Xử lý chuyển trang
    if (maxPage > 0) {
      if (currentPage > 0 && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderBehaviorSelectMenu(player, stats, currentPage - 1);
      }
      if (currentPage < maxPage && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderBehaviorSelectMenu(player, stats, currentPage + 1);
      }
    }

    // Nếu người chơi tắt mode hiện tại đang dùng, đưa về standard
    const currentPattern = (stats.miningPattern || "standard").toLowerCase();
    if (stats[`enable_${currentPattern}`] === false && currentPattern !== "standard") {
      stats.miningPattern = "standard";
    }

    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${lang.mining.msg_save}`);
    TC_RenderQuickMenu(player, stats);
  });
}

export function TC_RenderPassiveSelectMenu(player, stats, page = 0) {
  Factory.TC_playUISound(player, "open");
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();
  form.title(TC_THEME.menuTitle(lang.mining.quick_passive_title));

  const allowedPassives = TC_PASSIVE_VEINFLOW.filter(
    (p) => !TC_CONFIG.DISABLED_PASSIVES.includes(p.id),
  );

  const PER_PAGE = 8;
  const maxPage = Math.ceil(allowedPassives.length / PER_PAGE) - 1;
  const currentPage = Math.max(0, Math.min(page, maxPage));
  const pageItems = allowedPassives.slice(
    currentPage * PER_PAGE,
    (currentPage + 1) * PER_PAGE,
  );

  pageItems.forEach((skill) => {
    const isEnabled = (stats.passiveVeinFlow || []).includes(skill.id);
    const name = lang.mining[skill.langKey] || skill.id;
    const desc = lang.mining[skill.descKey] || "";
    form.toggle(`§b${name}\n§7${desc}`, { defaultValue: isEnabled });
  });

  if (maxPage > 0) {
    if (currentPage > 0)
      form.toggle(`§b◀ ${lang.ui.prev_page}`, { defaultValue: false });
    if (currentPage < maxPage)
      form.toggle(`§b${lang.ui.next_page} ▶`, { defaultValue: false });
  }

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderQuickMenu(player, stats);
    }
    if (!stats.passiveVeinFlow) stats.passiveVeinFlow = [];
    let currentList = [...stats.passiveVeinFlow];
    let i = 0;

    pageItems.forEach((skill) => {
      const isChecked = res.formValues[i++];
      const exists = currentList.includes(skill.id);
      if (isChecked && !exists) currentList.push(skill.id);
      else if (!isChecked && exists)
        currentList = currentList.filter((id) => id !== skill.id);
    });

    stats.passiveVeinFlow = currentList;

    if (maxPage > 0) {
      if (currentPage > 0 && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderPassiveSelectMenu(player, stats, currentPage - 1);
      }
      if (currentPage < maxPage && res.formValues[i++] === true) {
        Factory.TC_playUISound(player, "click");
        return TC_RenderPassiveSelectMenu(player, stats, currentPage + 1);
      }
    }

    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    player.sendMessage(`${TC_THEME.TXT_SUCCESS}${lang.mining.msg_save}`);
    TC_RenderQuickMenu(player, stats);
  });
}

export function TC_RenderNameManager(player, stats) {
  Factory.TC_playUISound(player, "open");
  const lang = TC_GetLang(stats.language || "en_US");
  const form = new ModalFormData();
  if (!stats.quickMenuNames) stats.quickMenuNames = ["quickVen"];

  form.title(TC_THEME.menuTitle(lang.ui.quick_manage_names));
  form.textField(
    `${TC_THEME.TXT_LABEL}${lang.ui.quick_name_desc}`,
    "quickVen, miner...",
    { defaultValue: stats.quickMenuNames.join(", ") },
  );

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return TC_RenderQuickMenu(player, stats);
    }
    stats.quickMenuNames = res.formValues[0]
      .split(",")
      .map((n) => n.trim())
      .filter((n) => n !== "");
    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "save");
    TC_RenderQuickMenu(player, stats);
  });
}