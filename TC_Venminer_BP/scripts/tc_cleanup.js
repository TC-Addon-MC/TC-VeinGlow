import { world } from "@minecraft/server";
import { TC_CONFIG } from "./tc_config.js";
import { TC_GetLang } from "./tc_lang.js";
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
/**
 * Kiểm tra và báo cáo số lượng Highlight Entity đang tồn tại trên toàn server
 */
export function TC_CheckGlobalHighlights(TC_Player, TC_LangCode = "vi_VN") {
    const TC_TEXT = TC_GetLang(TC_LangCode);
    const TC_Dims = ["overworld", "nether", "the_end"];
    let TC_TotalFound = 0;
    let TC_DetailMsg = "§c[TC-ADMIN] Highlight Report:\n";

    for (const dimId of TC_Dims) {
        try {
            const dim = world.getDimension(dimId);
            const entities = dim.getEntities({ type: TC_CONFIG.HIGHLIGHT_ENTITY });
            if (entities.length > 0) {
                TC_TotalFound += entities.length;
                TC_DetailMsg += `§7- §f${dimId}§7: §6${entities.length}§7 entities.\n`;
            }
        } catch (e) { }
    }

    if (TC_TotalFound === 0) {
        TC_Player.sendMessage("§a[TC-ADMIN] Không phát hiện Entity dư thừa.");
    } else {
        TC_DetailMsg += `§cTổng cộng phát hiện: ${TC_TotalFound} lỗi!\n`;
        TC_DetailMsg += `§7Hãy dùng lệnh: §f/kill @e[type=${TC_CONFIG.HIGHLIGHT_ENTITY}]`;
        TC_Player.sendMessage(TC_DetailMsg);
    }
}