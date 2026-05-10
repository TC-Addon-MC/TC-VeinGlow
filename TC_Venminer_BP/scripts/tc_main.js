import {
  world, // Add this
  system,
  EquipmentSlot, // Add this (needed for line 128 and 191)
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus as Status,
  Player,
  ItemStack,
} from "@minecraft/server";
import {
  TC_CONFIG,
  TC_InitializeConfig,
  TC_SaveSettings,
} from "./tc_config.js";
import { TC_CheckGlobalHighlights } from "./tc_cleanup.js";
import { TC_RenderMenu, TC_RenderAdminMenu } from "./tc_ui_factory.js";
import { TC_GetLang } from "./tc_lang.js";
import { highlightManager } from "./tc_highlight.js";
import {
  TC_GetPlayerSettings,
  TC_MenuCooldowns,
  TC_PlayerSettings,
  giveVeinGlowItems,
} from "./tc_player_manager.js";
import {
  TC_CheckModeActive,
  TC_RunChainBreak2,
  TC_StartInstantLiquidVein,
  TC_StartInstantHoeVein,
  TC_StartInstantShovelVein,
} from "./tc_break_handler.js";
import { TC_IsActivated, TC_IsBlockAllowed, TC_CheckAndUnlockModes } from "./tc_requirements.js";
import {
  TC_LIQUIDS,
  TC_HOEBLOCK,
  SHOVELABLE_BLOCKS,
  TC_DOOR_BLOCKS,
  TC_UNLOCK_REQUIREMENTS // <--- THÊM DÒNG NÀY VÀO ĐÂY
} from "./tc_registry.js";
import { TC_HandleSlashHighlight, TC_ExecuteSlash } from "./tc_slash.js";
import { TC_HandleDoubleDoor } from "./tc_mining_logic.js";
import { TC_RenderQuickMenu } from "./menu/tc_menu_quick.js";
import { TC_StartOnboarding } from "./menu/tc_onboarding.js";
import { TC_InitHUD, TC_UpdateHUD, TC_ClearHUD } from "./hud/tc_hud.js";

// 1. KHỞI TẠO
system.run(async () => {
  try {
    await TC_InitializeConfig();
    TC_InitHUD();
  } catch (e) {
    console.warn("§c[VeinGlow] Lỗi khởi tạo: " + e);
  }
});

system.beforeEvents.startup.subscribe(({ customCommandRegistry: customC }) => {
  customC.registerEnum("tc:actions", [
    "give_quick",
    "ui",
    "AddNameQuick",
    "admin_menu",
  ]);

  customC.registerCommand(
    {
      name: "tc:ven",
      description: "Open Menu",
      cheatsRequired: false,
      permissionLevel: CommandPermissionLevel.Any,
      optionalParameters: [
        { type: CustomCommandParamType.Enum, name: "tc:actions" },
      ],
    },
    (arg, action) => {
      const player = arg.sourceEntity;
      if (!player || !(player instanceof Player))
        return { status: Status.Failure };

      const settings = TC_GetPlayerSettings(player);
      const lang = TC_GetLang(settings.language);
      const container = player.getComponent("minecraft:inventory")?.container;

      if (!container) return { status: Status.Failure };
      switch (action) {
        case "admin_menu":
          system.run(() => {
            const isAdmin = player.playerPermissionLevel;
            if (isAdmin == 2) {
              TC_RenderAdminMenu(player, settings);
            }
          });
          break;
        case "give_quick":
          system.run(() => {
            const quickItem = new ItemStack("minecraft:stick", 1);
            quickItem.nameTag = "quick";
            container.addItem(quickItem);
          });
          break;
        case "AddNameQuick":
          system.run(() => {
            const equippable = player.getComponent("minecraft:equippable");

            if (!equippable) return;

            const slot = equippable.getEquipmentSlot(EquipmentSlot.Mainhand);
            const item = slot.getItem();

            if (!item) return;

            if (item.nameTag) {
              if (!item.nameTag.includes("Quick")) {
                item.nameTag += " Quick";
              }
            } else {
              item.nameTag = "Quick";
            }

            slot.setItem(item);
          });
          break;
        case "ui":
        default:
          system.run(() => TC_RenderMenu(player, settings));
          break;
      }

      return { status: Status.Success };
    },
  );
});

