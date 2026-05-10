
export * from "./handlers/tc_core_handler.js";
export * from "./handlers/tc_validation_handler.js";
export * from "./handlers/tc_tool_handler.js";
export * from "./handlers/tc_special_handler.js";
// ==========================================
// MỤC LỤC (TABLE OF CONTENTS)
// 1. TC_RunChainBreak2: Điểm bắt đầu và khởi tạo session
// 2. TC_ProcessMiningStep: Vòng lặp xử lý tiến trình (Batching & Delay)
// 3. TC_ExecuteSingleBreak: Logic phá khối chi tiết & Check trồng cây
// 4. TC_ValidateMining: Kiểm tra điều kiện (Đói, Công cụ, Khối cho phép)
// 5. TC_CheckModeActive: Kiểm tra chế độ kích hoạt (Sneak, Tool, Always)
// 6. TC_HandleDurability: Xử lý độ bền và hỏng công cụ
// 7. TC_FinishMining / TC_StopMining: Dọn dẹp session và thông báo
// 8. TC_PlantSaplingSmart_v2 / findPlantSpot: Logic trồng lại cây tự động
// 9. TC_StartInstantLiquidVein / TC_SpawnBucketsDelayed: Logic đào chất lỏng
// ==========================================

/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
