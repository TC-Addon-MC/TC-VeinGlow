/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { TC_THEME } from "./../tc_ui_theme.js";
import {
    TC_MINING_TOOLS,
    MASTER_LIBRARY,
    TC_ICONS,
    TC_PRIORITY_LIBRARY
} from "../../tc_registry.js";
import { TC_SaveSettings } from "../../tc_config.js";
import { TC_GetLang } from "../../tc_lang.js";
import { cleanName } from "./tc_menu_mining_utils.js";
import { TC_RenderMiningManagement } from "./tc_menu_mining_main.js";
import * as Factory from "../../tc_ui_factory.js";
function ensureStructure(stats) {
    if (!stats.toolEnabled) stats.toolEnabled = {};
    if (!stats.filter) stats.filter = {};

    TC_MINING_TOOLS.forEach(t => {
        const isAllTool = (t.key === "all");

        // Mặc định: Chỉ 'all' là true, còn lại là false
        if (stats.toolEnabled[t.key] === undefined) {
            stats.toolEnabled[t.key] = isAllTool;
        }

        if (!stats.filter[t.key]) stats.filter[t.key] = {};

        // Mặc định: 'all' quét tất cả (__allBlock = true), dụng cụ khác phải tự chỉnh (__allBlock = false)
        if (stats.filter[t.key].__allBlock === undefined) {
            stats.filter[t.key].__allBlock = isAllTool;
        }
    });
}

export function TC_RenderFilterAndToolMenu(player, stats) {
    const lang = TC_GetLang(stats.language || "en_US");
    const form = new ActionFormData();
    ensureStructure(stats);
    Factory.TC_playUISound(player, "open");
    form.title(TC_THEME.menuTitle(lang.mining.title_filter));
    form.body(lang.mining.desc_filter);

    TC_MINING_TOOLS.forEach(t => {
        const isEnabled = stats.toolEnabled[t.key];
        const toolDisplayName = lang.mining[t.langKey] || cleanName(t.key);
        form.button(
            TC_THEME.btn(
                `${toolDisplayName} ${isEnabled ? "§a[ON]" : "§c[OFF]"}`,
                lang.mining.btn_tool_config
            )
        );
    });

    form.button(TC_THEME.btnBack(lang.ui.btn_back), TC_ICONS.back);

    form.show(player).then(res => {
        if (res.canceled) {
            Factory.TC_playUISound(player, "back");
            return;
        }
        if (res.selection === TC_MINING_TOOLS.length) {
            Factory.TC_playUISound(player, "back");
            return TC_RenderMiningManagement(player, stats);
        }
        // Âm thanh khi chọn một dụng cụ cụ thể
        Factory.TC_playUISound(player, "click");
        TC_RenderBlockSubMenu(player, stats, TC_MINING_TOOLS[res.selection].key);
    });
}