// 2. SỰ KIỆN PHÁ KHỐI (VEIN MINER)
world.afterEvents.playerBreakBlock.subscribe((event) => {
  const { player, block, brokenBlockPermutation } = event;
  const settings = TC_GetPlayerSettings(player);

  if (!TC_IsActivated(player, settings)) return;
  const tool = player
    .getComponent("minecraft:equippable")
    ?.getEquipment(EquipmentSlot.Mainhand);
  const toolId = tool?.typeId || "";

  // Nếu đang cầm đồ chuyên dụng và có bật passive mode tương ứng -> THOÁT, không đào mining
  if (toolId.includes("_hoe") && settings.passiveVeinFlow?.includes("vein_hoe"))
    return;
  if (
    toolId.includes("_shovel") &&
    settings.passiveVeinFlow?.includes("vein_shovel")
  )
    return;
  if (
    toolId === "minecraft:bucket" &&
    settings.passiveVeinFlow?.includes("bucket")
  )
    return;
  // ---------------------------
  const targetTypeId = brokenBlockPermutation.type.id;
  if (
    TC_CheckModeActive(player, settings, targetTypeId) &&
    TC_IsBlockAllowed(player, targetTypeId, settings)
  ) {
    highlightManager.pushToQueue(player.id, {
      locId: `${block.location.x},${block.location.y},${block.location.z}`,
      typeId: targetTypeId,
      pos: block.location,
      tick: system.currentTick,
    });
  }
});

