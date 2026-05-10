import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { TC_THEME } from "./tc_ui_theme.js";
import { TC_ICONS, TC_MINING_TOOLS, TC_UNLOCK_REQUIREMENTS } from "../tc_registry.js";
import * as Factory from "../tc_ui_factory.js";
import { TC_GetLang } from "../tc_lang.js";
import { PlayerPermissionLevel } from "@minecraft/server";
import { TC_SaveSettings } from "../tc_config.js";
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
export function TC_RenderMenu(player, stats) {
  if (!player || !player.isValid) return;
  Factory.TC_playUISound(player, "open");

  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();
  form.title(TC_THEME.menuTitle(L.ui.menu_title));

  // 1. Xác định trạng thái chế độ chuyển (Quick vs List)
  const isQuickCycle = stats.quickCycle ?? false;
  const methodStatus = isQuickCycle
    ? L.ui.val_quick_cycle
    : L.ui.val_list_select;

  // --- LOGIC PATTERN & ACTIVATION ---
  const patternName = L.modes?.[stats.miningPattern] ?? stats.miningPattern;
  const actKey = stats.activationMode;
  const activationText =
    L.mining?.[`act_${actKey}`] ?? L.mining?.[actKey] ?? actKey;

  let enabledToolNames = [];
  TC_MINING_TOOLS.forEach((tool) => {
    if (stats.toolEnabled && stats.toolEnabled[tool.key] === true) {
      const translatedName = L.mining?.[tool.langKey] || tool.key;
      enabledToolNames.push(translatedName);
    }
  });

  const hasAnyFilter = enabledToolNames.length > 0;
  const filterText = hasAnyFilter
    ? enabledToolNames.join(", ")
    : L.ui?.status_off || "OFF";
  const filterColor = hasAnyFilter ? TC_THEME.TXT_SUCCESS : TC_THEME.TXT_ERROR;

  // --- NỘI DUNG HIỂN THỊ (BODY) ---
  const bodyLines = [
    TC_THEME.line(L.ui.lbl_user, player.name, TC_THEME.TXT_PLAYER),
    TC_THEME.state(
      L.ui.lbl_status,
      stats.enabled,
      L.ui.status_on,
      L.ui.status_off,
    ),
    TC_THEME.line(L.ui.lbl_mode, patternName, TC_THEME.TXT_INFO),
    TC_THEME.line(L.ui.lbl_switch_method, methodStatus, TC_THEME.TXT_VALUE), // Dùng key lbl_switch_method
    TC_THEME.divider(),
    TC_THEME.line(L.ui.lbl_activation, activationText, TC_THEME.TXT_VALUE),
    TC_THEME.line(L.ui.lbl_filter, filterText, filterColor),
    TC_THEME.divider(),
  ];

  form.body(bodyLines.join("\n"));

  // --- CÁC NÚT BẤM ---

  // Nút 0: Đổi tiêu đề và mô tả dựa trên lang
  const btn0Title = isQuickCycle
    ? L.ui.btn_cycle_title
    : L.ui.btn_select_pattern_title;
  const btn0Desc = isQuickCycle
    ? L.ui.btn_cycle_desc
    : L.ui.btn_select_pattern_desc;
  form.button(TC_THEME.btn(btn0Title, btn0Desc), TC_ICONS.cycle); // Index 0

  form.button(
    TC_THEME.btnEdit(L.ui.btn_tech_title, L.ui.btn_tech_desc),
    TC_ICONS.render,
  ); // Index 1
  form.button(
    TC_THEME.btnEdit(L.ui.btn_visual_title, L.ui.btn_visual_desc),
    TC_ICONS.renderS,
  ); // Index 2
  form.button(
    TC_THEME.btn(L.ui.btn_lang_title, L.ui.btn_lang_desc),
    TC_ICONS.lang,
  ); // Index 3
  form.button(
    TC_THEME.btnHelp(L.ui.btn_stats_title, L.ui.btn_stats_desc),
    TC_ICONS.stats,
  ); // Index 4
  form.button(
    TC_THEME.btnHelp(L.ui.intro_title, "Support & Author Info"),
    TC_ICONS.info,
  ); // Index 5

  // BỔ SUNG: Nút chuyển đổi phương thức (Index 6)
  // Sử dụng màu sắc để làm nổi bật sự khác biệt giữa các chế độ ngay trên nút
  const toggleHint = isQuickCycle
    ? `§e§f${L.ui.val_list_select}`
    : `§e§f${L.ui.val_quick_cycle}`;
  form.button(
    TC_THEME.btn(
      `${L.ui.btn_toggle_mode_title}\n${toggleHint}`,
      L.ui.btn_toggle_mode_desc,
    ),
    "textures/ui/refresh_light",
  );

  // Nút Quay lại (Index 7)
  form.button(
    TC_THEME.btnBack(L.ui.btn_close, L.ui.btn_back ?? ""),
    TC_ICONS.back,
  );

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "close");
      return;
    }

    if (res.selection === 7) {
      Factory.TC_playUISound(player, "back");
      return;
    }

    Factory.TC_playUISound(player, "click");

    switch (res.selection) {
      case 0:
        if (isQuickCycle) {
          Factory.TC_CyclePattern(player, stats);
        } else {
          Factory.TC_RenderPatternSelectMenu(player, stats);
        }
        break;
      case 1:
        Factory.TC_RenderMiningManagement(player, stats);
        break;
      case 2:
        Factory.TC_RenderSettingsMenu(player, stats);
        break;
      case 3:
        Factory.TC_ShowLanguageMenu(player, stats);
        break;
      case 4:
        Factory.TC_ShowStats(player, stats);
        break;
      case 5:
        TC_ShowIntro(player, stats);
        break;
      case 6:
        // Đảo ngược trạng thái
        stats.quickCycle = !isQuickCycle;
        TC_SaveSettings(player, stats);

        // Gửi thông báo đã dịch từ lang.msg
        const updateMsg = stats.quickCycle
          ? L.msg.mode_changed_quick
          : L.msg.mode_changed_list;
        player.sendMessage(updateMsg);

        // Mở lại menu để cập nhật giao diện ngay lập tức
        TC_RenderMenu(player, stats);
        break;
    }
  });
}