export function TC_RenderBlockSubMenu(player, stats, toolKey) {
    const lang = TC_GetLang(stats.language || "en_US");
    const form = new ActionFormData();
    const isAllTool = toolKey === "all";
    const isToolEnabled = stats.toolEnabled[toolKey];
    const isAllMode = stats.filter[toolKey].__allBlock ?? false;
    Factory.TC_playUISound(player, "open");
    form.title(TC_THEME.menuTitle(`${lang.mining.title_sub_filter} ${cleanName(toolKey)}`));

    // Fix lỗi hiển thị undefined
    let statusText = isToolEnabled ? "§a[ACTIVATED]" : "§c[DEACTIVATED]";

    if (isAllTool) {
        const modeLabel = isAllMode
            ? (lang.mining.status_mode_all || "Mode: All Blocks")
            : (lang.mining.status_mode_filter || "Mode: Filtered");
        statusText += ` ${modeLabel}`;
    } else {
        // Với dụng cụ thường, không hiện mode all/filter để tránh nhầm lẫn
        statusText += ` ${lang.mining.status_mode_tool || "Custom Filter"}`;
    }

    form.body(`${statusText}\n${TC_THEME.divider()}`);

    const actions = [];

    // Nút Bật/Tắt riêng biệt cho từng Tool
    actions.push(() => {
        stats.toolEnabled[toolKey] = !isToolEnabled;
        TC_SaveSettings(player, stats);
        Factory.TC_playUISound(player, "save");
        TC_RenderBlockSubMenu(player, stats, toolKey);
    });
    form.button(
        TC_THEME.btnToggle(
            lang.mining.btn_tool_toggle || "Toggle Tool",
            isToolEnabled,
            lang.mining.state_on_simple,
            lang.mining.state_off_simple
        ),
        TC_ICONS.power
    );

    // Chỉ dụng cụ "All" mới có quyền chuyển đổi quét toàn bộ hoặc quét theo lọc
    if (isAllTool) {
        actions.push(() => {
            stats.filter["all"].__allBlock = !isAllMode;
            TC_SaveSettings(player, stats);
            Factory.TC_playUISound(player, "save");
            TC_RenderBlockSubMenu(player, stats, toolKey);
        });
        form.button(
            TC_THEME.btnToggle(
                lang.mining.btn_mode_all,
                isAllMode,
                lang.mining.state_on_simple,
                lang.mining.state_off_simple
            ),
            TC_ICONS.cycle
        );
    }

    actions.push(() => TC_RenderQuickList(player, stats, toolKey));
    form.button(
        TC_THEME.btn(lang.mining.btn_quick, lang.mining.btn_quick_sub),
        "textures/ui/icon_multiplayer"
    );

    actions.push(() => TC_RenderAddBlockCategory(player, stats, toolKey));
    form.button(
        TC_THEME.btnAdd(lang.mining.btn_add, lang.mining.btn_add_sub),
        "textures/ui/plus"
    );

    actions.push(() => TC_RenderDeleteBlockCategory(player, stats, toolKey));
    form.button(
        TC_THEME.btnDelete(lang.mining.btn_del, lang.mining.btn_del_sub),
        "textures/ui/minus"
    );

    actions.push(() => {
        Factory.TC_playUISound(player, "back");
        TC_RenderFilterAndToolMenu(player, stats);
    });
    form.button(TC_THEME.btnBack(lang.ui.btn_back), TC_ICONS.back);

    form.show(player).then(res => {
        if (res.canceled) {
            Factory.TC_playUISound(player, "back");
            return;
        }
        if (actions[res.selection]) actions[res.selection]();
    });
}

function TC_RenderQuickList(player, stats, toolKey) {
    const lang = TC_GetLang(stats.language || "en_US");
    const quickBlocks = TC_PRIORITY_LIBRARY[toolKey] || TC_PRIORITY_LIBRARY["all"];
    const form = new ModalFormData();
    Factory.TC_playUISound(player, "open");
    form.title(TC_THEME.menuTitle(lang.mining.title_quick));

    quickBlocks.forEach(id => {
        form.toggle(
            `${TC_THEME.TXT_INFO}${cleanName(id)}`,
            { defaultValue: stats.filter[toolKey][id] ?? false }
        );
    });

    form.show(player).then(res => {
        if (res.canceled) {
            Factory.TC_playUISound(player, "back");
            return TC_RenderBlockSubMenu(player, stats, toolKey);
        }
        let hasActive = false;
        quickBlocks.forEach((id, i) => {
            const val = res.formValues[i];
            stats.filter[toolKey][id] = val;
            if (val) hasActive = true;
        });

        // Nếu người chơi chọn block thủ công cho 'all', tự động tắt chế độ quét mọi thứ
        if (hasActive && toolKey === "all") {
            stats.filter["all"].__allBlock = false;
        }

        TC_SaveSettings(player, stats);
        Factory.TC_playUISound(player, "save");
        TC_RenderBlockSubMenu(player, stats, toolKey);
    });
}

function TC_RenderAddBlockCategory(player, stats, toolKey) {
    const lang = TC_GetLang(stats.language || "en_US");
    const form = new ActionFormData();
    const categories = Object.keys(MASTER_LIBRARY);
    Factory.TC_playUISound(player, "open");
    form.title(TC_THEME.menuTitle(lang.mining.title_lib));

    categories.forEach(catKey => {
        form.button(
            TC_THEME.btn(
                lang.mining[catKey] || cleanName(catKey),
                lang.mining.btn_add_sub
            )
        );
    });

    form.button(TC_THEME.btnBack(lang.ui.btn_back), TC_ICONS.back);

    form.show(player).then(res => {
        if (res.canceled || res.selection === categories.length) {
            Factory.TC_playUISound(player, "back");
            return TC_RenderBlockSubMenu(player, stats, toolKey);
        }
        Factory.TC_playUISound(player, "click");
        const selectedCat = categories[res.selection];
        TC_RenderAddBlockFromList(
            player,
            stats,
            toolKey,
            MASTER_LIBRARY[selectedCat],
            lang.mining[selectedCat] || cleanName(selectedCat)
        );
    });
}