// 3. VÒNG LẶP CHÍNH (FIX LỖI NHẤP NHÁY)
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    if (!player.isValid) continue;

    const waitPos = player.getDynamicProperty("tc_wait_first_move");
    if (waitPos) {
      const loc = player.location;
      const currentPos = `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;

      if (currentPos !== waitPos) {
        // 1. Xóa ngay lập tức để không bao giờ lọt vào đây nữa trong session này
        player.setDynamicProperty("tc_wait_first_move", undefined);

        system.run(() => {
          const isDone = player.getDynamicProperty("tc_onboarding_done");
          const hasBook = player.getDynamicProperty("received_ven_book_v3");

          // Chỉ chạy Onboarding nếu thực sự chưa làm
          if (!isDone) {
            TC_StartOnboarding(player);
            // LƯU Ý: Bên trong hàm TC_StartOnboarding bạn PHẢI có dòng:
            // player.setDynamicProperty("tc_onboarding_done", true);
          }

          // Chỉ tặng sách nếu thực sự chưa nhận
          if (!hasBook) {
            const settings = TC_GetPlayerSettings(player);
            const lang = TC_GetLang(settings.language);
            const item = new ItemStack("minecraft:book", 1);
            const item2 = new ItemStack("minecraft:book", 1);
            item.nameTag = lang.ui.book_name;
            item.setLore([
              lang.ui.book_lore_line1,
              lang.ui.book_lore_line2,
              "§8[TC-User]",
            ]);
            item2.nameTag = "quick";
            const container = player.getComponent(
              "minecraft:inventory",
            ).container;
            if (container) {
              container.addItem(item);
              container.addItem(item2);
              player.setDynamicProperty("received_ven_book_v3", true);
            }
          }
        });
      }
    }
    const settings = TC_GetPlayerSettings(player);
    const lang = TC_GetLang(settings.language);
    handleQuickItemCheck(player, "sneak");
    handleQuickItemCheck(player);
    const equipment = player.getComponent("minecraft:equippable");
    const tool = equipment?.getEquipment(EquipmentSlot.Mainhand);
    const toolId = tool?.typeId || "";

    // Ưu tiên 1: Xử lý phá khối từ Queue
    highlightManager.processBreakQueue(player, settings);

    // Ưu tiên 2: Phân loại hàm quét dựa trên dụng cụ trên tay
    if (
      toolId.includes("_shovel") &&
      settings.passiveVeinFlow?.includes("vein_shovel")
    ) {
      highlightManager.handleScanningShovel(player);
    } else if (
      toolId.includes("_hoe") &&
      settings.passiveVeinFlow?.includes("vein_hoe")
    ) {
      highlightManager.handleScanningHoe(player);
    } else if (
      toolId === "minecraft:bucket" &&
      settings.passiveVeinFlow?.includes("bucket")
    ) {
      highlightManager.handleScanningBucket(player);
    } else {
      // Nếu không cầm dụng cụ đặc biệt, chạy quét Mining mặc định
      highlightManager.handleScanning(player, settings.enableOutline ?? true);
    }
    handleQuickItemCheck(player);
    // Ưu tiên 3: Các tính năng phụ khác
    if (settings.passiveVeinFlow?.includes("slash")) {
      TC_HandleSlashHighlight(player, settings);
    }

    if (system.currentTick % 20 === 0) {
      TC_UpdateHUD(player, settings);
      handleBookTransformation(player, lang);
      handleQuickItemTransformation(player, settings, lang);
      TC_CheckAndUnlockModes(player, settings, lang);
    }
    handleBookMenuCheck(player);
  }
}, 1);
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
  const { player, block } = event;
  if (!block) return;

  if (TC_DOOR_BLOCKS.includes(block.typeId)) {
    TC_HandleDoubleDoor(player, block, TC_GetPlayerSettings(player));
  }
});
// 4. SỰ KIỆN DÙNG VẬT PHẨM (INSTANT VEIN)
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const { player, itemStack, block } = event; // Lưu ý: dùng 'player' chứ không phải 'source'

  if (!player || player.typeId !== "minecraft:player") return;

  const settings = TC_GetPlayerSettings(player);
  if (!TC_IsActivated(player, settings)) return;

  // Vein Hoe
  if (
    settings.passiveVeinFlow?.includes("vein_hoe") &&
    itemStack?.typeId.includes("_hoe") &&
    TC_HOEBLOCK.includes(block.typeId)
  ) {
    event.cancel = true;
    system.run(() => {
      TC_StartInstantHoeVein(player, block, settings);
      highlightManager.clearHighlights(player);
    });
  }
  // Vein Shovel
  else if (
    settings.passiveVeinFlow?.includes("vein_shovel") &&
    itemStack?.typeId.includes("_shovel") &&
    SHOVELABLE_BLOCKS.includes(block.typeId)
  ) {
    const above = player.dimension.getBlock({
      x: block.location.x,
      y: block.location.y + 1,
      z: block.location.z,
    });
    if (above?.isAir || above?.typeId === "minecraft:snow_layer") {
      event.cancel = true;
      system.run(() => {
        TC_StartInstantShovelVein(player, block, settings);
        highlightManager.clearHighlights(player);
      });
    }
  }
  // Vein Bucket
  else if (
    settings.passiveVeinFlow?.includes("bucket") &&
    itemStack?.typeId === "minecraft:bucket" &&
    TC_LIQUIDS.includes(block.typeId)
  ) {
    event.cancel = true;
    system.run(() => {
      TC_StartInstantLiquidVein(player, block, settings);
      highlightManager.clearHighlights(player);
    });
  }
});

// 5. CÁC SỰ KIỆN KHÁC (GIỮ NGUYÊN)
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (damagingEntity.typeId === "minecraft:player")
    TC_ExecuteSlash(damagingEntity, hitEntity);
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn) return;

  // Nếu đã từng join lần đầu rồi thì thoát
  if (player.getDynamicProperty("tc_first_join_done")) return;

  // Đánh dấu đã xử lý lần đầu
  player.setDynamicProperty("tc_first_join_done", true);

  const loc = player.location;
  const posKey = `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;

  player.setDynamicProperty("tc_wait_first_move", posKey);
});

