import { world } from "@minecraft/server";
import { TC_GetLang } from "../tc_lang.js";
import { TC_MINING_TOOLS } from "../tc_registry.js";
import { TC_THEME } from "../menu/tc_ui_theme.js";

const OBJ_ID = "tc_vein_hud";

export function TC_InitHUD() {
    let obj = world.scoreboard.getObjective(OBJ_ID);
    if (obj) {
        world.scoreboard.removeObjective(OBJ_ID);
    }
    obj = world.scoreboard.addObjective(OBJ_ID, "§l§bVein§fGlow");
    world.scoreboard.setObjectiveAtDisplaySlot("Sidebar", { objective: obj });
}
// Hàm hỗ trợ ngắt dòng nếu text quá dài
function splitText(text, maxLen = 22) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = "";

    words.forEach(word => {
        if ((currentLine + word).length > maxLen) {
            lines.push(currentLine.trim());
            currentLine = word + " ";
        } else {
            currentLine += word + " ";
        }
    });
    lines.push(currentLine.trim());
    return lines;
}


export function TC_UpdateHUD(player, stats) {
    if (!player?.isValid) return;

    // 1. Nếu HUD bị tắt: Xóa sạch và thoát
    if (stats.hudSettings && stats.hudSettings.show === false) {
        TC_ClearHUD(player);
        return;
    }

    // 2. Kiểm tra nếu Objective chưa tồn tại thì phải khởi tạo lại
    let obj = world.scoreboard.getObjective(OBJ_ID);
    if (!obj) {
        TC_InitHUD();
        obj = world.scoreboard.getObjective(OBJ_ID);
    }
    if (!obj) return;

    // 3. Xóa nội dung cũ để vẽ mới
    const participants = obj.getParticipants();
    for (const participant of participants) {
        obj.removeParticipant(participant);
    }
    const L = TC_GetLang(stats.language);

    // Lấy cài đặt HUD từ stats (mặc định là true nếu chưa có)
    const hudCfg = stats.hudSettings || {
        status: true,
        pattern: true,
        activation: true,
        tools: true,
        total: true,
        tips: true,
        name: true
    };

    const separator = `§r§8${"―".repeat(10)}§r`;
    const newLines = [];

    newLines.push(separator);

    // --- HIỂN THỊ CÓ ĐIỀU KIỆN ---

    // 1. Trạng thái ON/OFF
    if (hudCfg.status) {
        const statusIcon = stats.enabled ? "§a●" : "§c○";
        newLines.push(`${statusIcon} §7${L.ui.lbl_status}: ${stats.enabled ? "§aON" : "§cOFF"}`);
    }

    // 2. Mining Pattern
    if (hudCfg.pattern) {
        let patternName = L.modes?.[stats.miningPattern] || stats.miningPattern;
        newLines.push(`§8» §b${patternName}`);
    }

    // 3. Activation Mode
    if (hudCfg.activation) {
        const actKey = stats.activationMode;
        const activationText = L.mining?.[`act_${actKey}`] ?? L.mining?.[actKey] ?? actKey;
        newLines.push(`§8» §7§f${activationText}`);
        if (stats.requireOffhandActivator) {
            const offhandLabel = L.mining.lbl_offhand_activator || "Offhand";
            newLines.push(`§8» §7${offhandLabel}: §b${stats.offhandActivatorName}`);
        }
    }


    // 4. Tool Filters
    if (hudCfg.tools) {
        const toolStyles = { pickaxe: { short: "P", color: "§b" }, axe: { short: "Ax", color: "§a" }, shovel: { short: "S", color: "§e" }, hoe: { short: "H", color: "§d" } };
        let enabledShorts = [];
        TC_MINING_TOOLS.forEach(tool => {
            if (stats.toolEnabled?.[tool.key]) {
                const style = toolStyles[tool.key] || { short: tool.key.charAt(0).toUpperCase(), color: "§d" };
                enabledShorts.push(`${style.color}${style.short}§r`);
            }
        });
        const filterText = enabledShorts.length > 0 ? enabledShorts.join("§7, ") : (L.ui?.status_off || "OFF");
        newLines.push(`§8» §7${L.mining.step_tools}: ${filterText}`);
    }

    // 5. Total Mined
    if (hudCfg.total) {
        newLines.push(`§6${L.ui.hud_total}: §f${stats.totalMined || 0}`);
    }

    newLines.push(separator);

    // 6. Tips
    if (hudCfg.tips) {
        const tips = L.ui?.tips || [];
        const tipIndex = Math.floor(Date.now() / 20000) % tips.length;
        const rawTip = tips.length > 0 ? tips[tipIndex] : "";
        if (rawTip) {
            newLines.push("§eTip:");
            const wrappedLines = splitText(rawTip, 18);
            wrappedLines.forEach(line => newLines.push(`§7${line}`));
            newLines.push(separator);
        }
    }

    // 7. Player Name
    if (hudCfg.name) {
        newLines.push(`§d${player.name}§r`);
    }

    // Đẩy dữ liệu lên Scoreboard
    let scoreValue = newLines.length;
    for (const lineText of newLines) {
        obj.setScore(lineText, scoreValue--);
    }
}
export function TC_ClearHUD(player) {
    // Xóa thẳng objective để biến mất hoàn toàn khỏi màn hình
    if (world.scoreboard.getObjective(OBJ_ID)) {
        world.scoreboard.removeObjective(OBJ_ID);
    }
}