export function TC_ShowIntro(player, stats) {
  Factory.TC_playUISound(player, "open");
  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();

  const isAdmin = player.playerPermissionLevel;

  form.title(TC_THEME.menuTitle(L.ui.intro_title));
  form.body(L.ui.intro_content);

  // Nút 0: Donate PayPal
  form.button(
    TC_THEME.btn(L.ui.btn_donate_paypal_title, L.ui.btn_donate_paypal_desc),
    "textures/ui/tc_qr_donate_paypal",
  );

  // Nút 1: Donate VietinBank
  form.button(
    TC_THEME.btn(L.ui.btn_donate_vtn_title, L.ui.btn_donate_vtn_desc),
    "textures/ui/tc_qr_donate_vietinbank",
  );

  // Nút 2: Hướng dẫn sử dụng
  form.button(
    TC_THEME.btn(L.ui.btn_guide_title, L.ui.btn_guide_desc),
    TC_ICONS.info,
  );

  // Bổ sung nút Admin nếu có quyền (Nút 3 nếu là Admin)
  if (isAdmin == 2) {
    form.button(
      TC_THEME.btnEdit(L.ui.admin_title, "Server Settings"),
      TC_ICONS.render,
    );
  }

  // Nút Quay lại (Sẽ là index 3 nếu không phải Admin, index 4 nếu là Admin)
  form.button(TC_THEME.btnBack(L.ui.btn_back), TC_ICONS.back);

  form.show(player).then((res) => {
    if (res.canceled) {
      Factory.TC_playUISound(player, "back");
      return Factory.TC_RenderMenu(player, stats);
    }

    const selection = res.selection;

    // Xử lý các nút chung
    if (selection === 0) {
      Factory.TC_playUISound(player, "confirm");
      player.sendMessage(L.msg.donate_paypal_success);
      return TC_ShowIntro(player, stats);
    }
    if (selection === 1) {
      Factory.TC_playUISound(player, "confirm");
      player.sendMessage(L.msg.donate_vtn_success);
      return TC_ShowIntro(player, stats);
    }
    if (selection === 2) {
      Factory.TC_playUISound(player, "click");
      return TC_RenderTutorial(player, stats);
    }

    // Xử lý logic động cho Admin và Nút Quay lại
    if (isAdmin == 2) {
      if (selection === 3) {
        return Factory.TC_RenderAdminMenu(player, stats);
      }
      if (selection === 4) {
        Factory.TC_playUISound(player, "back");
        return Factory.TC_RenderMenu(player, stats);
      }
    } else {
      if (selection === 3) {
        Factory.TC_playUISound(player, "back");
        return Factory.TC_RenderMenu(player, stats);
      }
    }
  });
}

// tc_menu_main.js
export function TC_RenderTutorial(player, stats) {
  Factory.TC_playUISound(player, "open");
  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();

  form.title(TC_THEME.menuTitle(L.ui.btn_guide_title));

  form.body(L.ui.guide_body || "No guide content available.");

  // Nút quay lại
  form.button(TC_THEME.btnBack(L.ui.btn_back), TC_ICONS.back);

  form.show(player).then(() => {
    Factory.TC_playUISound(player, "back");
    TC_ShowIntro(player, stats);
  });
}