function TC_RenderAddBlockFromList(player, stats, toolKey, blockList, catName) {
    const lang = TC_GetLang(stats.language || "en_US");
    const form = new ModalFormData();
    Factory.TC_playUISound(player, "open");
    form.title(TC_THEME.section(catName));

    blockList.forEach(id => {
        form.toggle(
            cleanName(id),
            { defaultValue: stats.filter[toolKey][id] ?? false }
        );
    });

    form.show(player).then(res => {
        if (res.canceled) {
            Factory.TC_playUISound(player, "back"); return TC_RenderAddBlockCategory(player, stats, toolKey);
        }
        let hasActive = false;
        blockList.forEach((id, i) => {
            const val = res.formValues[i];
            stats.filter[toolKey][id] = val;
            if (val) hasActive = true;
        });

        if (hasActive && toolKey === "all") {
            stats.filter["all"].__allBlock = false;
        }

        TC_SaveSettings(player, stats);
        Factory.TC_playUISound(player, "save");
        TC_RenderAddBlockCategory(player, stats, toolKey);
    });
}

function TC_RenderDeleteBlockCategory(player, stats, toolKey) {
    const lang = TC_GetLang(stats.language || "en_US");
    const activeBlocks = Object.keys(stats.filter[toolKey])
        .filter(id => id !== "__allBlock" && stats.filter[toolKey][id] === true);
    Factory.TC_playUISound(player, "open");
    if (activeBlocks.length === 0) {
        player.sendMessage(lang.mining.msg_no_active);
        return TC_RenderBlockSubMenu(player, stats, toolKey);
    }

    const categories = Object.keys(MASTER_LIBRARY);
    const validCats = categories.filter(cat =>
        MASTER_LIBRARY[cat].some(id => activeBlocks.includes(id))
    );

    const form = new ActionFormData();
    form.title(TC_THEME.menuTitle(lang.mining.title_delete_group));

    validCats.forEach(cat => {
        const count = MASTER_LIBRARY[cat]
            .filter(id => activeBlocks.includes(id)).length;
        form.button(
            TC_THEME.btn(
                lang.mining[cat] || cleanName(cat),
                lang.mining.lbl_active_count.replace("{count}", count)
            )
        );
    });

    form.button(TC_THEME.btnBack(lang.ui.btn_back), TC_ICONS.back);

    form.show(player).then(res => {
        if (res.canceled || res.selection === validCats.length) {
            Factory.TC_playUISound(player, "back");
            return TC_RenderBlockSubMenu(player, stats, toolKey);
        }
        const selectedCat = validCats[res.selection];
        Factory.TC_playUISound(player, "click");
        const blocksInCat = MASTER_LIBRARY[selectedCat]
            .filter(id => activeBlocks.includes(id));

        TC_RenderDeleteBlockList(
            player,
            stats,
            toolKey,
            blocksInCat,
            lang.mining[selectedCat] || cleanName(selectedCat)
        );
    });
}

function TC_RenderDeleteBlockList(player, stats, toolKey, blocks, title) {
    const lang = TC_GetLang(stats.language || "en_US");
    const form = new ModalFormData();
    Factory.TC_playUISound(player, "open");
    form.title(
        TC_THEME.section(lang.mining.title_delete_list + " " + title)
    );

    blocks.forEach(id => {
        form.toggle(
            `${TC_THEME.TXT_LABEL}${lang.mining.lbl_delete_tag}: ${TC_THEME.TXT_VALUE}${cleanName(id)}`,
            { defaultValue: true }
        );
    });

    form.show(player).then(res => {
        if (res.canceled) {
            Factory.TC_playUISound(player, "back"); return TC_RenderBlockSubMenu(player, stats, toolKey);
        }
        blocks.forEach((id, i) => {
            if (res.formValues[i] === false) {
                delete stats.filter[toolKey][id];
            }
        });

        const remaining = Object.keys(stats.filter[toolKey])
            .filter(k => k !== "__allBlock" && stats.filter[toolKey][k] === true);

        // Nếu xóa hết block lọc của 'all', tự động quay về chế độ quét tất cả
        if (remaining.length === 0 && toolKey === "all") {
            stats.filter[toolKey].__allBlock = true;
        }

        TC_SaveSettings(player, stats);
        Factory.TC_playUISound(player, "save");
        TC_RenderBlockSubMenu(player, stats, toolKey);
    });
}