system.afterEvents.scriptEventReceive.subscribe((event) => {
  const { id, sourceEntity: player } = event;
  if (player?.typeId !== "minecraft:player") return;
  const settings = TC_GetPlayerSettings(player);
  const lang = TC_GetLang(settings.language);

  if (id === "vein:admin") TC_RenderAdminMenu(player, settings, lang);
  if (id === "vein:toggle") handleToggleVein(player, settings, lang);
  if (id === "vein:check") TC_CheckGlobalHighlights(player, settings.language);
  if (id === "vein:reset") handleResetData(player);
});

world.afterEvents.playerLeave.subscribe((e) => {
  highlightManager.clearHighlights({ id: e.playerId });
  TC_PlayerSettings.delete(e.playerId);
  TC_PlayerSettings.delete(e.playerId);
});

system.runInterval(() => highlightManager.cleanupOrphanedHighlights(), 200);

// HÀM HỖ TRỢ (GIỮ NGUYÊN)
function handleToggleVein(player, settings, lang) {
  settings.enabled = !settings.enabled;
  TC_PlayerSettings.set(player.id, settings);
  player.sendMessage({
    rawtext: [
      { translate: lang.msg.toggle_prefix },
      {
        translate: settings.enabled ? lang.msg.status_on : lang.msg.status_off,
      },
    ],
  });
  if (!settings.enabled) highlightManager.clearHighlights(player);
}

function handleBookMenuCheck(player, triggerType = "sneak") {
  if (TC_MenuCooldowns.has(player.id)) {
    if (triggerType === "sneak" && !player.isSneaking)
      TC_MenuCooldowns.delete(player.id);
    return false;
  }

  const isSneakTrigger = triggerType === "sneak" && player.isSneaking;
  const isInteractTrigger = triggerType === "interact";

  if (isSneakTrigger || isInteractTrigger) {
    const equippable = player.getComponent("minecraft:equippable");
    const item = equippable?.getEquipment(EquipmentSlot.Mainhand);

    if (!item) return false;

    // Kiểm tra Lore (Chứng minh thư của sách)
    const lore = item.getLore();
    const hasVFLore = lore.some((line) => line.includes("TC-User"));

    if (hasVFLore) {
      const stats = TC_GetPlayerSettings(player);
      system.run(() => {
        TC_RenderMenu(player, stats);
      });

      TC_MenuCooldowns.set(player.id, true);
      system.runTimeout(() => TC_SaveSettings(player, stats), 100);
      return true;
    }
  }
  return false;
}

function handleResetData(player) {
  try {
    TC_PlayerSettings.delete(player.id);
    player.setDynamicProperty("tc_vein_data", undefined);
    const fresh = TC_GetPlayerSettings(player);
    TC_SaveSettings(player, fresh);
    player.sendMessage("§a[VeinGlow] §fReset!");
    highlightManager.clearHighlights(player);
    system.run(() => {
      try {
        const settings = TC_GetPlayerSettings(player);
        const lang = TC_GetLang(settings.language);

        const item = new ItemStack("minecraft:book", 1);
        item.nameTag = lang.ui.book_name;
        item.setLore([
          lang.ui.book_lore_line1,
          lang.ui.book_lore_line2,
          "§8[TC-User]",
        ]);

        player.getComponent("minecraft:inventory").container.addItem(item);
        player.setDynamicProperty("received_ven_book_v3", true);
      } catch (e) { }
    });
  } catch (e) { }
}

