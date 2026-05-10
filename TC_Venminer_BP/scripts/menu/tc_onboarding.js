import {
  ActionFormData,
  ModalFormData,
  MessageFormData,
} from "@minecraft/server-ui";
import { TC_THEME } from "./tc_ui_theme.js";
import { TC_ICONS, TC_ACTIVATION_KEYS } from "./../tc_registry.js";
import {
  TC_CONFIG,
  TC_SaveGlobalConfig,
  TC_SaveSettings,
} from "../tc_config.js";
import { TC_GetLang } from "./../tc_lang.js";
import * as Factory from "./../tc_ui_factory.js";
import { TC_GetPlayerSettings } from "./../tc_player_manager.js";

/**
 * BƯỚC 1: CHỌN NGÔN NGỮ
 */
export function TC_StartOnboarding(player) {
  const stats = TC_GetPlayerSettings(player);
  const form = new ActionFormData();

  const langs = [
    { c: "vi_VN", n: "Tiếng Việt", i: TC_ICONS.vn },
    { c: "en_US", n: "English", i: TC_ICONS.us },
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

  form.title("§l§6VEINGLOW");
  form.body(TC_GetLang(stats.language).ui.welcome_step1_desc);

  langs.forEach((l) => {
    form.button(TC_THEME.btn(l.n), l.i);
  });

  form.show(player).then((res) => {
    if (res.canceled) return; // Nếu tắt đi thì lần sau vào lại sẽ hiện lại (do chưa set hoàn tất)

    stats.language = langs[res.selection].c;
    stats.isManualLanguage = true;
    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "confirm");

    TC_Step2_Guide(player, stats);
  });
}

/**
 * BƯỚC 2: HƯỚNG DẪN CHI TIẾT
 */
function TC_Step2_Guide(player, stats) {
  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();

  form.title(TC_THEME.menuTitle(L.ui.welcome_step2_title));
  form.body(L.ui.welcome_step2_desc);
  form.button(TC_THEME.btn(L.ui.btn_next_step));

  form.show(player).then((res) => {
    Factory.TC_playUISound(player, "click");
    TC_Step3_BasicSettings(player, stats);
  });
}

/**
 * BƯỚC 3: CÀI ĐẶT CƠ BẢN (Outline, Action Bar, HUD, Activation)
 */
function TC_Step3_BasicSettings(player, stats) {
  const L = TC_GetLang(stats.language);
  const form = new ModalFormData();

  form.title(TC_THEME.menuTitle(L.ui.welcome_step3_title));

  form.toggle(`§b${L.ui.outline_enable}`, {
    defaultValue: stats.enableOutline ?? true,
  });

  form.toggle(
    `§e${L.ui.outline_show_count} (${L.ui.outline_show_count_label})`,
    {
      defaultValue: stats.actionBarEnabled ?? true,
    },
  );

  form.toggle(`§a${L.ui.hud_config_show} (${L.ui.hud_sidebar_label})`, {
    defaultValue: stats.hudSettings?.show ?? true,
  });

  // Activation Method
  const options = TC_ACTIVATION_KEYS.map((key) => L.mining[key] || key);
  const currentIdx = TC_ACTIVATION_KEYS.indexOf(
    stats.activationMode || "act_sneak",
  );

  form.dropdown(`§f${L.mining.desc_method}`, options, {
    defaultValue: currentIdx >= 0 ? currentIdx : 2,
  });

  form.show(player).then((res) => {
    if (res.canceled) return TC_Step2_Guide(player, stats);

    const [outOn, barOn, hudOn, actIdx] = res.formValues;

    // Lưu thông số
    stats.enableOutline = outOn;
    stats.actionBarEnabled = barOn;
    if (!stats.hudSettings)
      stats.hudSettings = {
        status: true,
        pattern: true,
        activation: true,
        tools: true,
        total: true,
        tips: true,
        name: true,
      };

    // Chuyển sang Bước 4 thay vì kết thúc ở đây
    if (player.playerPermissionLevel == 2) {
      stats.hudSettings.show = hudOn;
      stats.activationMode = TC_ACTIVATION_KEYS[actIdx];

      TC_SaveSettings(player, stats);
      Factory.TC_playUISound(player, "click");

      TC_Step4_ModeSelection(player, stats);
    } else {
      stats.hudSettings.show = hudOn;
      stats.activationMode = TC_ACTIVATION_KEYS[actIdx]; // Đánh dấu đã hoàn thành hướng dẫn

      player.setDynamicProperty("tc_onboarding_done", true);

      TC_SaveSettings(player, stats);
      Factory.TC_playUISound(player, "levelup");
      player.sendMessage(L.ui.onboarding_complete);
    }
  });
}

/**
 * BƯỚC 4: LỰA CHỌN CHẾ ĐỘ ĐÀO
 */
function TC_Step4_ModeSelection(player, stats) {
  const L = TC_GetLang(stats.language);
  const form = new ActionFormData();

  // Bạn có thể thêm các key này vào file ngôn ngữ (tc_lang.js) của bạn để hỗ trợ đa ngôn ngữ
  const title = L.ui.welcome_step4_title || "Chế Độ Đào / Mining Mode";
  const bodyText =
    L.ui.welcome_step4_desc ||
    "Bạn muốn trải nghiệm tính năng đào như thế nào?\n(How do you want to experience the mining features?)";
  const btnProgressive =
    L.ui.btn_mode_progressive ||
    "Mở khóa dần từng chế độ\n(Unlock progressively)";
  const btnAllUnlocked =
    L.ui.btn_mode_all || "Đã mở khóa tất cả\n(All modes unlocked)";

  form.title(TC_THEME.menuTitle(title));
  form.body(bodyText);

  // Lựa chọn 1: Mở khóa từng chế độ
  form.button(TC_THEME.btn(btnProgressive));
  // Lựa chọn 2: Mở khóa tất cả
  form.button(TC_THEME.btn(btnAllUnlocked));

  form.show(player).then((res) => {
    // Nếu người chơi bấm nút Back, quay lại Bước 3
    if (res.canceled) return TC_Step3_BasicSettings(player, stats);

    // Xử lý lựa chọn
    if (res.selection === 0) {
      TC_CONFIG.UNLOCK_MODE = true;
    } else if (res.selection === 1) {
      TC_CONFIG.UNLOCK_MODE = false;
    }

    // Đánh dấu đã hoàn thành toàn bộ chuỗi hướng dẫn
    player.setDynamicProperty("tc_onboarding_done", true);

    TC_SaveGlobalConfig();
    TC_SaveSettings(player, stats);
    Factory.TC_playUISound(player, "levelup");

    // Gửi tin nhắn hoàn thành
    player.sendMessage(
      L.ui.onboarding_complete || "§aHoàn tất cài đặt! Chúc bạn chơi vui vẻ.",
    );
  });
}