function handleQuickItemCheck(player, triggerType = "sneak") {
  if (TC_MenuCooldowns.has(player.id)) {
    if (triggerType === "sneak" && !player.isSneaking)
      TC_MenuCooldowns.delete(player.id);
    return false;
  }

  const stats = TC_GetPlayerSettings(player);
  const menuMode = stats.quickMenuMode ?? 0; // 0: Chỉ Sneak, 1: Chỉ Chuột phải, 2: Cả hai (Sneak + Chuột phải)

  let shouldOpen = false;

  if (menuMode === 0) {
    // Chế độ 0: Chỉ cần Sneak là mở
    if (triggerType === "sneak" && player.isSneaking) shouldOpen = true;
  } else if (menuMode === 1) {
    // Chế độ 1: Chỉ cần Chuột phải là mở
    if (triggerType === "interact") shouldOpen = true;
  } else if (menuMode === 2) {
    // Chế độ 2: BẮT BUỘC CẢ HAI (Phải đang Sneak VÀ bấm Chuột phải)
    if (triggerType === "interact" && player.isSneaking) shouldOpen = true;
  }

  if (!shouldOpen) return false;

  const equipment = player.getComponent("minecraft:equippable");
  const item = equipment?.getEquipment(EquipmentSlot.Mainhand);

  if (item && item.nameTag) {
    const validKeywords = stats.quickMenuNames || ["quickVen"];
    const isMatch = validKeywords.some((kw) =>
      item.nameTag.toLowerCase().includes(kw.toLowerCase()),
    );

    if (isMatch) {
      system.run(() => {
        TC_RenderQuickMenu(player, stats);
      });

      TC_MenuCooldowns.set(player.id, true);

      // Reset cooldown sau khi tương tác
      if (triggerType === "interact") {
        system.runTimeout(() => TC_MenuCooldowns.delete(player.id), 10);
      }
      return true;
    }
  }
  return false;
}
const processingPlayers = new Set();

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const { player, itemStack, block } = event;

  if (!itemStack || itemStack.typeId !== "minecraft:book") return;

  // 1. KIỂM TRA NGAY LẬP TỨC: Nếu đã có tag thì thoát luôn, không cancel event
  const currentLore = itemStack.getLore() || [];
  if (currentLore.some((line) => line.includes("§8[TC-User]"))) return;

  // 2. CHẶN SPAM: Nếu đang xử lý rồi thì thôi
  if (processingPlayers.has(player.id)) return;

  const blockId = block.typeId;
  if (!blockId.includes("ore") && !blockId.includes("log")) return;

  // Chấp nhận xử lý: Hủy hành động gốc và đánh dấu đang xử lý
  event.cancel = true;
  processingPlayers.add(player.id);

  system.run(() => {
    const inventory = player.getComponent("minecraft:inventory")?.container;
    const slot = player.selectedSlotIndex;
    const item = inventory?.getItem(slot);

    // Kiểm tra lại lần nữa trong tick mới cho an toàn
    if (item && item.typeId === "minecraft:book") {
      const settings = TC_GetPlayerSettings(player);
      const lang = TC_GetLang(settings.language);
      let lore = item.getLore() || [];

      // Chỉ thêm nếu chưa có (đề phòng)
      if (!lore.some((line) => line.includes("§8[TC-User]"))) {
        item.nameTag = lang.ui.book_name;
        item.setLore([
          lang.ui.book_lore_line1,
          lang.ui.book_lore_line2,
          ...lore,
          "§8[TC-User]",
        ]);
        inventory.setItem(slot, item);

        player.sendMessage(`§l§b[TC VeinGlow]§r §7 Open menu successfully`);
        player.playSound("random.orb", { pitch: 0.5 });
      }
    }

    // Sau khi xong thì 0.5s sau mới cho phép click tiếp (chống double click)
    system.runTimeout(() => {
      processingPlayers.delete(player.id);
    }, 10); // 10 ticks = 0.5s
  });
});

// --- SỰ KIỆN CHUỘT PHẢI (INTERACT) ---
world.beforeEvents.itemUse.subscribe((event) => {
  const { source: player } = event;
  if (player.typeId === "minecraft:player") {
    const opened = handleQuickItemCheck(player, "interact");

    if (opened) event.cancel = true;
  }
  handleBookMenuCheck(player, "interact");
});

function handleBookTransformation(player, lang) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return;

  const allowedBooks = [
    "minecraft:book",
    "minecraft:enchanted_book",
    "minecraft:writable_book",
    "minecraft:written_book",
  ];

  const menuMarker = lang.ui.book_name; // Lấy từ file lang
  const loreFlag = "[TC-User]";
  const triggerRegex = /(veinglow|veinflow|venglow|venflow|vein|ven)/gi;

  for (let i = 0; i < inventory.size; i++) {
    const item = inventory.getItem(i);

    if (item && allowedBooks.includes(item.typeId)) {
      const currentLore = item.getLore();
      if (currentLore.some((line) => line.includes(loreFlag))) continue;

      const currentName = item.nameTag || "";

      if (triggerRegex.test(currentName)) {
        try {
          let cleanName = currentName
            .replace(triggerRegex, "")
            .replace(/\s+/g, " ")
            .trim();
          item.nameTag =
            cleanName === "" ? menuMarker : `${cleanName} ${menuMarker}`;

          // Cập nhật Lore từ file lang
          item.setLore([
            ...currentLore,
            lang.ui.book_lore_line1,
            lang.ui.book_lore_line2,
            "§8" + loreFlag,
          ]);

          inventory.setItem(i, item);
          player.sendMessage(lang.ui.book_msg_updated); // Thông báo từ file lang
          player.playSound("random.levelup", { pitch: 1.6, volume: 0.5 });
        } catch (e) {
          console.warn("Lỗi xử lý sách: " + e);
        }
      }
    }
  }
}

function handleQuickItemTransformation(player, settings, lang) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return;

  const keywords = settings.quickMenuNames || ["quickVen"];

  for (let i = 0; i < inventory.size; i++) {
    const item = inventory.getItem(i);
    if (!item || !item.nameTag) continue;

    let currentName = item.nameTag;
    let updatedName = currentName;
    let needsUpdate = false;

    keywords.forEach((kw) => {
      const formattedTag = `§e[${kw}]`;
      if (
        currentName.toLowerCase().includes(kw.toLowerCase()) &&
        !currentName.includes(formattedTag)
      ) {
        const regex = new RegExp(kw, "gi");
        updatedName = updatedName.replace(regex, formattedTag);
        needsUpdate = true;
      }
    });

    const isQuickItem = keywords.some((kw) =>
      updatedName.includes(`§e[${kw}]`),
    );

    if (isQuickItem) {
      try {
        const currentLore = item.getLore();
        // Lọc bỏ lore cũ (bao gồm cả các dòng tiếng Việt trước đó)
        const cleanLore = currentLore.filter(
          (line) =>
            !line.includes("§7Cách mở Quick Menu:") &&
            !line.includes(lang.ui.quick_lore_title) &&
            !line.includes("§8> ") &&
            line !== "§r",
        );

        // Tạo bộ hướng dẫn mới từ file lang
        const instructionLore = ["§r", `§7${lang.ui.quick_lore_title}`];
        if (settings.quickMenuMode === 0) {
          instructionLore.push(`§8> §e${lang.ui.quick_lore_shift}`);
        } else if (settings.quickMenuMode === 1) {
          instructionLore.push(`§8> §a${lang.ui.quick_lore_interact}`);
        } else {
          instructionLore.push(`§8> §e${lang.ui.quick_lore_both}`);
        }

        const newFullLore = [...cleanLore, ...instructionLore];
        const isLoreChanged =
          JSON.stringify(currentLore) !== JSON.stringify(newFullLore);

        if (needsUpdate || isLoreChanged) {
          item.nameTag = updatedName;
          item.setLore(newFullLore);
          inventory.setItem(i, item);

          if (needsUpdate) {
            player.playSound("random.orb", { pitch: 1.2, volume: 0.4 });
            player.sendMessage(lang.ui.msg_quick_activated); // Thông báo tiếng Anh từ lang
          }
        }
      } catch (e) { }
    }
  }
}
